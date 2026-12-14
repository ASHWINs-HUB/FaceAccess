# MongoDB schema v1

Use ObjectId references, UTC dates, createdAt on all records and schema validators. U means unique. TTL means an expiresAt index with expireAfterSeconds zero. TTL cleanup is delayed, so compare timestamps at every read.

| Collection | Required fields beyond _id | Indexes |
|---|---|---|
| users | emailCanonical, passwordHash | emailCanonical U |
| albums | ownerId, title, state | ownerId + createdAt |
| photos | albumId, gridId, mime, status, keyEnvelope, nonce, tag | albumId + status + _id, gridId U |
| faces | albumId, photoId, ordinal, modelVersion, ciphertext, keyEnvelope, nonce, tag | photoId + ordinal U, albumId + modelVersion |
| shares | albumId, secretDigest, allowDownload, revokedAt nullable | secretDigest U, albumId |
| challenges | shareId, nonceDigest, actions, consentVersion, acceptedAt, consumedAt nullable, expiresAt | nonceDigest U, TTL 60s lifetime |
| sessions | shareId, albumId, tokenDigest, expiresAt | tokenDigest U, shareId, TTL 10 min lifetime |
| grants | sessionId, photoId, expiresAt | sessionId + photoId U, TTL same as session |
| revokedTokens | jwtId, expiresAt | jwtId U, TTL |
| fs.files and fs.chunks | GridFS ciphertext only, opaque filename | files_id + n U on chunks |

Digest random secrets with SHA-256. No raw viewer identifiers. On revocation disable the share first, then purge sessions, challenges and grants. On album deletion mark unavailable before cascading through shares, photos, faces and GridFS. Retry incomplete cleanup and reconcile orphan chunks. Retain owner templates only while the photo is active. Define backup erasure deadlines before pilot.
