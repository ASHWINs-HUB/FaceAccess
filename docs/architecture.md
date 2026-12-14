# Architecture decision 001 • One authorization boundary

```mermaid
flowchart LR
  Expo -->|HTTPS| Spring[Spring Boot  /v1]
  Spring -->|TLS| Mongo[(MongoDB + GridFS)]
  Spring -->|private mTLS| AI[FastAPI + OpenCV + ArcFace]
  Spring -->|unwrap data keys| KMS[Key store]
```

Spring owns identity, storage and policy. A modified phone cannot grant access. Python isolates native model dependencies and receives only the current job. It has no public ingress, database access or authority to issue tokens. Begin with bounded synchronous processing and per-file retry. Queue work later if measured latency warrants it.

1. Spring validates file signatures, decoded pixel count (20 MP maximum) and size (10 MiB maximum), normalizes orientation and strips EXIF. Python detects faces, aligns landmarks and returns normalized vectors and model version. Seal each image and vector independently using AES-256-GCM, fresh 96-bit nonce and authenticated album, record and version identifiers. Keep wrapped data keys beside ciphertext and the wrapping key outside Mongo. Reject tag errors. Publish ready state last.
2. Exchange a 256-bit invitation secret for a short challenge. Keep secrets out of logs and URLs on the API. After explicit consent, bind a randomized movement sequence to a single-use nonce. Atomically consume it before inference. Stream frames in memory with disk spooling and request logging disabled. Clear transient buffers on success, failure and timeout. Never persist viewer frames or vectors.
3. Python checks liveness and compares cosine similarity against same-version album vectors. Spring intersects candidate IDs with ready photos in that album and records a time-limited allowlist. Deny on any service failure. For each read check expiry, revocation, album, membership and current permission before decrypting. Use Cache-Control no-store. A basic challenge can be fooled. Displayed pixels can be captured even when export is disabled.

## REST contract • proposed

JSON unless specified. IDs are opaque strings. Return 201 for creation, 200 for reads and exchanges, 204 for deletes. Errors use {code, requestId}. Use 400 for validation, 401 for invalid sessions, 404 for inaccessible objects, 413 for size, 429 with Retry-After for throttling and 503 for unavailable inference. Limit by IP and principal or invitation, especially login and verification.

| Method and /v1 path | Input → output |
|---|---|
| POST /auth/register or /auth/login | email,password → ownerId,accessToken,expiresAt (15 min JWT, Argon2id password hash) |
| POST /auth/logout | owner bearer → revoke token ID |
| GET or POST /albums | owner bearer, cursor or title → page or album {id,title} |
| GET, PATCH or DELETE /albums/{id} | owner bearer, optional title → album or empty |
| POST /albums/{id}/photos | owner, multipart file → id,status |
| DELETE /albums/{id}/photos/{photo} | owner → empty |
| POST /albums/{id}/shares | owner, allowDownload → id,link (secret shown once) |
| PATCH or DELETE /shares/{id} | owner, allowDownload or revoke → policy or empty |
| POST /challenges | secret,consentVersion → challengeId,actions,expiresAt |
| POST /verify | multipart challengeId,frames → opaque viewer bearer,expiresAt |
| GET /albums/{id}/photos or /viewer/photos | owner or viewer respectively, cursor → authorized page of IDs and status |
| GET /photos/{id}/{thumbnail,view,download} | scoped bearer → image bytes |
| DELETE /viewer/session | viewer → invalidate and purge grants |

Private POST /extract accepts normalized image bytes and returns vectors. POST /match accepts challenge, frames and bounded batches of candidate vectors and returns live verdict and candidate IDs. Never return scores or vectors to the app.
