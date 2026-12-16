package app.faceaccess;

import java.time.Instant;
import java.util.Base64;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.web.SecurityFilterChain;
import static org.springframework.security.config.Customizer.withDefaults;
import static org.springframework.http.HttpMethod.POST;

@Configuration
class Security {
    @Bean PasswordEncoder passwords() {
        return new Argon2PasswordEncoder(16, 32, 1, 19456, 2);
    }

    @Bean SecretKey signingKey(@Value("${JWT_SECRET_BASE64}") String secret) {
        byte[] bytes = Base64.getDecoder().decode(secret);
        if (bytes.length < 32) throw new IllegalArgumentException("Require at least 32 random bytes");
        return new SecretKeySpec(bytes, "HmacSHA256");
    }

    @Bean JwtEncoder encoder(SecretKey key) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(key));
    }

    @Bean JwtDecoder decoder(SecretKey key, Revocations revoked) {
        var decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<Jwt>(
            JwtValidators.createDefaultWithIssuer("faceaccess"),
            jwt -> jwt.getExpiresAt() != null && jwt.getExpiresAt().isAfter(Instant.now())
                && jwt.getId() != null && jwt.getSubject() != null
                && jwt.getAudience() != null && jwt.getAudience().contains("owner")
                && !revoked.existsById(jwt.getId())
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token"))));
        return decoder;
    }

    @Bean SecurityFilterChain api(HttpSecurity http) throws Exception {
        // Only explicit Authorization headers authenticate requests. No cookie sessions.
        return http.csrf(c -> c.disable())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a.requestMatchers("/v3/api-docs","/v3/api-docs/**","/swagger-ui/**","/swagger-ui.html").permitAll().requestMatchers(POST, "/v1/auth/register", "/v1/auth/login", "/v1/viewer/challenges", "/v1/viewer/verify")
                .permitAll().requestMatchers(org.springframework.http.HttpMethod.GET,"/v1/viewer/photos","/v1/viewer/photos/*/*").permitAll()
            .requestMatchers("/v1/viewer/session").permitAll().anyRequest().authenticated())
            .oauth2ResourceServer(o -> o.jwt(withDefaults())).build();
    }
}
