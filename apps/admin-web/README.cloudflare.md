# Cloudflare Pages demo

Follow the [Direct Upload procedure in OPERATIONS.md](../../OPERATIONS.md#cloudflare-pages-direct-upload-demo-dan-52) for the authorized `rt-billing-demo` project, credential checks and local/public acceptance.

Build from the monorepo root using the root lockfile:

```sh
export NEXT_PUBLIC_DEMO_MODE=true
npm ci --include=dev && npm -w @rt-billing/admin-web run build
npx --yes wrangler@4.173.1 pages deploy apps/admin-web/out --project-name rt-billing-demo --branch main
```

Deploy only after the PR is merged, local acceptance passes and Wrangler access is verified. This demo uses synthetic browser-local data and needs no API server. `NEXT_PUBLIC_*` values are embedded during the build.

Next.js exports each route to its own directory. Pages serves these files directly and uses the generated top-level `404.html` for unknown paths. Do not add a catch-all `_redirects` rewrite: it is unnecessary for this export and can interfere with routing. Caching and security headers remain in `public/_headers`.
