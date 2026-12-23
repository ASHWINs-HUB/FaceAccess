package app.faceaccess;

import com.github.benmanes.caffeine.cache.*;
import java.io.IOException;
import java.security.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Service
class ViewerService {
    record Challenge(String challengeId, String direction, Instant expiresAt) {}
    record Result(String token, Instant expiresAt, int matchedCount) {}
    record Pending(String digest, String direction, Instant expiresAt) {}
    record Grant(String digest, String album, Set<String> ids, Instant expiresAt) {}

    private final Shares shares;
    private final FaceSets faces;
    private final FaceIndex index;
    private final double threshold;
    private final SecureRandom random = new SecureRandom();
    private final Cache<String, Pending> pending = cache(60);
    private final Cache<String, Grant> sessions = cache(600);
    private final Cache<String, Boolean> replay = cache(600);
    private final Cache<String, AtomicInteger> completions = cache(86400);
    private final Cache<String, AtomicInteger> attempts = cache(60);

    private static <T> Cache<String,T> cache(int seconds) {
        return Caffeine.newBuilder().maximumSize(4096).expireAfterWrite(Duration.ofSeconds(seconds)).build();
    }

    private final Clock clock;

    @org.springframework.beans.factory.annotation.Autowired
    ViewerService(Shares shares, FaceSets faces, FaceIndex index,
                  @Value("${RESEARCH_VIEWER_THRESHOLD:0}") double threshold) {
        this(shares,faces,index,threshold,Clock.systemUTC());
    }

    ViewerService(Shares shares, FaceSets faces, FaceIndex index, double threshold, Clock clock) {
        this.clock=clock;
        this.shares=shares;
        this.faces=faces;
        this.index=index;
        this.threshold=threshold;
    }

    private String secret() {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(random.generateSeed(32));
    }

    private String hash(byte[] bytes) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)); }
        catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }

    // A separate view-only invitation keeps the shared QR valid during owner scans.
    private final Cache<String, Share> scans = cache(720);

    String ownerScan(String album) {
        String token=secret();
        String digest=hash(Base64.getUrlDecoder().decode(token));
        scans.put(digest,new Share(null,album,digest,false,clock.instant().plusSeconds(720)));
        return token;
    }

    private Share active(String digest) {
        var scan=scans.getIfPresent(digest);
        if(scan!=null && scan.expiresAt().isAfter(clock.instant())) return scan;
        return shares.findByDigest(digest).filter(s->s.expiresAt()!=null && s.expiresAt().isAfter(clock.instant())).orElseThrow(()->new ResponseStatusException(FORBIDDEN));
    }

    private void limit(String key) {
        if (attempts.get(key, k->new AtomicInteger()).incrementAndGet()>6)
            throw new ResponseStatusException(TOO_MANY_REQUESTS);
    }

    Challenge start(String invitation, String consent, String address) {
        if (!(threshold>0 && threshold<=1)) throw new ResponseStatusException(SERVICE_UNAVAILABLE);
        limit("ip/"+address);
        if (!"research-v1".equals(consent) || invitation==null ||
            !invitation.matches("[A-Za-z0-9_-]{43}")) throw new ResponseStatusException(BAD_REQUEST);
        String digest=hash(Base64.getUrlDecoder().decode(invitation));
        active(digest);
        limit("share/"+digest);
        var challenge=new Challenge(secret(),random.nextBoolean()?"left":"right",clock.instant().plusSeconds(60));
        pending.put(challenge.challengeId(),new Pending(digest,challenge.direction(),challenge.expiresAt()));
        return challenge;
    }

    Result verify(String id, MultipartFile[] files) {
        // Atomic removal makes concurrent submissions and all failures consume the challenge.
        var request=pending.asMap().remove(id);
        if (request==null || !request.expiresAt().isAfter(clock.instant()))
            throw new ResponseStatusException(FORBIDDEN);
        var share=active(request.digest());
        if (files.length!=3) throw new ResponseStatusException(BAD_REQUEST);
        byte[][] frames=new byte[3][];
        float[] probe=null;
        try {
            for(int i=0;i<3;i++) {
                if (files[i].isEmpty() || files[i].getSize()>3*1024*1024)
                    throw new ResponseStatusException(PAYLOAD_TOO_LARGE);
                frames[i]=files[i].getBytes();
                if (replay.asMap().putIfAbsent(hash(frames[i]),true)!=null)
                    throw new ResponseStatusException(FORBIDDEN);
            }
            probe=index.motion(frames,request.direction(),threshold);
            var candidates=faces.findTop101ByAlbumId(share.albumId());
            if(candidates.size()>100) throw new ResponseStatusException(SERVICE_UNAVAILABLE);
            Set<String> allowed=new HashSet<>();
            for(var photo:candidates) {
                if(!request.expiresAt().isAfter(clock.instant())) throw new ResponseStatusException(FORBIDDEN);
                if(Arrays.stream(index.scores(share.albumId(),photo,probe)).anyMatch(s->s>=threshold))
                    allowed.add(photo.photoId());
            }
            active(request.digest());
            if(!request.expiresAt().isAfter(clock.instant())) throw new ResponseStatusException(FORBIDDEN);
            String token=secret();
            Instant expires=clock.instant().plusSeconds(600);
            sessions.put(token,new Grant(request.digest(),share.albumId(),Set.copyOf(allowed),expires));
            completions.get(request.digest(), k->new AtomicInteger()).incrementAndGet();
            return new Result(token,expires,allowed.size());
        } catch(IOException error) {
            throw new ResponseStatusException(BAD_REQUEST);
        } finally {
            for(byte[] frame:frames) if(frame!=null) Arrays.fill(frame,(byte)0);
            if(probe!=null) Arrays.fill(probe,0);
        }
    }

    Grant require(String token) {
        var grant=sessions.getIfPresent(token);
        if(grant==null || !grant.expiresAt().isAfter(clock.instant())) throw new ResponseStatusException(FORBIDDEN);
        active(grant.digest());
        return grant;
    }

    Share policy(Grant grant) {
        Share share=active(grant.digest());
        if(!grant.album().equals(share.albumId())) throw new ResponseStatusException(FORBIDDEN);
        return share;
    }

    record Activity(boolean active, boolean allowDownload, Instant expiresAt, int completedChecks) {}

    Activity activity(String album) {
        return shares.findByAlbumId(album).filter(s->s.expiresAt()!=null && s.expiresAt().isAfter(clock.instant()))
            .map(s->new Activity(true,s.allowDownload(),s.expiresAt(),
                completions.get(s.digest(),k->new AtomicInteger()).get()))
            .orElse(new Activity(false,false,null,0));
    }

    void end(String token) { sessions.invalidate(token); }
}
