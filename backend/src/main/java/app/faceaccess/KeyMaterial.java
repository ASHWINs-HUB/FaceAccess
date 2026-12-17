package app.faceaccess;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;

final class KeyMaterial {
    private KeyMaterial() {}

    // Render generates random strings. Local installations already have Base64 keys.
    static byte[] decode(String value) {
        if (!value.startsWith("seed:")) return Base64.getDecoder().decode(value);
        String seed = value.substring(5);
        if (seed.isBlank() || seed.length() < 32)
            throw new IllegalArgumentException("Expected a generated secret of at least 32 characters");
        try {
            return MessageDigest.getInstance("SHA-256").digest(seed.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
