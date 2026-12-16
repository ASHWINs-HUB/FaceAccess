package app.faceaccess;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/v1/viewer")
class ViewerController {
    private final ViewerService service;
    ViewerController(ViewerService service) { this.service=service; }
    record Entry(String secret, String consentVersion) {}

    @PostMapping("/challenges")
    ViewerService.Challenge start(@RequestBody Entry entry,HttpServletRequest request) {
        return service.start(entry.secret(),entry.consentVersion(),request.getRemoteAddr());
    }

    @PostMapping("/verify")
    ViewerService.Result verify(@RequestParam String challengeId, @RequestParam MultipartFile[] frames) {
        return service.verify(challengeId,frames);
    }

    @GetMapping("/session")
    Map<String,Object> status(@RequestHeader("X-Viewer-Token") String token) {
        var grant=service.require(token);
        return Map.of("expiresAt",grant.expiresAt(),"matchedCount",grant.ids().size());
    }

    @DeleteMapping("/session")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void end(@RequestHeader("X-Viewer-Token") String token) { service.end(token); }
}
