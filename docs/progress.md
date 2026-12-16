# Milestones

| Phase | Evidence or exit criterion | State |
|---|---|---|
| 1 Foundation | Product and architecture docs, Expo version check, strict TypeScript, five passing component tests and Android export | Local checks passed. Device smoke test pending |
| 2 Identity | Spring Security, MongoDB integration, token expiry, SecureStore and sign-out tests | Implemented. Four MongoDB integration tests and seven mobile tests passed locally. Native device check pending |
| 3 Albums | CRUD, GridFS tamper rejection, cross-owner denial and revocation tests | Owner flows implemented. Guest redemption pending |
| 4 Recognition | Licensed model, consented evaluation and measured error rates | Local inference and encrypted indexing implemented. Consented threshold evaluation pending |
| 5 Verification | Permission denial, replay rejection and transient data cleanup | Local research flow tested on synthetic inputs. Device and human evaluation pending |
| 6 Gallery | Enforce each image and export permission server-side | Planned |
| 7 Refinement | TalkBack, themes, performance and abuse review | Planned |
| 8 Portfolio | Reproducible APK, CI, metrics, screenshots, demo and interview notes | Mobile, AI and backend workflows configured |

For device validation, run the sample journey and owner routes on Android, verify back behavior, keyboard and large text, and check both system appearances. The current tests mock navigation. They do not establish device behavior. The Java 21 backend has been tested with MongoDB 8.0.12. Python 3.12 synthetic model tests run locally. See recognition.md for synthetic extraction timing. Real-world accuracy and latency remain unmeasured.
