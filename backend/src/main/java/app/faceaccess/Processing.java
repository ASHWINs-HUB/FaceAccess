package app.faceaccess;

import com.github.benmanes.caffeine.cache.*;
import java.util.*;
import java.time.Duration;
import java.util.concurrent.*;
import java.security.Principal;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import jakarta.annotation.PreDestroy;

@RestController
@RequestMapping("/v1/albums/{album}")
class Processing {
    record Job(String jobId,String status,String photoId) {}
    private record Key(String owner,String album,String job) {}
    private final Cache<Key,Job> jobs=Caffeine.newBuilder().maximumSize(2048)
        .expireAfterWrite(Duration.ofMinutes(15)).build();
    private final ThreadPoolExecutor worker=new ThreadPoolExecutor(
        1,1,0,TimeUnit.MILLISECONDS,new ArrayBlockingQueue<>(4));
    private final AlbumService albums;
    private final ViewerService viewers;
    private final PhotoCipher cipher;
    private final CompletionAlerts alerts;

    Processing(AlbumService albums,ViewerService viewers,PhotoCipher cipher,CompletionAlerts alerts) {
        this.alerts=alerts;
        this.albums=albums;
        this.viewers=viewers;
        this.cipher=cipher;
    }

    @GetMapping("/activity")
    ViewerService.Activity activity(Principal owner,@PathVariable String album) {
        albums.owned(owner.getName(),album);
        return viewers.activity(album);
    }

    @PostMapping("/jobs")
    @ResponseStatus(HttpStatus.ACCEPTED)
    Job enqueue(Principal owner,@PathVariable String album,@RequestParam MultipartFile file,
                @RequestParam(defaultValue="false") boolean faceConsent,
                @RequestParam(required=false) String pushToken) {
        albums.owned(owner.getName(),album);
        if(!faceConsent) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        if(worker.getQueue().remainingCapacity()==0) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS);
        var key=new Key(owner.getName(),album,UUID.randomUUID().toString());
        var queued=new Job(key.job(),"QUEUED",null);
        byte[] image=PhotoInput.normalize(file);
        byte[] sealed;
        try { sealed=cipher.seal(image,"queue/"+key.job()); }
        finally {Arrays.fill(image,(byte)0);}
        jobs.put(key,queued);
        try { worker.execute(()->{process(key,sealed,faceConsent);alerts.completed(pushToken);}); }
        catch(RejectedExecutionException full){
            jobs.invalidate(key);
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS);
        }
        return queued;
    }

    private void process(Key key,byte[] sealed,boolean consent) {
        byte[] image=null;
        try {
            jobs.put(key,new Job(key.job(),"PROCESSING",null));
            image=cipher.open(sealed,"queue/"+key.job());
            var result=albums.store(key.owner(),key.album(),image,consent);
            jobs.put(key,new Job(key.job(),result.get("status"),result.get("id")));
        } catch(RuntimeException failure) {
            jobs.put(key,new Job(key.job(),"FAILED",null));
        } finally {
            if(image!=null) Arrays.fill(image,(byte)0);
            Arrays.fill(sealed,(byte)0);
        }
    }

    @GetMapping("/jobs/{job}")
    Job status(Principal owner,@PathVariable String album,@PathVariable String job) {
        albums.owned(owner.getName(),album);
        var result=jobs.getIfPresent(new Key(owner.getName(),album,job));
        if(result==null)throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return result;
    }

    @PreDestroy void stop(){worker.shutdownNow();}
}
