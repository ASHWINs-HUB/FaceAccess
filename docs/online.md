# Online Android preview

The release marked research connects to localhost. An online build needs a live HTTPS API address at compile time. This setup is for one tester with fictional accounts and synthetic photos. Choose **Store only**. The hosted configuration omits the internal model service and disables face challenges. Invitations cannot unlock a gallery in this mode.

## Hosting

1. Create a free MongoDB Atlas cluster. Give a dedicated database user readWrite on faceaccess only. Keep its generated password private. Use the Atlas driver URI with /faceaccess before the query string, URL-encoding special characters in the credentials.
2. Open [Render Blueprint setup](https://dashboard.render.com/blueprint/new?repo=https://github.com/ASHWINs-HUB/FaceAccess) and connect this repository. Check that the web service is on the free plan. Enter the URI as HOSTED_MONGO_URI in Render only. Set HOSTED_OWNER_EMAIL to a unique, unpredictable fictional address you control for this test. Register it immediately. Knowing the address allows someone to try to register first because the prototype does not verify email.
3. In Atlas, allow only the outbound IP ranges listed for your Render service. Retry deployment after updating network access. Preserve the generated HOSTED_PHOTO_SEED across deployments or older images will become unreadable. Keep the separate signing seed private too. Never share the dashboard's environment values or commit a database URI.
4. Check that the public HTTPS service returns 401 on GET /v1/auth/me without a token. A sleeping free instance may need time to wake up. The public service URL contains no credentials.

## Android build

Run [Android online preview](https://github.com/ASHWINs-HUB/FaceAccess/actions/workflows/online.yml) on main with the public URL including /v1, for example https://your-service.onrender.com/v1. The workflow checks the URL and anonymous response before building. Download the FaceAccess-online artifact, unzip it and install the APK on Android. Its app ID is separate from the local preview. It uses a development signing key.

Register using the same fictional address and a new test password. Create a private album, upload a synthetic image with Store only, restart the app, verify the photo opens and delete it. This test requires neither USB nor a local server. Do not use real photos or existing passwords.
