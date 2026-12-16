package app.faceaccess;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.*;

@Component
class PhotoCipher {
    private final SecureRandom random = new SecureRandom();
    private final byte[] master;

    PhotoCipher(@Value("${PHOTO_KEY_BASE64}") String secret) {
        master = Base64.getDecoder().decode(secret);
        if (master.length != 32) throw new IllegalArgumentException("Expected 32 byte photo key");
    }

    String fingerprint(String album, boolean indexed, byte[] jpeg) {
        try {
            Mac mac=Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(master,"HmacSHA256"));
            byte[] key=mac.doFinal("faceaccess/dedup/v1".getBytes(StandardCharsets.UTF_8));
            mac.init(new SecretKeySpec(key,"HmacSHA256"));
            Arrays.fill(key,(byte)0);
            mac.update((album+"/"+indexed+"/").getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(mac.doFinal(jpeg));
        } catch (GeneralSecurityException e) { throw new IllegalStateException(e); }
    }

    // Each envelope contains a wrapped 32-byte data key followed by the encrypted JPEG.
    // Both fields include a 12-byte nonce and 16-byte authentication tag.
    byte[] seal(byte[] photo, String context) {
        byte[] key = random.generateSeed(32);
        try {
            return ByteBuffer.allocate(photo.length + 88)
                .put(crypt(true, master, key, "key:"+context))
                .put(crypt(true, key, photo, "photo:"+context)).array();
        } finally { Arrays.fill(key, (byte)0); }
    }

    byte[] open(byte[] envelope, String context) {
        if (envelope.length <= 88) throw new IllegalStateException("Invalid envelope");
        byte[] key = crypt(false, master, Arrays.copyOf(envelope, 60), "key:"+context);
        try {
            return crypt(false, key, Arrays.copyOfRange(envelope, 60, envelope.length), "photo:"+context);
        } finally { Arrays.fill(key, (byte)0); }
    }

    private byte[] crypt(boolean encrypt, byte[] key, byte[] input, String context) {
        try {
            byte[] nonce = encrypt ? random.generateSeed(12) : Arrays.copyOf(input, 12);
            Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
            aes.init(encrypt ? Cipher.ENCRYPT_MODE : Cipher.DECRYPT_MODE,
                     new SecretKeySpec(key,"AES"), new GCMParameterSpec(128, nonce));
            aes.updateAAD(context.getBytes(StandardCharsets.UTF_8));
            if (!encrypt) return aes.doFinal(input, 12, input.length-12);
            return ByteBuffer.allocate(input.length+28).put(nonce).put(aes.doFinal(input)).array();
        } catch (GeneralSecurityException failure) {
            throw new IllegalStateException("Photo unavailable", failure);
        }
    }
}
