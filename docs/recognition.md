# Local face indexing • Phase 4 research prototype

## Decisions and boundaries

Use only synthetic inputs or adult volunteers who explicitly agreed to biometric indexing and comparison. Everyone pictured must agree. The owner confirmation records an assertion, not proof of individual consent. Store only skips inference. Choosing indexing sends faceConsent=true with each new upload. Existing photos are never scanned retroactively. If the internal service is unavailable the indexing upload fails and can be retried. Choose Store only to continue without face processing.

Spring checks album ownership and normalizes the photo before inference. POST /extract accepts JPEG bytes over authenticated loopback. OpenCV YuNet finds up to 64 faces, five landmarks each. A similarity transform maps those points onto the ArcFace 112×112 reference. ONNX Runtime produces 512 numbers per face, normalized to unit length. Spring verifies the model version, dimensions and norms before storing one encrypted batch per photo. An empty result stores only the photo. Responses to the phone contain an ID and STORED, NO_FACES or INDEXED.

MongoDB faces records use photo ID as the unique _id, indexed albumId, version, consentConfirmedAt and ciphertext. The ciphertext includes a wrapped data key and encrypted big-endian float32 rows. AES-GCM binds the version, album and photo IDs. Removing the photo or album deletes associated records. Use separate backup erasure and failure recovery procedures before production.

POST /match compares a probe with a single photo's rows using cosine similarity. For unit vectors this is their dot product. A higher score means more similar. It is not a probability. Spring receives scores internally. See [viewer verification](verification.md) for the optional, uncalibrated research motion check. The internal service uses a long random bearer token and only listens on loopback. Do not publish port 8091. Separate-host deployment needs mTLS, resource limits and a secrets manager.

## Model rights and reproducibility

- [YuNet](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet) uses the [MIT license](https://github.com/opencv/opencv_zoo/blob/main/models/face_detection_yunet/LICENSE). Preserve its notice if redistributing.
- [InsightFace model terms](https://github.com/deepinsight/insightface/tree/master/python-package#license) restrict the pretrained buffalo_sc recognition weights to non-commercial research. No rights for a public demo, commercial use or redistribution are assumed. Obtain appropriate rights before changing that scope. Weights are excluded from this repository.
- The downloader verifies SHA-256 for the archive and both model files. See ai-service/services/engine.py for the model pins. Any preprocessing or model change requires a new version, consent review and reindexing. Scores from different versions must not be mixed.

## Run on Windows PowerShell

Start the MongoDB container in the [owner setup](auth.md). In the repository root, use Python 3.12 and Java 21. Proceed with the research commands only if the model terms apply to your use.

```powershell
Set-Location .\ai-service
py -3.12 -m venv .venv
$python = (Resolve-Path .\.venv\Scripts\python.exe).Path
& $python -m pip install -r requirements.txt
$env:RESEARCH_ONLY = 'yes'
& $python fetch_models.py
& $python -m pytest -q
$env:AI_TOKEN = & $python -c "import secrets; print(secrets.token_hex(32))"
$ai = Start-Process -FilePath $python -ArgumentList '-m','uvicorn','app.main:app','--host','127.0.0.1','--port','8091','--no-access-log' -PassThru
Set-Location ..\backend
$env:RUN_AI_TEST = 'yes'
mvn -B verify
Set-Location ..
```

Wait for Uvicorn to report startup before running Maven. In the same terminal follow the signing and photo key steps in the owner setup and launch the backend. Keep AI_TOKEN out of the mobile app. After stopping Spring, run `Stop-Process -Id $ai.Id` and clear the terminal session. Ordinary owner uploads work without the AI service. CI skips tests requiring licensed weights. The fixture tests/two-drawings.jpg contains two copies of a synthetic illustration, no participant photos.

## Evaluation

Use a local, access-controlled directory outside Git. Prepare separate calibration and holdout manifests with disjoint participants. CSV columns are a,b,label,consent with paths relative to the manifest, labels same or different, and consent yes. Use different photos, include real impostor pairs, and never commit images or manifests. From ai-service run the following with a candidate threshold chosen for calibration.

```powershell
$threshold = Read-Host 'Candidate cosine threshold'
& $python evaluate.py C:\PrivateStudy\calibration.csv --threshold $threshold
```

Choose and freeze a threshold using calibration data and a documented false-acceptance budget. Run the holdout once. FAR divides accepted different-person pairs by all different-person trials. FRR divides rejected same-person pairs by all same-person trials. Missing or multiple detections in either portrait reject the trial. Report detection failures and confidence intervals alongside rates. This evaluates one-to-one matching only. Measure album-level leakage, demographic variation, liveness and real-device latency separately. No human accuracy or operating threshold has been established.

### Local engineering measurement

A CPU-only loopback run on the Codex cloud computer used the included 520×320 two-drawing JPEG, one warm-up and 20 sequential POST /extract requests over one HTTPX connection. All 20 returned two vectors. Mean elapsed time was 134.9 ms and nearest-rank p95 was 212.7 ms, measured with Python perf_counter through response JSON parsing. This small synthetic run excludes Spring, MongoDB, camera capture, device networking and liveness. It provides no human accuracy evidence or production latency guarantee.

The evaluation tool also reports overall accuracy (all correct decisions divided by all trials) and approximate Wilson 95% intervals for accuracy, FAR and FRR. Accuracy depends on the pair mix. These intervals assume independent trials. If people recur across pairs, use participant-level resampling for the final study. A zero observed error count still permits a nonzero underlying error rate.
