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
