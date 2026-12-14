package app.faceaccess;

import java.time.Instant;
import java.util.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.UNAUTHORIZED;

@Service
class AuthService {
    private final Owners owners;
    private final PasswordEncoder passwords;
    private final JwtEncoder encoder;
    private final String dummyHash;

    AuthService(Owners owners, PasswordEncoder passwords, JwtEncoder encoder) {
        this.owners = owners;
        this.passwords = passwords;
        this.encoder = encoder;
        dummyHash = passwords.encode(UUID.randomUUID().toString());
    }

    record Session(String ownerId, String accessToken, Instant expiresAt) {}

    Session register(String email, String password) {
        var owner = owners.insert(new Owner(null, email, passwords.encode(password), Instant.now()));
        return issue(owner.id());
    }

    Session login(String email, String password) {
        var owner = owners.findByEmailCanonical(email);
        boolean valid = passwords.matches(password, owner.map(Owner::passwordHash).orElse(dummyHash));
        if (!valid || owner.isEmpty()) throw new ResponseStatusException(UNAUTHORIZED);
        return issue(owner.get().id());
    }

    private Session issue(String id) {
        var now = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.SECONDS);
        var claims = JwtClaimsSet.builder().issuer("faceaccess").audience(List.of("owner"))
            .subject(id).id(UUID.randomUUID().toString()).issuedAt(now).expiresAt(now.plusSeconds(900)).build();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        var jwt = encoder.encode(JwtEncoderParameters.from(header, claims));
        return new Session(id, jwt.getTokenValue(), claims.getExpiresAt());
    }
}
