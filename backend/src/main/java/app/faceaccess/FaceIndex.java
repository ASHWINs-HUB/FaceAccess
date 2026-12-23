package app.faceaccess;

import java.nio.ByteBuffer;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE;

@Document("faces")
record FaceSet(@Id String photoId, @Indexed String albumId, String version,
               byte[] ciphertext, Instant consentConfirmedAt) {}

record PhotoKey(@Id String photoId) {}
interface FaceSets extends MongoRepository<FaceSet,String> {
    long countByAlbumId(String albumId);
    @org.springframework.data.mongodb.repository.Query(value="{albumId:?0, _id:{$in:?1}}",fields="{_id:1}")
    List<PhotoKey> findByAlbumIdAndPhotoIdIn(String albumId, Set<String> ids);
    boolean existsByPhotoIdAndAlbumId(String photoId,String albumId);
    void deleteByPhotoIdAndAlbumId(String photoId,String albumId);
    List<FaceSet> findTop101ByAlbumId(String albumId);
    void deleteByAlbumId(String albumId);
}

@Service
class FaceIndex {
    static final String VERSION = "yunet-202303-arcface-mbf-9cc6e4a7-v1";
    record Extraction(String version, float[][] vectors) {}
    record Scores(double[] scores) {}
    private final RestClient client;
    private final com.fasterxml.jackson.databind.ObjectMapper json;
    private final PhotoCipher cipher;
    private final FaceSets sets;

    FaceIndex(@Value("${AI_TOKEN:}") String token, PhotoCipher cipher, FaceSets sets,
              com.fasterxml.jackson.databind.ObjectMapper json) {
        this.json = json;
        this.cipher = cipher;
        this.sets = sets;
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(2));
        factory.setReadTimeout(Duration.ofSeconds(20));
        // Local research deployment only. Never forward the token to an external host.
        client = token.length() < 32 ? null : RestClient.builder()
            .baseUrl("http://127.0.0.1:8091").requestFactory(factory)
            .defaultHeader("Authorization", "Bearer " + token).build();
    }

    Extraction extract(byte[] jpeg) {
        if (client == null) throw new ResponseStatusException(SERVICE_UNAVAILABLE);
        try {
            var result = client.post().uri("/extract").contentType(MediaType.IMAGE_JPEG)
                .body(jpeg).retrieve().body(Extraction.class);
            if (result == null || !VERSION.equals(result.version()) || result.vectors().length > 64)
                throw new IllegalArgumentException();
            for (var row : result.vectors()) {
                if (row.length != 512) throw new IllegalArgumentException();
                double sum = 0;
                for (float v : row) sum += v*v;
                if (!Double.isFinite(sum) || Math.abs(sum - 1) > 0.001) throw new IllegalArgumentException();
            }
            return result;
        } catch (RuntimeException failure) {
            throw new ResponseStatusException(SERVICE_UNAVAILABLE);
        }
    }

    private String context(String album, String photo) {
        return "faces/" + VERSION + "/" + album + "/" + photo;
    }

    float[] motion(byte[][] frames, String direction, double threshold) {
        if (client == null) throw new ResponseStatusException(SERVICE_UNAVAILABLE);
        byte[] payload = null;
        try {
            payload = json.writeValueAsBytes(Map.of("frames", frames, "direction", direction, "minimum", threshold));
            var result = client.post().uri("/motion").contentType(MediaType.APPLICATION_JSON)
                .body(payload).retrieve().body(Extraction.class);
            if (result == null || !VERSION.equals(result.version()) || result.vectors().length != 1
                    || result.vectors()[0].length != 512) throw new IllegalArgumentException();
            return result.vectors()[0];
        } catch (org.springframework.web.client.HttpClientErrorException failure) {
            throw new ResponseStatusException(failure.getStatusCode().value()==422 ?
                org.springframework.http.HttpStatus.FORBIDDEN : SERVICE_UNAVAILABLE);
        } catch (Exception failure) {
            throw new ResponseStatusException(SERVICE_UNAVAILABLE);
        } finally {
            if (payload != null) Arrays.fill(payload, (byte)0);
        }
    }

    void save(String album, String photo, Extraction result) {
        var buffer = ByteBuffer.allocate(result.vectors().length * 512 * Float.BYTES);
        try {
            for (var row : result.vectors()) {
                for (float v : row) buffer.putFloat(v);
                Arrays.fill(row, 0);
            }
            if (buffer.capacity() > 0) {
                byte[] encrypted = cipher.seal(buffer.array(),context(album,photo));
                sets.insert(new FaceSet(photo,album,VERSION,encrypted,Instant.now()));
            }
        } finally { Arrays.fill(buffer.array(),(byte)0); }
    }

    // Internal scoring only. A score is never itself an authorization decision.
    double[] scores(String album, FaceSet set, float[] probe) {
        if (client == null || !album.equals(set.albumId()) || !VERSION.equals(set.version()))
            throw new IllegalArgumentException();
        byte[] plain = cipher.open(set.ciphertext(),context(album,set.photoId()));
        float[][] rows = new float[plain.length / 2048][512];
        try {
            var data = ByteBuffer.wrap(plain).asFloatBuffer();
            for (var row : rows) data.get(row);
            // A byte array lets Spring send Content-Length for the bounded internal API.
            byte[] payload = json.writeValueAsBytes(Map.of("version",VERSION,"probe",probe,"candidates",rows));
            var response = client.post().uri("/match").contentType(MediaType.APPLICATION_JSON)
                .body(payload)
                .retrieve().body(Scores.class);
            if (response == null || response.scores().length != rows.length)
                throw new IllegalStateException();
            for (double value : response.scores())
                if (!Double.isFinite(value) || Math.abs(value)>1) throw new IllegalStateException();
            return response.scores();
        } catch (com.fasterxml.jackson.core.JsonProcessingException | org.springframework.web.client.RestClientException failure) {
            throw new ResponseStatusException(SERVICE_UNAVAILABLE);
        } finally {
            Arrays.fill(plain,(byte)0);
            for (var row : rows) Arrays.fill(row,0);
        }
    }
}
