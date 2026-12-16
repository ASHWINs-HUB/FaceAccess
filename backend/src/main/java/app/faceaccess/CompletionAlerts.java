package app.faceaccess;

import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import com.fasterxml.jackson.databind.ObjectMapper;

@Component
class CompletionAlerts {
    private final String access;
    private final ObjectMapper json;
    private final HttpClient http=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();

    CompletionAlerts(@Value("${EXPO_ACCESS_TOKEN:}") String access,ObjectMapper json) {
        this.access=access;
        this.json=json;
    }

    // Only a configured project with push security enabled should provide this token.
    void completed(String target) {
        if(access.isBlank() || target==null ||
            !target.matches("(Expo|Exponent)PushToken\\[[a-zA-Z0-9_-]{12,128}\\]")) return;
        try {
            var message=Map.of("to",target,"title","FaceAccess","channelId","processing",
                "body","Processing finished. Open the app to review your upload.");
            var request=HttpRequest.newBuilder(URI.create("https://exp.host/--/api/v2/push/send"))
                .timeout(Duration.ofSeconds(5)).header("Authorization","Bearer "+access)
                .header("Content-Type","application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(message))).build();
            http.sendAsync(request,HttpResponse.BodyHandlers.discarding());
        } catch (Exception ignored) {
            // Notifications are best effort. Never log target tokens or retry the upload.
        }
    }
}
