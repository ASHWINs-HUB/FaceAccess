package app.faceaccess;

import com.github.benmanes.caffeine.cache.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/v1/auth")
class AuthController {
    @org.springframework.beans.factory.annotation.Value("${registration.email:*}")
    private String registrationEmail;
    private final AuthService auth;
    private final Revocations revoked;
    private final Cache<String, AtomicInteger> attempts = Caffeine.newBuilder()
        .maximumSize(10000).expireAfterWrite(Duration.ofMinutes(1)).build();

    AuthController(AuthService auth, Revocations revoked) {
        this.auth = auth;
        this.revoked = revoked;
    }

    record Credentials(@NotBlank @Email @Size(max=254) String email,
                       @NotBlank @Size(min=12,max=128) String password) {
        Credentials {
            if (email != null) email = email.strip().toLowerCase(Locale.ROOT);
        }
    }

    private void limit(HttpServletRequest request) {
        if (attempts.get(request.getRemoteAddr(), k -> new AtomicInteger()).incrementAndGet() > 15)
            throw new ResponseStatusException(TOO_MANY_REQUESTS);
    }

    @PostMapping("/register")
    @ResponseStatus(CREATED)
    AuthService.Session register(@Valid @RequestBody Credentials body, HttpServletRequest request) {
        limit(request);
        if (!"*".equals(registrationEmail) && !body.email().equalsIgnoreCase(registrationEmail.trim()))
            throw new ResponseStatusException(FORBIDDEN);
        return auth.register(body.email(), body.password());
    }

    @PostMapping("/login")
    AuthService.Session login(@Valid @RequestBody Credentials body, HttpServletRequest request) {
        limit(request);
        return auth.login(body.email(), body.password());
    }

    @GetMapping("/me")
    Map<String,String> me(@AuthenticationPrincipal Jwt token) {
        return Map.of("ownerId", token.getSubject());
    }

    @PostMapping("/logout")
    @ResponseStatus(NO_CONTENT)
    void logout(@AuthenticationPrincipal Jwt token) {
        revoked.save(new Revocation(token.getId(), token.getExpiresAt()));
    }
}

@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler({MethodArgumentNotValidException.class, DuplicateKeyException.class,
        ResponseStatusException.class, org.springframework.http.converter.HttpMessageNotReadableException.class,
        org.springframework.dao.DataAccessException.class})
    ResponseEntity<?> handle(Exception failure) {
        HttpStatusCode status = switch (failure) {
            case DuplicateKeyException duplicate -> CONFLICT;
            case ResponseStatusException response -> response.getStatusCode();
            case org.springframework.dao.DataAccessException unavailable -> SERVICE_UNAVAILABLE;
            default -> BAD_REQUEST;
        };
        var result = ResponseEntity.status(status);
        if (status.value() == 429) result.header("Retry-After", "60");
        return result.body(Map.of("code", "REQUEST_" + status.value(), "requestId", UUID.randomUUID()));
    }
}
