# Run owner authentication on Windows

Use PowerShell from the repository root. Install Docker Desktop with Linux containers, JDK 21 and Maven 3.9.9. Start Docker Desktop. Check that port 27017 is free. This development MongoDB listens on loopback without authentication. Use only fictional accounts.

```powershell
docker compose up -d mongo
java -version
mvn -version
mvn -f backend/pom.xml verify
$key = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($key)
$rng.Dispose()
$env:JWT_SECRET_BASE64 = [Convert]::ToBase64String($key)
# Retain a separate photo key encrypted by Windows for this user and PC.
$keyFile = Join-Path $env:LOCALAPPDATA 'FaceAccess-photo-key.xml'
if (-not (Test-Path $keyFile)) {
    $photo = New-Object byte[] 32
    $random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $random.GetBytes($photo)
    $random.Dispose()
    $secure = ConvertTo-SecureString ([Convert]::ToBase64String($photo)) -AsPlainText -Force
    $secure | Export-Clixml -Path $keyFile
}
$protectedKey = Import-Clixml -Path $keyFile
$env:PHOTO_KEY_BASE64 = [System.Net.NetworkCredential]::new('', $protectedKey).Password
java -jar backend/target/backend-0.1.0-SNAPSHOT.jar
```

The integration tests use a dedicated faceaccess_test database on localhost. The app uses faceaccess by default. Set MONGODB_URI on the server only to override it. Losing or replacing the photo key makes stored images unreadable. Never reuse a signing key for photos. Generating a fresh signing key invalidates old sessions. Never copy the key to Expo, Git or chat.

In a second PowerShell window, start your Android emulator and make sure adb is on PATH. The reverse tunnel connects emulator loopback to Spring on your PC. Use the Android SDK and its supported JDK for Expo.

```powershell
adb reverse tcp:8080 tcp:8080
Set-Location .\mobile
npm ci
$env:EXPO_PUBLIC_API_URL = "http://127.0.0.1:8080/v1"
npx expo run:android
```

Try creating a fictional account, closing and reopening the app, signing out, then signing back in. Native development builds and the USB research APK accept this loopback HTTP address. Deployed endpoints require HTTPS. Web remains a guest preview. Stop Spring with Ctrl+C and run docker compose stop mongo at the repository root.

## API checks in Postman

Use http://127.0.0.1:8080/v1/auth as the base URL. POST /register with raw JSON `{"email":"demo@example.com","password":"fictional sample only"}`. Expect 201 and an accessToken. POST /login with the same body returns 200. Use that second token as Bearer authorization for GET /me, then POST /logout with no body. Expect 200, then 204. Repeating GET /me with that token should return 401. Registration and login issue separate sessions.

## Security model

Argon2id hashes passwords. A unique Mongo index prevents simultaneous duplicate registrations. JWTs are signed, readable and valid for 15 minutes. They contain an opaque owner ID. Spring checks signature, issuer, audience, expiry and MongoDB revocation on each protected request. A TTL index eventually removes old revocations. Logout affects the current token only. If network logout fails, local sign-out alone cannot revoke a copied token.

The prototype limits validly formatted login and registration requests together to 15 per source IP per minute per process. Duplicate signup returns 409, which reveals membership. Before deployment address account enumeration, distributed throttling, verified email, recovery, key rotation, TLS, database authentication and operational monitoring. Optional owner indexing is documented in recognition.md. Viewer verification is disabled by default.
