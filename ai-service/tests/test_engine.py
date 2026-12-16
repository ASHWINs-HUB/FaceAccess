from pathlib import Path
import os
import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient
from services.engine import VERSION, align, TARGET, cosine, unit
from app.main import app

TOKEN = "test" * 10
AUTH = {"Authorization": "Bearer " + TOKEN}
DRAWINGS = Path(__file__).with_name("two-drawings.jpg").read_bytes()


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("AI_TOKEN", TOKEN)
    return TestClient(app, headers=AUTH)


def test_math():
    a, b = np.eye(512)[:2]
    assert cosine(a, 2*a) == 1
    assert cosine(a, -a) == -1
    assert cosine(a, b) == 0
    for v in (a[:20], a*0, np.full(512, np.nan)):
        with pytest.raises(ValueError):
            unit(v)


def test_alignment():
    img = np.zeros((112, 112, 3), np.uint8)
    img[30:60, 15:40] = 255
    assert np.array_equal(align(img, TARGET), img)


def test_access(client):
    assert client.post("/extract", headers={"Authorization": "bad"}).status_code == 401
    assert client.post("/extract", content=b"invalid").status_code == 415


def test_match(client):
    a, b = np.eye(512)[:2].tolist()
    body = dict(version=VERSION, probe=a, candidates=[a, b])
    assert client.post("/match", json=body).json()["scores"] == [1, 0]
    body["version"] = "old"
    assert client.post("/match", json=body).status_code == 409
    body["probe"] = [1.2345]
    response = client.post("/match", json=body)
    assert response.status_code == 422 and "1.2345" not in response.text


@pytest.mark.skipif(os.getenv("RESEARCH_ONLY") != "yes", reason="requires licensed weights")
def test_models(monkeypatch):
    monkeypatch.setenv("AI_TOKEN", TOKEN)
    with TestClient(app, headers={**AUTH, "Content-Type": "image/jpeg"}) as api:
        assert api.post("/extract", content=b"invalid").status_code == 422
        blank = cv2.imencode(".jpg", np.zeros((200, 200, 3), np.uint8))[1].tobytes()
        assert api.post("/extract", content=blank).json()["vectors"] == []
        result = api.post("/extract", content=DRAWINGS).json()
        assert result["version"] == VERSION
        vectors = np.array(result["vectors"])
        assert vectors.shape == (2, 512)
        assert np.allclose(np.linalg.norm(vectors, axis=1), 1)


def test_evaluation(tmp_path):
    from evaluate import evaluate
    from unittest.mock import Mock
    manifest = tmp_path / "pairs.csv"
    manifest.write_text("a,b,label,consent\na,a,same,yes\na,a,different,yes\n")
    (tmp_path / "a").write_bytes(b"mock")
    engine = Mock()
    a = np.eye(512)[0]
    engine.extract.side_effect = [[], [a], [a], [a]]
    report = evaluate(engine, manifest, 0.5)
    assert report["FAR"] == report["FRR"] == 1
    assert report["detection_rejections"]["same"] == 1


@pytest.mark.parametrize("angles,valid", [
    ([0, 24, 0], True), ([0, -24, 0], False), ([0, 0, 0], False), ([0, 24, 20], False)
])
def test_motion(angles, valid):
    from services.engine import check_motion
    from unittest.mock import Mock
    engine = Mock()
    vector = np.eye(512)[0]
    engine.observations.side_effect = [[(vector, angle)] for angle in angles]
    if valid:
        assert check_motion(engine, [1, 2, 3], "left", .7) == vector.tolist()
    else:
        with pytest.raises(ValueError):
            check_motion(engine, [1, 2, 3], "left", .7)


def test_motion_rejects_identity_change_and_groups():
    from services.engine import check_motion
    from unittest.mock import Mock
    engine = Mock()
    a, b = np.eye(512)[:2]
    for rows in ([[(a, 0)], [(b, 23)], [(a, 0)]], [[(a, 0), (b, 0)]], [[]]):
        engine.observations.side_effect = rows
        with pytest.raises(ValueError):
            check_motion(engine, [1, 2, 3], "left", .7)


@pytest.mark.skipif(os.getenv("RESEARCH_ONLY") != "yes", reason="requires licensed weights")
def test_two_synthetic_tilt_directions(monkeypatch):
    from base64 import b64encode
    monkeypatch.setenv("AI_TOKEN", TOKEN)
    portrait = cv2.imdecode(np.frombuffer(DRAWINGS, np.uint8), cv2.IMREAD_COLOR)[:, :260]

    def frame(angle):
        transform = cv2.getRotationMatrix2D((130, 160), angle, 1)
        rotated = cv2.warpAffine(portrait, transform, (260, 320))
        return b64encode(cv2.imencode(".jpg", rotated)[1]).decode()

    with TestClient(app, headers=AUTH) as api:
        for direction, angle in (("left", -24), ("right", 18)):
            body = dict(direction=direction, minimum=0.5,
                        frames=[frame(0), frame(angle), frame(2)])
            response = api.post("/motion", json=body)
            assert response.status_code == 200
            assert len(response.json()["vectors"][0]) == 512
            body["frames"][1] = body["frames"][0]
            assert api.post("/motion", json=body).status_code == 422


def test_pair_metrics_and_uncertainty(tmp_path):
    from evaluate import evaluate, wilson
    from unittest.mock import Mock
    manifest = tmp_path / "pairs.csv"
    manifest.write_text("a,b,label,consent\na,b,same,yes\na,b,different,yes\na,b,different,yes\n")
    for file in ("a", "b"):
        (tmp_path / file).write_bytes(b"fixture")
    a, b = np.eye(512)[:2]
    engine = Mock()
    engine.extract.side_effect = [[a], [a], [a], [b], [a], [a]]
    result = evaluate(engine, manifest, 0.5)
    assert result["accuracy"] == pytest.approx(2/3)
    assert result["FAR"] == 0.5
    assert result["FRR"] == 0
    assert result["wilson95"]["FRR"][1] > 0.5
    assert wilson(0, 100)[1] == pytest.approx(0.0369935, abs=1e-6)


def test_manifest_consent_before_image_processing(tmp_path):
    from evaluate import evaluate
    from unittest.mock import Mock
    manifest = tmp_path / "pairs.csv"
    manifest.write_text("a,b,label,consent\na,b,same,no\n")
    engine = Mock()
    with pytest.raises(ValueError, match="consent"):
        evaluate(engine, manifest, 0.5)
    engine.extract.assert_not_called()
