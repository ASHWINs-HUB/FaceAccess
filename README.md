# FaceAccess

**Your Face. Your Photos. Your Privacy.**

An Android-first photo-sharing app for event albums. Owners capture or import photos and share a time-limited invitation. Guests can request a personal gallery without registering an account or enrolling a face in advance.

**Face-filtered album preview** · [Android downloads](https://github.com/ASHWINs-HUB/FaceAccess/releases) · Choose the face-filtered albums prerelease. Earlier versions use different access rules. Use a fresh local database. Old unindexed photos cannot be viewed through this version. Only the management screen shows a list of locked IDs. Every image request requires a matching viewer session, even for the photographer. Albums support up to 100 indexed photos.

[Android builds](https://github.com/ASHWINs-HUB/FaceAccess/actions/workflows/apk.yml) · [Test evidence](docs/progress.md) · [Architecture](docs/architecture.md) · [Postman](docs/api/FaceAccess.postman_collection.json) · [Portfolio guide](docs/portfolio.md)

<p align="center">
  <img src="docs/screens/welcome.png" width="29%" alt="FaceAccess welcome screen in dark mode">
  <img src="docs/screens/invite.png" width="29%" alt="Private invitation entry with a sample option">
  <img src="docs/screens/consent.png" width="29%" alt="Privacy notice in light mode">
</p>

*Mobile-sized Expo web previews. The native app supports camera capture and device-protected login.*

> **Use synthetic photos and fictional accounts only.** The motion check accepted a rotated illustration in testing. It cannot prove live presence. Human accuracy and false acceptance rates are unknown. Face processing is disabled by default. The APK connects to your local backend. There is no hosted photo service.

## Try it on Android from Windows

Install Git, Docker Desktop with Linux containers and [Android Platform Tools](https://developer.android.com/tools/releases/platform-tools). Add the folder containing adb.exe to PATH. Start Docker Desktop. Use one Android phone with USB debugging enabled, or an Android emulator. Approve the connection on your own device. Keep ports 8080 and 27017 free.

### Automatic installation

Read the [research model terms](docs/recognition.md). For an eligible test, download and extract [this source ZIP](https://github.com/ASHWINs-HUB/FaceAccess/archive/refs/heads/face-only-albums.zip). Open PowerShell in the folder containing Install-FaceAccess.ps1 and run the command below.

```powershell
.\Install-FaceAccess.ps1 -SyntheticResearch
```

The script downloads the Android preview, verifies its SHA-256 checksum, installs it, starts the services, forwards USB traffic and opens the app. Keep Docker running and the phone connected. Continue at step 3 below. A guest phone must connect to the same backend. To test on one device, copy the invitation, sign out and paste it into **Open an invitation**.

### Manual installation

1. Download the research APK from [Releases](https://github.com/ASHWINs-HUB/FaceAccess/releases) into Downloads as **FaceAccess-research.apk**. Alternatively, open a successful Android build, download its artifact, unzip it and rename the APK. The preview uses a development signing key and includes arm64-v8a and x86_64.
2. Open PowerShell. Run these commands once from the folder where you keep projects.

```powershell
git clone -b face-only-albums https://github.com/ASHWINs-HUB/FaceAccess.git
Set-Location FaceAccess
adb devices
adb install -r "$HOME\Downloads\FaceAccess-research.apk"
.\infrastructure\Start-FaceAccess.ps1 -SyntheticResearch -ConnectAndroid
```

If you downloaded the Windows source ZIP, extract it and open PowerShell inside the FaceAccess folder. Skip the git clone and Set-Location lines.

3. Open FaceAccess. Choose **Create an account**, enter a fictional email and a new test password of at least 12 characters. Select **Manage albums**, name an album and choose **Create private album**. Choose **Take a photo** or **Add photos** and confirm processing. A photo without a detectable face is skipped. Select **Scan to see my photos** to open only your own matches. You can copy the included drawing to the device with the following command.

```powershell
adb push .\ai-service\tests\two-drawings.jpg /sdcard/Pictures/FaceAccess.jpg
```

4. In **Album settings**, generate a link and QR code, inspect download permissions and try revocation. Sign out to use **Open an invitation → Use sample code**. That path lets you inspect the notice without using the camera. The sample never grants access to photos.
5. To stop the services without deleting the database, run the commands below. Disable USB debugging when finished.

```powershell
.\infrastructure\Start-FaceAccess.ps1 -Stop
adb reverse --remove tcp:8080
```

On later visits run the launcher again from the repository. It generates a new login signing key each time. Sign back in after restarting. Windows protects your separate photo key in **%LOCALAPPDATA%\FaceAccess-photo-key.xml**. Losing that file or moving to another Windows user can make old photos unreadable. The local MongoDB has no authentication. Use an isolated development machine.

### Recognition requirements

Review the [model terms](docs/recognition.md) first. The pretrained InsightFace weights are restricted to non-commercial research. No weights ship with this repository or APK. If eligible, use the following command on a disposable setup with synthetic inputs.

```powershell
.\infrastructure\Start-FaceAccess.ps1 -SyntheticResearch -ConnectAndroid
```

The launcher fetches checksum-verified models, starts the internal CPU service and enables a **synthetic-only** threshold of 0.5. Choose indexing during a new upload. See [verification](docs/verification.md) and the [repeatable synthetic test](docs/progress.md) for the full path to matched photos. Existing store-only images stay unindexed.

## Inside the application

| Area | Implementation |
|---|---|
| [Mobile](docs/mobile.md) | React Native, Expo SDK 54, TypeScript, Expo Router, NativeWind, TanStack Query, Axios, Camera, SecureStore and Lucide |
| [Owners](docs/auth.md) | Java 21, Spring Boot, Spring Security, validated REST requests, Argon2id, 15-minute JWTs and server-side logout |
| [Albums](docs/albums.md) | Multi-select uploads, bounded processing queue, retries, duplicate detection, optional alerts, QR links, 24-hour expiry and aggregate activity |
| [Storage](docs/schema.md) | MongoDB and GridFS with per-item AES-256-GCM encryption for normalized photos and embedding batches |
| [Inference](docs/recognition.md) | Private FastAPI service, OpenCV YuNet landmarks, alignment, ArcFace ONNX embeddings and cosine similarity |
| [Gallery](docs/verification.md) | Ten-minute grants, per-image permission checks, responsive thumbnails, full-screen previews and policy-controlled exports |

Spring Boot is the only mobile API. It checks the current invitation before serving viewer photos. Revocation blocks subsequent requests. A viewer can still capture a displayed preview. Group pictures show everyone in the frame.

## Develop and verify

See [Windows source setup](docs/auth.md), [OpenAPI](docs/api/openapi.json), [five testing levels](docs/progress.md) and [GitHub Actions](https://github.com/ASHWINs-HUB/FaceAccess/actions). Use Node 24 with npm ci. The checked-in install script adapts three dependency APIs used by Expo SDK 54. Review it when upgrading Expo.

Before using participant data, address presentation attacks, consent and deletion procedures, measured error rates, model rights, production signing, HTTPS, managed keys and device testing. The [architecture notes](docs/architecture.md) explain the single-instance limits.

For a separate HTTPS build, see the [online preview setup](docs/online.md).
