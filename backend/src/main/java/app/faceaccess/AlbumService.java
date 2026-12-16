package app.faceaccess;

import java.io.*;
import java.security.*;
import java.util.*;
import org.springframework.data.mongodb.gridfs.GridFsTemplate;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.query.Query;
import static org.springframework.data.mongodb.core.query.Criteria.where;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;
import org.bson.Document;

@Service
class AlbumService {
    private final Albums albums;
    private final GridFsTemplate files;
    private final PhotoCipher cipher;
    private final Shares shares;
    private final FaceIndex index;
    private final FaceSets faces;

    AlbumService(Albums albums, GridFsTemplate files, PhotoCipher cipher, Shares shares, MongoTemplate mongo,
                 FaceIndex index, FaceSets faces) {
        this.index=index;
        this.faces=faces;
        this.albums=albums;
        this.files=files;
        this.cipher=cipher;
        this.shares=shares;
        mongo.indexOps("fs.files").createIndex(new Index().on("metadata.fingerprint",Sort.Direction.ASC));
        mongo.indexOps("fs.files").createIndex(new Index().on("metadata.albumId",Sort.Direction.ASC)
            .on("filename",Sort.Direction.ASC).unique());
    }

    Album owned(String user,String id) {
        return albums.findByIdAndOwnerId(id,user).orElseThrow(()->new ResponseStatusException(NOT_FOUND));
    }

    // Serialize writes on this single instance so deletion cannot race a late upload.
    synchronized Album rename(String user,String id,String title) {
        var old=owned(user,id);
        return albums.save(new Album(old.id(),user,title,old.createdAt()));
    }

    synchronized void remove(String user,String id) {
        owned(user,id);
        shares.deleteByAlbumId(id);
        faces.deleteByAlbumId(id);
        files.delete(inAlbum(id));
        albums.deleteById(id);
    }

    private Query inAlbum(String album) {
        return Query.query(where("metadata.albumId").is(album));
    }

    private Query item(String album,String photo) {
        return inAlbum(album).addCriteria(where("filename").is(photo));
    }

    Map<String,String> store(String user,String album,byte[] image,boolean consent) {
        owned(user,album);
        String fingerprint=cipher.fingerprint(album,consent,image);
        var existing=duplicate(album,fingerprint);
        if(existing!=null) return existing;
        var result=consent ? index.extract(image) : null;
        return persist(user,album,image,result,fingerprint);
    }

    private synchronized Map<String,String> duplicate(String album,String fingerprint) {
        var match=files.findOne(inAlbum(album).addCriteria(where("metadata.fingerprint").is(fingerprint)));
        return match==null ? null : Map.of("id",match.getFilename(),"status","DUPLICATE");
    }

    private synchronized Map<String,String> persist(String user,String album,byte[] image,
                                                    FaceIndex.Extraction result,String fingerprint) {
        owned(user,album);
        var existing=duplicate(album,fingerprint);
        if(existing!=null) return existing;
        String photo=UUID.randomUUID().toString();
        byte[] data=cipher.seal(image,album+"/"+photo);
        files.store(new ByteArrayInputStream(data),photo,new Document("albumId",album).append("fingerprint",fingerprint));
        try {
            if(result!=null) index.save(album,photo,result);
            String status=result==null ? "STORED" : result.vectors().length==0 ? "NO_FACES" : "INDEXED";
            return Map.of("id",photo,"status",status);
        } catch(RuntimeException failure) {
            files.delete(item(album,photo));
            throw failure;
        }
    }

    List<String> photos(String user,String album) {
        owned(user,album);
        List<String> ids=new ArrayList<>();
        for(var file:files.find(inAlbum(album))) ids.add(file.getFilename());
        return ids;
    }

    byte[] read(String user,String album,String photo) {
        owned(user,album);
        return decrypt(album,photo);
    }

    byte[] decrypt(String album,String photo) {
        var file=files.findOne(item(album,photo));
        if(file==null) throw new ResponseStatusException(NOT_FOUND);
        try(var stream=files.getResource(file).getInputStream()) {
            return cipher.open(stream.readAllBytes(),album+"/"+photo);
        } catch(IOException | IllegalStateException failure) {
            throw new ResponseStatusException(SERVICE_UNAVAILABLE);
        }
    }

    synchronized void deletePhoto(String user,String album,String photo) {
        owned(user,album);
        faces.deleteByPhotoIdAndAlbumId(photo,album);
        files.delete(item(album,photo));
    }

    synchronized String issue(String user,String album,boolean download) {
        owned(user,album);
        byte[] token=new SecureRandom().generateSeed(32);
        try {
            String digest=HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token));
            String id=shares.findByAlbumId(album).map(Share::id).orElse(null);
            shares.save(new Share(id,album,digest,download,java.time.Instant.now().plusSeconds(86400)));
            return "faceaccess://invite#"+Base64.getUrlEncoder().withoutPadding().encodeToString(token);
        } catch(NoSuchAlgorithmException impossible) { throw new IllegalStateException(impossible); }
    }

    synchronized void revoke(String user,String album) {
        owned(user,album);
        shares.deleteByAlbumId(album);
    }
}
