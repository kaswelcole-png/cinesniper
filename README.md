# cinesniper

## Local setup

Requires Node.js 24 and npm.

```bash
npm ci
npm run dev
```

Create a production build with `npm run build`.

## GitHub Pages

The `github-pages-deployment` branch is published by the workflow in
`.github/workflows/deploy-pages.yml`. It builds the client-only shell with the
`/cinesniper/` repository base path and uses the generated shell as the Pages
fallback for client-side routes.

GitHub Pages hosts static files only. Base44 authentication, server functions,
and data access still require a configured Base44 backend; the exported project
does not include its app ID or backend URL. The ZIP also contains metadata for
provider and live-channel images without their underlying image files, so those
assets are not available on Pages unless their original asset service is
configured.

## Android TV APK

The Capacitor Android wrapper uses the existing `dist/client` application bundle.
Build and sync it before running Gradle:

```bash
npm run build:android
npm run sync:android
cd android
./gradlew assembleDebug bundleDebug
```

The debug APK and AAB are written under `android/app/build/outputs/`. A release
build requires the app owner's signing key. Base44 authentication and data
requests also require the original app ID and backend URL, which were not
included in the extracted project.
