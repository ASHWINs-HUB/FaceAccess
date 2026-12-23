package app.faceaccess;

import java.time.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class ViewerTest {
    Shares shares=mock(Shares.class);
    FaceSets sets=mock(FaceSets.class);
    FaceIndex ai=mock(FaceIndex.class);
    Clock clock=mock(Clock.class);
    Instant now=Instant.now();
    ViewerService service=new ViewerService(shares,sets,ai,.75,clock);
    String secret="A".repeat(43);

    @BeforeEach void setup(){
        when(clock.instant()).thenReturn(now);
        when(shares.findByDigest(anyString())).thenReturn(Optional.of(new Share("s","a","d",false,now.plusSeconds(86400))));
        when(ai.motion(any(),anyString(),anyDouble())).thenReturn(new float[512]);
    }

    String start(){ return service.start(secret,"research-v1","ip").challengeId(); }
    MultipartFile[] frames(){
        return new MultipartFile[]{new MockMultipartFile("frames",new byte[]{1}),
            new MockMultipartFile("frames",new byte[]{2}),new MockMultipartFile("frames",new byte[]{3})};
    }

    @Test void consentAndExpiration(){
        assertThatThrownBy(()->service.start(secret,"","ip")).isInstanceOf(ResponseStatusException.class);
        String challenge=start();
        when(clock.instant()).thenReturn(now.plusSeconds(60));
        assertThatThrownBy(()->service.verify(challenge,frames())).isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(ai);
    }

    @Test void replayAndLogout(){
        String challenge=start();
        var result=service.verify(challenge,frames());
        assertThatThrownBy(()->service.verify(challenge,frames())).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(()->service.verify(start(),frames())).isInstanceOf(ResponseStatusException.class);
        verify(ai,times(1)).motion(any(),anyString(),anyDouble());
        service.end(result.token());
        assertThatThrownBy(()->service.require(result.token())).isInstanceOf(ResponseStatusException.class);
    }

    @Test void scopedGrantsExpire(){
        var a=new FaceSet("yes","a","v",null,now);
        var b=new FaceSet("no","a","v",null,now);
        when(sets.findTop101ByAlbumId("a")).thenReturn(List.of(a,b));
        when(ai.scores(eq("a"),eq(a),any())).thenReturn(new double[]{0.1,0.8,0.2});
        when(ai.scores(eq("a"),eq(b),any())).thenReturn(new double[]{0.4});
        var result=service.verify(start(),frames());
        assertThat(service.require(result.token()).ids()).containsExactly("yes");
        when(clock.instant()).thenReturn(now.plusSeconds(601));
        assertThatThrownBy(()->service.require(result.token())).isInstanceOf(ResponseStatusException.class);
    }

    @Test void ownerOutsidePhotoGetsEmptyGallery() {
        var group=new FaceSet("group","a","v",null,now);
        when(sets.findTop101ByAlbumId("a")).thenReturn(List.of(group));
        when(ai.scores(eq("a"),eq(group),any())).thenReturn(new double[]{.1,.3,.2});
        String scan=service.ownerScan("a");
        assertThatThrownBy(()->service.require(scan)).hasMessageContaining("403");
        var result=service.verify(service.start(scan,"research-v1","ip").challengeId(),frames());
        assertThat(service.require(result.token()).ids()).isEmpty();
        verifyNoInteractions(shares);
    }

    @Test void revocation(){
        String first=start(), second=start();
        var result=service.verify(first,frames());
        when(shares.findByDigest(anyString())).thenReturn(Optional.empty());
        assertThatThrownBy(()->service.verify(second,frames())).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(()->service.require(result.token())).isInstanceOf(ResponseStatusException.class);
    }

    @Test void expiredInvitationFailsBeforeTtlCleanup(){
        when(shares.findByDigest(anyString())).thenReturn(Optional.of(new Share("s","a","d",false,now)));
        assertThatThrownBy(this::start).hasMessageContaining("403");
    }

    @Test void disabledByDefault(){
        var disabled=new ViewerService(shares,sets,ai,0);
        assertThatThrownBy(()->disabled.start(secret,"research-v1","ip")).hasMessageContaining("503");
    }
}
