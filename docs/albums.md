# Private albums

Follow the [Windows setup](auth.md) and rebuild the native app for the new picker and image modules. Use synthetic images or photos whose subjects consented. In My albums, create a private album and choose Add photos. A failed file can be retried separately. Tap a photo to open its deletion confirmation. Settings contains rename, invitation and deletion controls.

## Owner API

Send a valid owner bearer on every request. Inaccessible albums and missing images return 404. IDs are opaque. Examples below are relative to /v1/albums.

| Request | Result |
|---|---|
| GET or POST collection root | List newest first or create with a title of 1–80 characters |
| GET, PATCH or DELETE /{id} | Inspect, rename with a title or remove the album and files |
| POST /{id}/photos | Multipart field file. Optional faceConsent flag. Returns id and STORED, NO_FACES or INDEXED |
| GET /{id}/photos | Array of photo IDs |
| GET or DELETE /{id}/photos/{photo} | Authenticated JPEG response with no-store or deletion |
| POST /{id}/shares | Body {"allowDownload":false}. Returns a one-time display link and replaces the previous secret |
| DELETE /{id}/shares | Revoke the current invitation |

Invitations expire in 24 hours. Rotating or revoking the invitation blocks existing viewer grants. The download flag gates export. A 256-bit random secret travels in the custom scheme fragment. Only its SHA-256 digest persists. Require verified HTTPS app links and a live challenge before enabling guest access.

## Storage and limits

The app sends one multipart file per request. Spring limits input to 10 MiB, 20 million pixels and 12,000 pixels per side. It checks decoded format, applies EXIF orientation and writes fresh JPEG pixels. Transparency becomes white and JPEG re-encoding is lossy. No originals or original names are retained by the server.

GridFS fs.files stores the album ID in metadata and a random UUID as filename. This replaces the separate proposed photos collection for this phase. Each file stores a wrapped 32-byte key followed by the encrypted image. Both fields use AES-256-GCM with independent 12-byte nonces and 16-byte tags. Additional authenticated data binds field type, album and photo. No plaintext leaves the server before successful authentication. Keep PHOTO_KEY_BASE64 separate from JWT_SECRET_BASE64 and never use the test configuration outside tests.

Owner writes are coordinated within one process. No cross-instance lock or atomic multi-document deletion exists. Before scaling, add recoverable deletion jobs, orphan cleanup, a managed key store with rotation, bounded decode concurrency, upload quotas, idempotent retries, pagination and encrypted thumbnails. The owner grid loads full JPEGs. Exact retries are deduplicated within the same album and indexing choice. Re-encoded photos can differ. Test large albums and native picker cache cleanup before real use.

## Processing and alerts

POST /{id}/jobs accepts the same file and faceConsent as a synchronous upload and returns 202. Poll GET /{id}/jobs/{jobId} while QUEUED or PROCESSING. GET /{id}/activity shows the active invitation settings and aggregate completed checks for this process. Repeat visits can increment the count.

Enable upload alerts under Profile. The local build can schedule a completion notification when the app finishes the batch. Remote push needs a separate native build with GOOGLE_SERVICES_FILE pointing to the Android Firebase configuration, an EXPO_PUBLIC_EAS_PROJECT_ID, FCM credentials configured with Expo and push security enabled. Set EXPO_ACCESS_TOKEN only on the Spring process. The local Compose example omits this credential. Delivery is best effort. Messages omit names, album titles and pictures. No external delivery was tested.
