package app.faceaccess;

import java.time.Instant;
import java.util.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.*;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.repository.MongoRepository;

@Document("albums")
@CompoundIndex(def="{'ownerId':1,'createdAt':-1}")
record Album(@Id String id, String ownerId, String title, Instant createdAt) {}

interface Albums extends MongoRepository<Album,String> {
    List<Album> findByOwnerIdOrderByCreatedAtDesc(String ownerId);
    Optional<Album> findByIdAndOwnerId(String id, String ownerId);
}

@Document("shares")
record Share(@Id String id, @Indexed(unique=true) String albumId,
             @Indexed(unique=true) String digest, boolean allowDownload,
             @Indexed(expireAfter="0s") Instant expiresAt) {}

interface Shares extends MongoRepository<Share,String> {
    Optional<Share> findByDigest(String digest);
    Optional<Share> findByAlbumId(String albumId);
    void deleteByAlbumId(String albumId);
}
