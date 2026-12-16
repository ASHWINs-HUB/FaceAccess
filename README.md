# FaceAccess

**Your Face. Your Photos. Your Privacy.**

An Android-first experiment in private event photo delivery. The planned system lets a guest find photos through a live check without creating an account. The native build supports owner authentication and [private encrypted albums](docs/albums.md). Guest verification remains a preview. Use fictional details only.

## Try the mobile foundation on Windows

Install Git, Node.js 24 LTS and Android Studio with an emulator. Start the emulator. From the cloned FaceAccess directory in PowerShell run

```powershell
Set-Location .\mobile
npm ci
npm run check
npm test
npx expo export --platform android
```

For a native debug build install JDK 17 for Android Gradle, configure ANDROID_HOME and run `npx expo run:android`. The backend uses Java 21 separately. The export command bundles JavaScript and assets only. For a quick preview use `npx expo start --web`.

Choose **Open an invitation → Use sample code → Review privacy notice → Decline and exit**. For registration and sign-in, follow the [Windows authentication guide](docs/auth.md). The sample flow never activates the camera.

## Project map
- [Research viewer verification and limitations](docs/verification.md)

- [Optional face indexing and research model terms](docs/recognition.md)

- [MVP and evaluation plan](docs/product.md)
- [Trust boundaries and REST contracts](docs/architecture.md)
- [MongoDB collections and indexes](docs/schema.md)
- [Screen flow and design tokens](docs/mobile.md)
- [Progress and release checks](docs/progress.md)

Start reading at mobile/app/index.tsx. Expo Router maps each file in app to a screen. Shared controls live in mobile/components/ui.tsx. The server must decide which photos a viewer may read because anyone can modify their own client.

The mobile lockfile captures Expo SDK 54 and React Native 0.81.5. The npm configuration relaxes peer resolution, so repeat the Expo version check and native build when upgrading. Review dependency licenses and advisories before distribution. No model weights are included. ArcFace describes a method. A particular implementation and its trained weights can have different licensing terms. Record source, checksum, training permissions and allowed uses before model selection.
