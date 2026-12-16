package app.faceaccess;

import java.io.*;
import java.awt.image.BufferedImage;
import java.util.*;
import javax.imageio.ImageIO;
import javax.imageio.stream.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/v1/viewer/photos")
class GalleryController {
    record Gallery(List<String> ids,boolean allowDownload) {}
    private final ViewerService viewers;
    private final FaceSets faces;
    private final AlbumService albums;

    GalleryController(ViewerService viewers,FaceSets faces,AlbumService albums) {
        this.viewers=viewers;
        this.faces=faces;
        this.albums=albums;
    }

    @GetMapping
    Gallery list(@RequestHeader("X-Viewer-Token") String token) {
        var grant=viewers.require(token);
        var policy=viewers.policy(grant);
        var ids=faces.findByAlbumIdAndPhotoIdIn(grant.album(),grant.ids())
            .stream().map(PhotoKey::photoId).sorted().toList();
        return new Gallery(ids,policy.allowDownload());
    }

    enum Mode { thumbnail, view, download }

    @GetMapping("/{id}/{mode}")
    ResponseEntity<byte[]> image(@RequestHeader("X-Viewer-Token") String token,
                                 @PathVariable String id,@PathVariable Mode mode) {
        var grant=viewers.require(token);
        if(!grant.ids().contains(id) || !faces.existsByPhotoIdAndAlbumId(id,grant.album()))
            throw new ResponseStatusException(NOT_FOUND);
        if(mode==Mode.download && !viewers.policy(grant).allowDownload())
            throw new ResponseStatusException(FORBIDDEN);
        byte[] bytes=albums.decrypt(grant.album(),id);
        var response=ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.IMAGE_JPEG);
        if(mode==Mode.download)
            response.header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=FaceAccess-"+id+".jpg");
        else bytes=preview(bytes,mode==Mode.thumbnail?360:1440);
        viewers.require(token);
        return response.body(bytes);
    }

    // Subsample while decoding to keep thumbnail memory bounded.
    private byte[] preview(byte[] bytes,int limit) {
        try(var input=new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
            var reader=ImageIO.getImageReadersByFormatName("jpeg").next();
            try {
                reader.setInput(input);
                int longest=Math.max(reader.getWidth(0),reader.getHeight(0));
                int factor=Math.max(1,(longest+limit-1)/limit);
                var params=reader.getDefaultReadParam();
                params.setSourceSubsampling(factor,factor,0,0);
                BufferedImage image=reader.read(0,params);
                var buffer=new ByteArrayOutputStream();
                try(var out=new MemoryCacheImageOutputStream(buffer)){
                    ImageIO.write(image,"jpeg",out);
                }
                return buffer.toByteArray();
            } finally {reader.dispose();}
        } catch(IOException e) {throw new ResponseStatusException(SERVICE_UNAVAILABLE);}
    }
}
