package app.faceaccess;

import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class GalleryTest {
    ViewerService viewers=mock(ViewerService.class);
    AlbumService albums=mock(AlbumService.class);
    FaceSets faces=mock(FaceSets.class);
    GalleryController controller=new GalleryController(viewers,faces,albums);
    ViewerService.Grant grant=new ViewerService.Grant("digest","album",Set.of("matched"),Instant.now().plusSeconds(60));

    @BeforeEach void prepare(){
        when(viewers.require("session")).thenReturn(grant);
        when(viewers.policy(grant)).thenReturn(new Share("id","album","digest",false,Instant.MAX));
        when(faces.existsByPhotoIdAndAlbumId("matched","album")).thenReturn(true);
    }

    @Test void forbiddenDownloadNeverDecrypts(){
        assertThatThrownBy(()->controller.image("session","matched",GalleryController.Mode.download))
            .hasMessageContaining("403");
        verifyNoInteractions(albums);
    }

    @Test void unmatchedAndDeletedNeverDecrypt(){
        when(faces.existsByPhotoIdAndAlbumId("matched","album")).thenReturn(false);
        for(var kind:GalleryController.Mode.values()){
            for(String id:List.of("other","matched"))
                assertThatThrownBy(()->controller.image("session",id,kind)).hasMessageContaining("404");
        }
        verifyNoInteractions(albums);
    }

    @Test void permittedDownloadIsNeverCached(){
        when(viewers.policy(grant)).thenReturn(new Share("id","album","digest",true,Instant.MAX));
        when(albums.decrypt("album","matched")).thenReturn(new byte[]{1,2});
        var response=controller.image("session","matched",GalleryController.Mode.download);
        assertThat(response.getHeaders().getCacheControl()).isEqualTo("no-store");
        assertThat(response.getHeaders().getContentDisposition().isAttachment()).isTrue();
    }
}
