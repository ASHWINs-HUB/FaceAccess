# Storage and expiry

| Location | Key and indexes | Contents and removal |
|---|---|---|
| users | Owner ID, unique canonical email | Argon2id password hash and creation time. Demo accounts persist until database cleanup. |
| revokedTokens | JWT ID, TTL on expiresAt | Logged-out token IDs. Spring separately checks the 15-minute token lifetime. |
| albums | Album ID, ownerId and descending createdAt | Title and creation time. Owner ID scopes all management requests. |
| fs.files and fs.chunks | Unique albumId plus filename, indexed fingerprint | Random photo UUID, album metadata and encrypted normalized JPEG. Keyed fingerprint scopes duplicate checks to album and consent mode. |
| faces | Photo ID, indexed albumId | Model version, confirmation timestamp and encrypted 512-dimensional float vectors for that photo. Deleted with the photo or album. |
| shares | Unique albumId, unique digest, TTL on expiresAt | SHA-256 of invitation secret, download permission and 24-hour expiry. Rotation replaces the current digest. |
| Spring process | Bounded caches | Challenges 60 seconds, session grants and exact replay markers up to ten minutes, processing jobs 15 minutes and aggregate completion counters up to one day. Restart clears these. |
| Device | SecureStore and transient state | Owner token and alert preference in SecureStore. Viewer token in memory. Temporary images are removed on a best-effort basis. |

TTL indexes clean up asynchronously. The application checks expiry before granting access. Data deletion spans several MongoDB operations. An interruption can leave orphaned data. Add reconciliation and backup erasure before holding participant data.
