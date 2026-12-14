package app.faceaccess;

import java.time.Instant;
import java.security.Principal;
import java.util.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.*;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/v1/albums")
class AlbumController {
    private final Albums albums;
    private final AlbumService service;
    AlbumController(Albums albums, AlbumService service) {
        this.albums=albums;
        this.service=service;
    }

    record Title(@NotBlank @Size(max=80) String title) {}
    record Policy(boolean allowDownload) {}

    @GetMapping List<Album> list(Principal p) {
        return albums.findByOwnerIdOrderByCreatedAtDesc(p.getName());
    }

    @PostMapping @ResponseStatus(CREATED)
    Album create(Principal p,@Valid @RequestBody Title title) {
        return albums.insert(new Album(null,p.getName(),title.title().strip(),Instant.now()));
    }

    @GetMapping("/{id}") Album detail(Principal p,@PathVariable String id) {
        return service.owned(p.getName(),id);
    }

    @PatchMapping("/{id}") Album rename(Principal p,@PathVariable String id,@Valid @RequestBody Title title) {
        return service.rename(p.getName(),id,title.title().strip());
    }

    @DeleteMapping("/{id}") @ResponseStatus(NO_CONTENT)
    void delete(Principal p,@PathVariable String id) { service.remove(p.getName(),id); }

    @PostMapping("/{id}/photos") @ResponseStatus(CREATED)
    Map<String,String> upload(Principal p,@PathVariable String id,@RequestParam MultipartFile file,
                              @RequestParam(defaultValue="false") boolean faceConsent) {
        service.owned(p.getName(),id);
        return service.store(p.getName(),id,PhotoInput.normalize(file),faceConsent);
    }

    @GetMapping("/{id}/photos")
    List<String> photos(Principal p,@PathVariable String id) { return service.photos(p.getName(),id); }

    @GetMapping("/{id}/photos/{photo}")
    ResponseEntity<byte[]> image(Principal p,@PathVariable String id,@PathVariable String photo) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.IMAGE_JPEG)
            .body(service.read(p.getName(),id,photo));
    }

    @DeleteMapping("/{id}/photos/{photo}") @ResponseStatus(NO_CONTENT)
    void deletePhoto(Principal p,@PathVariable String id,@PathVariable String photo) {
        service.deletePhoto(p.getName(),id,photo);
    }

    @PostMapping("/{id}/shares") @ResponseStatus(CREATED)
    Map<String,String> issue(Principal p,@PathVariable String id,@RequestBody Policy policy) {
        return Map.of("link",service.issue(p.getName(),id,policy.allowDownload()));
    }

    @DeleteMapping("/{id}/shares") @ResponseStatus(NO_CONTENT)
    void revoke(Principal p,@PathVariable String id) { service.revoke(p.getName(),id); }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    @ResponseStatus(PAYLOAD_TOO_LARGE)
    Map<String,String> oversized() { return Map.of("code","PHOTO_TOO_LARGE"); }
}
