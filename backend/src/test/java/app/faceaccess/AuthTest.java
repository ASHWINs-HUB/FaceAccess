package app.faceaccess;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import java.time.Instant;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.assertj.core.api.Assertions.assertThat;

@org.springframework.test.context.ActiveProfiles("test")
@SpringBootTest(properties={
    "spring.data.mongodb.uri=mongodb://127.0.0.1:27017/faceaccess_test?serverSelectionTimeoutMS=3000",
    "JWT_SECRET_BASE64=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="})
@AutoConfigureMockMvc
class AuthTest {
    @Autowired MockMvc mvc;
    @Autowired Owners owners;
    @Autowired ObjectMapper json;
    private final String email = UUID.randomUUID()+"@example.com";
    private final String body = "{\"email\":\""+email+"\",\"password\":\"sample password\"}";

    @Test void lifecycle() throws Exception {
        var response = mvc.perform(post("/v1/auth/register").contentType("application/json").content(body))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.passwordHash").doesNotExist())
            .andReturn().getResponse();
        var owner = owners.findByEmailCanonical(email).orElseThrow();
        assertThat(owner.passwordHash()).startsWith("$argon2id$");
        mvc.perform(post("/v1/auth/register").contentType("application/json").content(body.replace(email,email.toUpperCase())))
            .andExpect(status().isConflict());
        mvc.perform(post("/v1/auth/login").contentType("application/json").content(body.replace("sample","wrong1")))
            .andExpect(status().isUnauthorized());
        mvc.perform(post("/v1/auth/login").contentType("application/json").content(body))
            .andExpect(status().isOk()).andExpect(jsonPath("$.ownerId").value(owner.id()));
        String bearer = "Bearer "+json.readTree(response.getContentAsString()).get("accessToken").asText();
        mvc.perform(get("/v1/auth/me").header("Authorization",bearer))
            .andExpect(status().isOk()).andExpect(jsonPath("$.ownerId").value(owner.id()));
        mvc.perform(post("/v1/auth/logout").header("Authorization",bearer)).andExpect(status().isNoContent());
        mvc.perform(get("/v1/auth/me").header("Authorization",bearer)).andExpect(status().isUnauthorized());
        owners.delete(owner);
    }

    @Test void validation() throws Exception {
        mvc.perform(post("/v1/auth/register").contentType("application/json").content("{}"))
            .andExpect(status().isBadRequest());
        mvc.perform(get("/v1/auth/me")).andExpect(status().isUnauthorized());
        mvc.perform(get("/v1/auth/me").header("Authorization","Bearer invalid")).andExpect(status().isUnauthorized());
    }

    @Autowired JwtEncoder encoder;

    @Test void expiredEvenWithinDefaultClockSkew() throws Exception {
        Instant now = Instant.now();
        var claims = JwtClaimsSet.builder().issuer("faceaccess").audience(List.of("owner"))
            .subject("sample").id(UUID.randomUUID().toString())
            .issuedAt(now.minusSeconds(901)).expiresAt(now.minusSeconds(1)).build();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        var jwt = encoder.encode(JwtEncoderParameters.from(header, claims));
        mvc.perform(get("/v1/auth/me").header("Authorization","Bearer "+jwt.getTokenValue()))
            .andExpect(status().isUnauthorized());
    }

    @Test void limits() throws Exception {
        for(int i=0;i<16;i++)
            mvc.perform(post("/v1/auth/login").with(r->{r.setRemoteAddr("127.0.0.2");return r;})
                .contentType("application/json").content(body))
                .andExpect(status().is(i<15 ? 401 : 429));
    }
}
