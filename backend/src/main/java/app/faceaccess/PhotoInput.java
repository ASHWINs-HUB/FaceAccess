package app.faceaccess;

import java.awt.image.BufferedImage;
import java.awt.geom.AffineTransform;
import com.drew.imaging.*;
import com.drew.metadata.exif.ExifIFD0Directory;
import java.io.*;
import javax.imageio.ImageIO;
import javax.imageio.stream.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

class PhotoInput {
    private static int orientation(MultipartFile file) throws IOException {
        try (var stream=file.getInputStream()) {
            var exif=ImageMetadataReader.readMetadata(stream).getFirstDirectoryOfType(ExifIFD0Directory.class);
            Integer value=exif==null ? null : exif.getInteger(ExifIFD0Directory.TAG_ORIENTATION);
            return value==null ? 1 : value;
        } catch (ImageProcessingException invalid) { throw new IOException(invalid); }
    }

    private static AffineTransform transform(int orientation,int w,int h) {
        return switch (orientation) {
            case 2 -> new AffineTransform(-1,0,0,1,w,0);
            case 3 -> new AffineTransform(-1,0,0,-1,w,h);
            case 4 -> new AffineTransform(1,0,0,-1,0,h);
            case 5 -> new AffineTransform(0,1,1,0,0,0);
            case 6 -> new AffineTransform(0,1,-1,0,h,0);
            case 7 -> new AffineTransform(0,-1,-1,0,h,w);
            case 8 -> new AffineTransform(0,-1,1,0,0,w);
            default -> new AffineTransform();
        };
    }

    static byte[] normalize(MultipartFile file) {
        if (file.getSize() > 10485760) throw new ResponseStatusException(PAYLOAD_TOO_LARGE);
        try (var source = file.getInputStream(); var input = new MemoryCacheImageInputStream(source)) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new IOException();
            var reader = readers.next();
            try {
                String type = reader.getFormatName();
                if (!"JPEG".equalsIgnoreCase(type) && !"PNG".equalsIgnoreCase(type)) throw new IOException();
                reader.setInput(input, true, true);
                int w = reader.getWidth(0), h = reader.getHeight(0);
                if ((long)w*h > 20000000 || Math.max(w,h)>12000)
                    throw new ResponseStatusException(PAYLOAD_TOO_LARGE);
                int rotation=orientation(file);
                boolean swap=rotation>=5 && rotation<=8;
                BufferedImage rgb = new BufferedImage(swap?h:w,swap?w:h,BufferedImage.TYPE_INT_RGB);
                var graphics = rgb.createGraphics();
                try { graphics.transform(transform(rotation,w,h)); graphics.drawImage(reader.read(0),0,0,java.awt.Color.WHITE,null); }
                finally { graphics.dispose(); }
                var bytes = new ByteArrayOutputStream();
                try (var out = new MemoryCacheImageOutputStream(bytes)) {
                    if (!ImageIO.write(rgb,"jpeg",out)) throw new IOException();
                }
                return bytes.toByteArray();
            } finally { reader.dispose(); }
        } catch (IOException | IllegalArgumentException e) {
            throw new ResponseStatusException(UNSUPPORTED_MEDIA_TYPE);
        }
    }
}
