# Viewer verification • local research only

The gallery exposes only the session’s matched photo IDs and honors the current export policy. Leave verification off with real event albums. The motion heuristic accepted a rotated drawing during testing. It cannot establish genuine presence or reliably resist replays, screens, masks or synthetic media. The system has no calibrated threshold or measured accuracy on people.

## Run a controlled test

Follow [research setup](recognition.md) including model licensing, local MongoDB, the AI service and key configuration. Use an isolated database and synthetic data. For a native study, obtain explicit consent from every adult participant and follow the approved study protocol. Immediately before launching Spring in that PowerShell window, set the following environment variable.

```powershell
$env:RESEARCH_VIEWER_THRESHOLD = Read-Host 'Enter the study cosine threshold above zero and at most one'
```

Without this variable Spring returns 503 for challenge creation. The integration exercise used 0.5 solely for synthetic drawings. The prototype shares this parameter between frame consistency and album matching. Calibrate each separately before making real access decisions. Clear the variable with `Remove-Item Env:RESEARCH_VIEWER_THRESHOLD` and restart Spring to disable verification.

1. Run the native build using the [Windows instructions](auth.md). Upload a test image with indexing enabled. Generate an invitation under album settings.
2. Open the link or paste it into Open an invitation. The DEMO code keeps the camera disabled. Review the notice before tapping Agree and continue.
3. Start the camera check and grant permission. Capture a straight pose, tilt toward the prompted shoulder and return upright. Keep one face visible. Cancel or leave the screen to clear local captures.
4. Open a matching preview, check export permissions and end the session. Try denial, cancellation, backgrounding and revoking an invitation during the flow. Verify orientation on each device. Physical camera validation is still required.

## API and lifecycle

- POST /v1/viewer/challenges takes the invitation secret and consentVersion research-v1. Spring checks the current share digest, limits starts to six per minute per IP and per invitation, and issues a random 60-second challenge.
- POST /v1/viewer/verify accepts challengeId and three ordered multipart frames fields up to 3 MiB each. Atomic removal consumes the challenge. A bounded in-memory cache rejects exact repeated frame bytes for up to ten minutes. Compression changes can evade this check.
- Internal POST /motion requires a single face in each frame and checks eye-line angle and cross-frame cosine similarity. Spring compares the resulting probe only against the selected album, caps the prototype at 100 indexed photos, and returns a random token, expiry and count. No client receives scores or vectors.
- GET and DELETE /v1/viewer/session use X-Viewer-Token. The token is held in memory and is independent of owner JWTs. The server rechecks the share digest on status reads. Link rotation or revocation blocks use. Session expiry is ten minutes. A failed end request can leave a session active until expiry.
- Challenge, replay and session caches are process-local. A restart clears them. Use a single Spring instance only. No viewer frame or probe is stored in MongoDB. Camera files are transient on device and deletion is best effort. Crashes can interrupt cleanup. Managed runtime memory and transport buffers cannot be guaranteed to be promptly erased.

Before release require verified HTTPS links, stronger presentation attack controls, independent security testing, bounded inference resources, and calibrated recognition. A matched count can itself reveal presence at an event.

## Personalized gallery

Send X-Viewer-Token on GET /v1/viewer/photos and /v1/viewer/photos/{id}/{mode}. Modes are thumbnail (up to 360 pixels on the longest side), view (up to 1440) and download (normalized JPEG). An unmatched or deleted identifier returns 404. A forbidden download or invalid session returns 403. Responses use no-store. The export action opens the operating system share sheet. Disabling downloads cannot prevent screenshots, saving a preview or forwarding an earlier export.
