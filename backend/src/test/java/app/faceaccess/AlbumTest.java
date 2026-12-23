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

    @Autowired FaceSets faceSets;
    @org.springframework.test.context.bean.override.mockito.MockitoSpyBean FaceIndex index;

    void simulateFace() {
        org.mockito.Mockito.doReturn(new FaceIndex.Extraction("test",new float[1][512]))
            .when(index).extract(org.mockito.ArgumentMatchers.any());
    }

    @Test
    @org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable(named="RUN_AI_TEST",matches="yes")
    void researchPipeline() throws Exception {
        String owner=token(), header="Authorization";
        var created=mvc.perform(post("/v1/albums").header(header,owner).contentType("application/json")
            .content("{\"title\":\"Synthetic\"}")).andExpect(status().isCreated()).andReturn();
        String id=json.readTree(created.getResponse().getContentAsString()).get("id").asText();
        String album="/v1/albums/"+id, photos=album+"/photos";
        byte[] fixture=java.nio.file.Files.readAllBytes(java.nio.file.Path.of("../ai-service/tests/two-drawings.jpg"));
        mvc.perform(multipart(photos).file("file",fixture).header(header,owner))
            .andExpect(status().isBadRequest());
        var result=mvc.perform(multipart(photos).file("file",fixture).param("faceConsent","true")
            .header(header,owner)).andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("INDEXED"))
            .andExpect(jsonPath("$.vectors").doesNotExist()).andReturn();
        String photo=json.readTree(result.getResponse().getContentAsString()).get("id").asText();
        var set=faceSets.findById(photo).orElseThrow();
        assertThat(set.ciphertext()).hasSize(2*512*4+88);
        var probe=index.extract(PhotoInput.normalize(new MockMultipartFile("file",fixture))).vectors()[0];
        assertThat(index.scores(id,set,probe)[0]).isGreaterThan(0.999);
        assertThatThrownBy(()->index.scores("other",set,probe)).isInstanceOf(IllegalArgumentException.class);
        mvc.perform(delete(photos+"/"+photo).header(header,owner)).andExpect(status().isNoContent());
        assertThat(faceSets.existsById(photo)).isFalse();
        mvc.perform(delete(album).header(header,owner)).andExpect(status().isNoContent());
    }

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

    @Test void queuedUploadKeepsOneCopyAndRestrictsJobStatus() throws Exception {
        String owner=token(), other=token(), header="Authorization";
        var created=mvc.perform(post("/v1/albums").header(header,owner).contentType("application/json")
            .content("{\"title\":\"Processing\"}")).andExpect(status().isCreated()).andReturn();
        String album="/v1/albums/"+json.readTree(created.getResponse().getContentAsString()).get("id").asText();
        var out=new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(40,40,1),"png",out);
        simulateFace();
        for(String expected:List.of("INDEXED","DUPLICATE")){
            var start=mvc.perform(multipart(album+"/jobs").file("file",out.toByteArray()).param("faceConsent","true").header(header,owner))
                .andExpect(status().isAccepted()).andReturn();
            String statusUrl=album+"/jobs/"+json.readTree(start.getResponse().getContentAsString()).get("jobId").asText();
            mvc.perform(get(statusUrl).header(header,other)).andExpect(status().isNotFound());
            org.awaitility.Awaitility.await().atMost(java.time.Duration.ofSeconds(8)).untilAsserted(()->
                mvc.perform(get(statusUrl).header(header,owner)).andExpect(jsonPath("$.status").value(expected)));
        }
        mvc.perform(get(album+"/photos").header(header,owner)).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(get(album+"/activity").header(header,other)).andExpect(status().isNotFound());
        mvc.perform(get(album+"/activity").header(header,owner)).andExpect(jsonPath("$.active").value(false));
        mvc.perform(delete(album).header(header,owner)).andExpect(status().isNoContent());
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
        org.mockito.Mockito.doReturn(new FaceIndex.Extraction("test",new float[0][]))
            .when(index).extract(org.mockito.ArgumentMatchers.any());
        mvc.perform(multipart(photos).file("file",out.toByteArray()).param("faceConsent","true").header(header,owner))
            .andExpect(jsonPath("$.status").value("NO_FACES"));
        mvc.perform(get(photos).header(header,owner)).andExpect(jsonPath("$").isEmpty());
        simulateFace();
        var result=mvc.perform(multipart(photos).file("file",out.toByteArray()).param("faceConsent","true").header(header,owner))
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
        mvc.perform(get(path).header(header,owner)).andExpect(status().isForbidden());
        var bytes=cipher.open(stored,id+"/"+photo);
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
