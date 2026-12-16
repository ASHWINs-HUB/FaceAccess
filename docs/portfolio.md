# Presenting FaceAccess

## Resume wording

- Built an Android-first photo-sharing prototype in React Native and Spring Boot with encrypted GridFS storage, expiring QR invitations and server-enforced access to individual images.
- Integrated a private FastAPI service using YuNet and ArcFace. Tested the complete synthetic path from queued upload through gallery access, export restrictions, photo deletion and link revocation.
- Automated checks across Java, Python and TypeScript with JUnit, Pytest, Jest and GitHub Actions. Measured API and processing latency on controlled synthetic inputs.

Use [measured results](progress.md) alongside sample counts. Describe your own contribution accurately, including assisted development and any changes you personally verified.

## 90-second demonstration

| Time | Screen and narration |
|---|---|
| 0–10 s | Introduce the problem. An event photographer wants to share individual photos without a public gallery. |
| 10–28 s | Open a fictional account and create a private album. Upload the included drawing. Explain why storage and indexing are separate choices. |
| 28–42 s | Show processing and duplicate handling. Generate a disposable invitation with downloads off. Blur the QR and secret before publishing. |
| 42–55 s | Show the guest notice and decline once. Explain that the guest needs no account. |
| 55–72 s | Show the synthetic integration run. Point out the allowed preview, denied unrelated image and denied export. Explain that a drawing passed the motion check. |
| 72–84 s | Revoke the link and show the next request failing. Explain that existing copies cannot be recalled. |
| 84–90 s | Close with the test evidence and next milestone of independently assessed liveness. |

Avoid recording real faces, account details, tokens, notification trays or private paths. Label any edited jumps between a device and the automated test.

## Interview questions

**Why split Java and Python?** Spring owns identity, persistence and policy. Python hosts the vision libraries behind a narrow internal interface. This keeps the model replaceable and limits access to private records.

**How can a guest match without enrollment?** The owner indexes consented photos. At verification the server compares an ephemeral probe with vectors from one album and grants a fixed list of photo IDs. A new photo requires a new check.

**Why use cosine similarity?** Normalization converts the dot product into cosine similarity. Higher scores indicate greater similarity. A score of 0.8 does not mean an 80 percent probability of identity.

**What happens if a link leaks?** The holder can attempt a challenge. Expiry, throttling and rotation limit exposure. The motion heuristic is weak, so the prototype is unsuitable for sensitive content. Verified HTTPS links and independent presentation attack testing are priorities.

**What does encryption protect?** A database-only leak exposes metadata and ciphertext. It does not directly reveal photo pixels or face vectors. Compromise of the running backend or its wrapping key changes that threat model.

**Why can a small pairwise error rate be risky?** A large album creates many opportunities for a false match. Measure wrong photo grants per guest and per album in addition to pairwise FAR and FRR.

**What would you scale first?** Profile peak upload memory and the number of inference calls per verification. Move background jobs and temporary grants to durable or shared infrastructure, then benchmark album-scoped search under concurrency.
