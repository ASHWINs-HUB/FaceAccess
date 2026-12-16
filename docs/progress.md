# Test evidence and project status

## Five levels in execution order

Run against the code at [df8638d](https://github.com/ASHWINs-HUB/FaceAccess/commit/df8638d). All five local levels passed again after [c339c95](https://github.com/ASHWINs-HUB/FaceAccess/commit/c339c95) fixed the owner landing screen following an invitation decline. The timing table below retains the first measured run at df8638d.

| Level | Result | Scope |
|---|---|---|
| 1. Units and components | 40 passed | 12 Python, 9 JUnit and 19 Jest tests. TypeScript also passed. Jest measured 45.87% lines and 40.05% branches across app routes, services, features and components. |
| 2. Integration | 11 passed | Two real ONNX model tests with synthetic drawings and nine Spring tests against MongoDB, including AI indexing. Separately, Newman passed 14 Postman assertions. |
| 3. End-to-end API | Two synthetic runs passed | Queued import, indexing, three frames, matched gallery, thumbnail, preview, export off and on, deletion, revocation and logout. Both requested tilt directions occurred. |
| 4. Security and performance | Regression checks passed, moderate dependency findings remain | Anonymous and cross-owner requests, invalid files, unauthorized photo IDs, missing consent, challenge reuse, throttling, revoked credentials and timing samples. |
| 5. Packaging and device | Android 14 emulator passed | [APK build](https://github.com/ASHWINs-HUB/FaceAccess/actions/runs/49866557269) and [Android acceptance](https://github.com/ASHWINs-HUB/FaceAccess/actions/runs/49870044001) passed. The installed APK opened the sample invitation, declined consent, registered an owner, restored the session after force-stop and created an album against Spring and MongoDB. |

The production-dependency npm audit reported 21 moderate findings through css-what, glob and minimatch. It reported zero high or critical findings in that run. Keep reviewing dependency updates. Forcing incompatible major versions can break the Expo build. These checks do not establish production security.

## Local timing samples

One client, sequential HTTP requests on Linux loopback in a shared cloud workspace, CPU inference, Java 21, MongoDB 8 and Python 3.12. The image was a 520 × 320 synthetic drawing. The indexed upload series uses small pixel changes to avoid duplicate detection. Times depend on machine load.

| Operation | Samples | Mean | p95 |
|---|---:|---:|---:|
| Authenticated GET /v1/auth/me | 30 | 8.8 ms | 18.4 ms |
| Synchronous indexed upload after warm-up | 20 | 169.3 ms | 231.5 ms |
| POST /v1/viewer/verify | 2 | 193.8 ms | Too few samples |
| Queued upload until polling observed completion | 2 | 550.0 ms | Too few samples |

Verification took 210.0 and 177.6 ms, excluding capture, human movement and mobile networking. Job completion took 535.3 and 564.6 ms including polling. The two runs used synthetic frames from a rotated drawing. **This demonstrates a failure of liveness assurance.** Do not infer human accuracy from successful software tests. Accuracy, false acceptance and false rejection remain unmeasured pending a consented, independently reviewed study. See [evaluation method](recognition.md).

## Reproduce the local run on Windows

Use a disposable MongoDB instance. The integration tests manage data in faceaccess_test and the local scripts create fictional accounts in faceaccess_smoke. Install Git, Docker Desktop, JDK 21, Maven 3.9.9, Node 24 and Python 3.12. Keep ports 8091 and 18080 free. Run from the repository root only after confirming eligibility under the [model license](recognition.md). Stop any manual AI server first.

```powershell
docker compose up -d mongo
Push-Location mobile
npm ci
Pop-Location
Push-Location ai-service
py -3.12 -m venv .venv
$python = (Resolve-Path .\.venv\Scripts\python.exe).Path
& $python -m pip install -r requirements.txt
$env:RESEARCH_ONLY = 'yes'
& $python fetch_models.py
Pop-Location
& $python infrastructure/validate.py
```

The driver stops on first failure. It launches disposable local processes and tests the Android bundle. GitHub Actions separately builds the native APK and runs an Android 14 emulator. The [container check](https://github.com/ASHWINs-HUB/FaceAccess/actions/runs/49860169274) verified a Linux Compose build, registration and AI imports without weights. The [Windows check](https://github.com/ASHWINs-HUB/FaceAccess/actions/runs/49862298548) exercised credential persistence and mode selection with simulated Docker, adb and HTTP calls. An end-to-end Windows Docker Desktop run remains unverified.

## Eight project phases

| Phase | Delivered | Further validation |
|---|---|---|
| 1. Foundation | Product requirements, visual system, navigation, architecture and API contracts | Small displays and large fonts |
| 2. Identity | Owner registration, sessions, logout, throttling and secure device storage | Recovery, account enumeration and key rotation review |
| 3. Albums | CRUD, metadata stripping, encrypted GridFS, links and QR | Interrupted deletion recovery and large libraries |
| 4. Recognition | YuNet, alignment, ArcFace, encrypted vectors and offline evaluation | Model rights and human calibration |
| 5. Verification | Consent, challenge, basic motion heuristic and temporary grants | Strong presentation attack controls and physical cameras |
| 6. Gallery | Grant filtering, responsive grid, previews, export and revocation | Native export destinations and residual cache review |
| 7. Refinement | Processing status, retries, deduplication, aggregate activity and optional alerts | TalkBack, physical notifications and real push delivery |
| 8. Delivery | CI, Docker, APK workflow, screenshots and [interview guide](portfolio.md) | Production signing, deployment security and iOS device checks |

## Physical device checklist

Use both appearances and increased system font size. Test TalkBack focus order, keyboard dismissal, back navigation, permission denial, airplane mode, upload interruption and app restart. Check the camera's left and right orientation on each device. Verify session cleanup after backgrounding, then inspect cache behavior after export. Never enable the synthetic threshold for real participants.
