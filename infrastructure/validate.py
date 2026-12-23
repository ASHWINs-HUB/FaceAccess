"""Run the five local validation levels with a disposable MongoDB and synthetic fixtures."""
import base64
import os
import secrets
import shutil
import socket
import subprocess
import sys
import time
from contextlib import contextmanager
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AI = ROOT / "ai-service"
JAVA = ROOT / "backend"
APP = ROOT / "mobile"
PY = sys.executable


def secret():
    return base64.b64encode(secrets.token_bytes(32)).decode()


def run(cwd, command, **extra):
    executable = shutil.which(command[0])
    if not executable:
        raise RuntimeError(f"Install {command[0]} first")
    subprocess.run([executable, *command[1:]], cwd=cwd,
                   env={**os.environ, **extra}, check=True)


@contextmanager
def server(port, cwd, command, **extra):
    with socket.socket() as check:
        check.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        check.bind(("127.0.0.1", port))
    process = subprocess.Popen(command, cwd=cwd, env={**os.environ, **extra})
    try:
        for _ in range(90):
            if process.poll() is not None:
                raise RuntimeError(f"Service on {port} exited")
            try:
                with socket.create_connection(("127.0.0.1", port), timeout=1):
                    break
            except OSError:
                time.sleep(1)
        else:
            raise TimeoutError(port)
        yield
    finally:
        process.terminate()
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def main():
    if os.environ.get("RESEARCH_ONLY") != "yes" or not __debug__:
        raise SystemExit("Read docs/recognition.md, use RESEARCH_ONLY=yes and enable assertions")
    os.environ.update(CI="1", AI_TOKEN=secret(), EXPO_ACCESS_TOKEN="",
                      MODEL_DIR=str(Path(os.getenv("MODEL_DIR", AI / "models")).resolve()))
    print("1/5  Unit and mobile component checks", flush=True)
    subset = "models or two_synthetic_tilt_directions"
    run(AI, [PY, "-m", "pytest", "-q", "-k", f"not ({subset})"])
    run(JAVA, ["mvn", "-B", "-Dtest=GalleryTest,ViewerTest", "test"])
    run(APP, ["npm", "run", "check"])
    run(APP, ["npm", "test", "--", "--coverage", "--coverageReporters=text",
              *["--collectCoverageFrom=" + pattern for pattern in
                ("app/**/*.tsx", "services/**/*.ts", "features/**/*.tsx", "components/**/*.tsx")]])
    print("2/5  ONNX and MongoDB integration", flush=True)
    run(AI, [PY, "-m", "pytest", "-q", "-k", subset])
    with server(8091, AI, [PY, "-m", "uvicorn", "app.main:app", "--host",
                           "127.0.0.1", "--port", "8091", "--no-access-log"]):
        run(JAVA, ["mvn", "-B", "-Dtest=AuthTest,AlbumTest", "verify"], RUN_AI_TEST="yes",
            MONGODB_URI="mongodb://127.0.0.1:27017/faceaccess_test")
        jar, = (JAVA / "target").glob("backend-*.jar")
        for script, download in [("gallery_smoke", "no"), ("gallery_smoke", "yes"),
                                 ("security_performance", "no")]:
            print("3/5  Gallery, downloads " + download if script == "gallery_smoke"
                  else "4/5  Authorization, timing and dependencies", flush=True)
            # Each gallery run uses the same drawing. Restart to clear the replay cache.
            with server(18080, JAVA, ["java", "-jar", str(jar)], SERVER_PORT="18080",
                        BIND_ADDRESS="127.0.0.1", JWT_SECRET_BASE64=secret(),
                        PHOTO_KEY_BASE64=secret(), RESEARCH_VIEWER_THRESHOLD="0.5",
                        MONGODB_URI="mongodb://127.0.0.1:27017/faceaccess_smoke"):
                run(ROOT, [PY, f"infrastructure/{script}.py"], TEST_DOWNLOAD=download)
    run(APP, ["npm", "audit", "--omit=dev", "--audit-level=high"])
    print("5/5  Android bundle", flush=True)
    run(APP, ["npx", "expo", "export", "--platform", "android", "--max-workers", "2"],
        EXPO_PUBLIC_API_URL="http://127.0.0.1:8080/v1", EXPO_PUBLIC_LOCAL_PREVIEW="yes",
        NODE_ENV="production")
    print("Local checks passed. Check the separate GitHub APK and Android acceptance runs.")


if __name__ == "__main__":
    main()
