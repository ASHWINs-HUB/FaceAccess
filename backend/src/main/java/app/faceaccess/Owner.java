package app.faceaccess;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.Optional;

@Document("users")
record Owner(@Id String id, @Indexed(unique = true) String emailCanonical,
             String passwordHash, Instant createdAt) {}

interface Owners extends MongoRepository<Owner, String> {
    Optional<Owner> findByEmailCanonical(String email);
}

@Document("revokedTokens")
record Revocation(@Id String jwtId, @Indexed(expireAfter = "0s") Instant expiresAt) {}

interface Revocations extends MongoRepository<Revocation, String> {}
