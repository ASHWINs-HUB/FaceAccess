"""Bounded, synthetic localhost regression checks for a disposable test DB."""
import math
import statistics
import time
import uuid
from pathlib import Path

import cv2
import httpx

api = httpx.Client(base_url="http://127.0.0.1:18080/v1/", trust_env=False, timeout=30)
for _ in range(60):
    try:
        if api.get("auth/me").status_code == 401:
            break
    except httpx.ConnectError:
        pass
    time.sleep(1)


def account():
    response = api.post("auth/register", json={
        "email": f"{uuid.uuid4()}@example.com", "password": uuid.uuid4().hex})
    assert response.status_code == 201
    return {"Authorization": "Bearer " + response.json()["accessToken"]}


def report(name, timings):
    print(name, "samples", len(timings), "mean ms", round(statistics.mean(timings), 1),
          "p95 ms", round(sorted(timings)[math.ceil(len(timings)*.95)-1], 1))


owner, other = account(), account()
album = "albums/" + api.post("albums", headers=owner, json={"title": "Local test"}).json()["id"]
try:
    assert api.get(album).status_code == 401
    assert api.get(album, headers=other).status_code == 404
    assert api.delete(album, headers=other).status_code == 404
    assert api.post(album+"/jobs", headers=owner, files={"file": ("no-consent.jpg", b"invalid")}).status_code == 400
    assert api.post(album+"/jobs", headers=owner, data={"faceConsent": "true"}, files={"file": ("bad.jpg", b"invalid")}).status_code == 415
    assert api.get("viewer/photos", headers={"X-Viewer-Token": "invalid"}).status_code == 403
    assert api.get("auth/me", headers=owner).status_code == 200
    report("Owner GET /auth/me", [api.get("auth/me", headers=owner).raise_for_status().elapsed.total_seconds()*1000
                                  for _ in range(30)])
    image = cv2.imread(str(Path("ai-service/tests/two-drawings.jpg")))
    uploads = []
    for i in range(21):
        image[:10, :10] = (i*10, 10, 30)
        raw = cv2.imencode(".jpg", image)[1].tobytes()
        response = api.post(album+"/photos", headers=owner, data={"faceConsent": "true"},
                            files={"file": ("test.jpg", raw)})
        assert response.status_code == 201 and response.json()["status"] == "INDEXED"
        if i:
            uploads.append(response.elapsed.total_seconds()*1000)
    report("Indexed upload", uploads)
    path = album+"/photos/"+response.json()["id"]
    assert api.get(path, headers=other).status_code == 404
    assert api.delete(path, headers=other).status_code == 404
    secret = api.post(album+"/shares", headers=owner, json={}).json()["link"].split("#")[1]
    challenge = {"secret": secret, "consentVersion": "research-v1"}
    assert api.post("viewer/challenges", json={"secret": secret}).status_code == 400
    for _ in range(5):
        assert api.post("viewer/challenges", json=challenge).status_code == 200
    assert api.post("viewer/challenges", json=challenge).status_code == 429
finally:
    assert api.delete(album, headers=owner).status_code == 204
assert api.post("auth/logout", headers=owner).status_code == 204
assert api.get("auth/me", headers=owner).status_code == 401
print("Security regression checks passed")
