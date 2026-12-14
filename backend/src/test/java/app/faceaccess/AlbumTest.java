package app.faceaccess;

import com.fasterxml.jackson.databind.ObjectMapper;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import org.springframework.data.mongodb.gridfs.GridFsTemplate;
import org.springframework.data.mongodb.core.query.*;
import org.springframework.mock.web.MockMultipartFile;
import java.util.*;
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
class AlbumTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired PhotoCipher cipher;
    @Autowired GridFsTemplate files;
    @Autowired Shares shares;
    @Autowired AuthService auth;

    private String token() {
        return "Bearer "+auth.register(UUID.randomUUID()+"@example.com","sample password").accessToken();
    }

    @Test void rejectsOversizedInput() {
        var file=new MockMultipartFile("file",new byte[10485761]);
        assertThatThrownBy(()->PhotoInput.normalize(file))
            .isInstanceOf(org.springframework.web.server.ResponseStatusException.class)
            .hasMessageContaining("413");
    }

    @Test void tampering() {
        byte[] plain = "sample".getBytes();
        var sealed=cipher.seal(plain,"a/b");
        assertThat(cipher.open(sealed,"a/b")).isEqualTo(plain);
        assertThat(cipher.seal(plain,"a/b")).isNotEqualTo(sealed);
        assertThatThrownBy(()->cipher.open(sealed,"a/c")).isInstanceOf(IllegalStateException.class);
        sealed[sealed.length-1]^=1;
        assertThatThrownBy(()->cipher.open(sealed,"a/b")).isInstanceOf(IllegalStateException.class);
    }

    @Test void lifecycle() throws Exception {
        String owner=token(), other=token();
        String header="Authorization";
        String base="/v1/albums";
        var created=mvc.perform(post(base).header(header,owner).contentType("application/json")
            .content("{\"title\":\"Test\"}")).andExpect(status().isCreated()).andReturn();
        String id=json.readTree(created.getResponse().getContentAsString()).get("id").asText();
        String album=base+"/"+id, photos=album+"/photos";
        mvc.perform(get(base).header(header,other)).andExpect(jsonPath("$").isEmpty());
        mvc.perform(patch(album).header(header,owner).contentType("application/json").content("{\"title\":\"New\"}"))
            .andExpect(jsonPath("$.title").value("New"));
        mvc.perform(delete(album).header(header,other)).andExpect(status().isNotFound());
        mvc.perform(multipart(photos).file("file",new byte[3]).header(header,owner))
            .andExpect(status().isUnsupportedMediaType());
        var out=new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(20,20,1),"png",out);
        mvc.perform(multipart(photos).file("file",out.toByteArray()).header(header,other))
            .andExpect(status().isNotFound());
        var result=mvc.perform(multipart(photos).file("file",out.toByteArray()).header(header,owner))
            .andExpect(status().isCreated()).andReturn();
        String photo=json.readTree(result.getResponse().getContentAsString()).get("id").asText();
        var query=Query.query(Criteria.where("filename").is(photo));
        var file=files.findOne(query);
        byte[] stored;
        try(var in=files.getResource(file).getInputStream()){stored=in.readAllBytes();}
        mvc.perform(get(photos).header(header,owner)).andExpect(jsonPath("$[0]").value(photo));
        String path=photos+"/"+photo;
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(get(path).header(header,other)).andExpect(status().isNotFound());
        var bytes=mvc.perform(get(path).header(header,owner)).andExpect(status().isOk())
            .andExpect(header().string("Cache-Control","no-store")).andReturn().getResponse().getContentAsByteArray();
        assertThat(bytes).startsWith((byte)0xff,(byte)0xd8);
        assertThat(stored).isNotEqualTo(bytes);
        var invite=album+"/shares";
        for(int i=0;i<2;i++){
            var response=mvc.perform(post(invite).header(header,owner).contentType("application/json").content("{}"))
                .andExpect(status().isCreated()).andReturn().getResponse();
            assertThat(response.getContentAsString()).doesNotContain(shares.findByAlbumId(id).orElseThrow().digest());
        }
        mvc.perform(delete(invite).header(header,other)).andExpect(status().isNotFound());
        mvc.perform(delete(invite).header(header,owner)).andExpect(status().isNoContent());
        assertThat(shares.findByAlbumId(id)).isEmpty();
        mvc.perform(delete(album).header(header,owner)).andExpect(status().isNoContent());
        assertThat(files.findOne(query)).isNull();
        mvc.perform(get(path).header(header,owner)).andExpect(status().isNotFound());
    }
}
