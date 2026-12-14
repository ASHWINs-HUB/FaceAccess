# Milestones

| Phase | Evidence or exit criterion | State |
|---|---|---|
| 1 Foundation | Product and architecture docs, Expo version check, strict TypeScript, five passing component tests and Android export | Local checks passed. Device smoke test pending |
| 2 Identity | Spring Security, MongoDB integration, token expiry, SecureStore and sign-out tests | Implemented. Four MongoDB integration tests and seven mobile tests passed locally. Native device check pending |
| 3 Albums | CRUD, GridFS tamper rejection, cross-owner denial and revocation tests | Owner flows implemented. Guest redemption pending |
| 4 Recognition | Licensed model, consented evaluation and measured error rates | Python dependency draft only |
| 5 Verification | Permission denial, replay rejection and transient data cleanup | Planned |
| 6 Gallery | Enforce each image and export permission server-side | Planned |
| 7 Refinement | TalkBack, themes, performance and abuse review | Planned |
| 8 Portfolio | Reproducible APK, CI, metrics, screenshots, demo and interview notes | Mobile and backend workflows configured |

Before Phase 2, run the sample journey and owner routes on Android, verify back behavior, keyboard and large text, and check both system appearances. The current tests mock navigation. They do not establish device behavior. The Java 21 backend has been tested with MongoDB 8.0.12. Python configuration is unverified. No biometric or latency claims are supported yet.
