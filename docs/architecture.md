# Architecture decisions

```mermaid
flowchart LR
  Phone[Android · Expo Router] -->|USB reverse tunnel| API[Spring Boot · port 8080]
  API -->|Owner and album records| DB[(MongoDB)]
  API -->|Encrypted photos| FS[(GridFS)]
  API -->|Authenticated loopback| AI[FastAPI · port 8091]
  AI --> Y[YuNet · landmarks]
  Y --> A[ArcFace · embeddings]
  API -. Optional completion message .-> Expo[Expo Push Service]
```

## 1. Spring controls access

Only Spring receives mobile API requests. It validates owners, accepts images, checks consent, and decides which photo identifiers a viewer may use. FastAPI processes pixels and vectors without database access. A leaked photo identifier alone cannot retrieve an image. Docker shares the API network namespace with the AI container so the inference port stays on loopback. The mobile research build permits cleartext on 127.0.0.1 for USB development. A hosted deployment needs HTTPS, verified app links, database authentication and a protected internal network.

## 2. Give viewers a narrow grant

The invitation opens a consent screen. A random, single-use challenge selects a tilt direction. The AI service checks pose and face consistency, then Spring compares the probe with encrypted vectors from just that album. A successful check issues a temporary set of photo IDs. No enrollment or global person index is required. A guest must verify again to see later uploads.

The server checks the current share, session, grant membership and photo record on image requests. Downloads have an additional permission check. Removing a share stops future requests. Copies already displayed, captured or exported cannot be retrieved from a guest's device. A group photograph reveals other people in that picture.

## 3. Bound the workload

One worker and a four-item queue keep memory use bounded during background uploads. Jobs expire from memory after 15 minutes. The app polls for status, distinguishes duplicates and can retry failures. A restart loses unfinished work. Matching reads at most 101 face records and rejects albums above 100 indexed photos. Linear search keeps the authorization scope explicit. Larger deployments need a durable queue, partitioned retrieval, load testing and shared revocation state before adding replicas.

## 4. Protect data throughout its lifetime

Every stored image and embedding batch uses envelope encryption. Spring needs both the database and the independent wrapping key to read them. Database metadata remains visible. Stored face records follow photo deletion. Viewer frames and probe vectors are transient. See [schema](schema.md) and [verification](verification.md) for retention limits. Production needs a key management service, separate backup and deletion policies, privacy review and monitoring that excludes identifiers, photos and credentials.

## Contracts

Import the [OpenAPI snapshot](api/openapi.json) or [Postman collection](api/FaceAccess.postman_collection.json) into Postman. Run the collection sequentially on a disposable database with a local API on port 8080. The collection creates a fictional user and deletes its sample album. Use the Spring docs profile locally for live /v3/api-docs and Swagger UI. Keep that profile off in deployment.
