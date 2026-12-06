# Security policy

MEMOIR has a public portfolio and a private same-origin Node/SQLite administrator service. Published snapshots and referenced images are public; drafts, sessions, credentials, and unused uploads remain private. There is no public account registration.

## Reporting a concern

Use GitHub's private vulnerability reporting if the repository owner has enabled it. Otherwise arrange a private contact with the owner. Do not put live tokens, passwords, personal records, or exploit dumps in public issues. The project does not promise a response-time SLA.

## Development rules

- Keep confidential values outside `src/`, `public/`, browser storage and the build. Vite's automatic custom-environment exposure is disabled with `envPrefix: []`; explicitly review any future public configuration mapping.
- The only app storage key is `btc-theme`, containing `day` or `night`. Do not add credentials to it or introduce authentication tokens in browser storage.
- React renders chapter text as text. Keep unsafe HTML APIs out of the content pipeline. Use `safeUrl` for content images and project links. Relative paths and HTTP/HTTPS project links are supported; images accept relative paths or HTTPS. Executable schemes, embedded credentials, protocol-relative URLs, control characters and backslashes are rejected.
- Keep the local Vite server on loopback. Do not publish the dev server or Vite preview as the production web server. Restart existing dev processes after package upgrades.
- Run `npm run security:scan`, `npm run security:repository`, `npm run test:unit`, `npm run build` and `npm run test:security`. The production security check starts its own loopback preview on port 4317 and needs Chrome/Chromium.
- Run `npm audit` regularly and review Dependabot changes. Use the lockfile and `npm ci --ignore-scripts`; approved platform packages provide the esbuild binary. No new package lifecycle hooks are required by this application.

## Git safeguards

After initializing this project's Git repository, run `npm run security:hooks`. This sets **only the local repository's** `core.hooksPath`; it refuses to configure a parent repository. On Unix it makes the local hook executable. Record the executable bit when adding the hook to Git (`git update-index --chmod=+x .githooks/pre-commit`).

The hook reads staged blobs, so cleaning the working copy does not conceal a token still in the index. Its output contains only file paths, rule names and line numbers. The included scanner uses known token/assignment patterns, not a guarantee of absence. It can miss custom formats, encodings and encrypted archives. Hooks can be bypassed: keep GitHub secret scanning/push protection, CI, and human review enabled. Never paste a live credential to test the scanner.

If a real credential is found, stop publishing, revoke/rotate it through its provider, inspect its usage, and separately review Git history. Removing the current file does not invalidate a credential or remove past commits. History rewriting and revocation require the owner's approval.

## Production hosting contract

Deploy the Node application with its built `dist/`, runtime dependencies, and a private persistent volume behind HTTPS. Static-only hosting cannot provide the administrator service. Never expose storage or server source as static assets. `config/security-headers.js` is the policy source; the build emits `dist/_headers` for hosts that support that file, including Netlify and Cloudflare Pages. Other hosts must translate the same policy into their response-header configuration. GitHub Pages alone does not apply this `_headers` format; use a header-capable hosting/CDN layer when HTTP header controls are required.

The build also injects a CSP meta tag as a portable baseline. Meta CSP cannot enforce `frame-ancestors`; it does not replace the HTTP headers. Required production response controls are CSP, HSTS (`max-age=31536000` on HTTPS), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, Referrer-Policy, Permissions-Policy and Cross-Origin-Opener-Policy. Configure HTTP-to-HTTPS redirection at the host. Do not add HSTS preload or subdomain coverage without reviewing domain ownership.

Inline JavaScript, eval, frames, objects and form submissions are blocked. CSS3DRenderer/GSAP need runtime inline styles. Existing font subsets use data URLs and GLB textures use blob URLs, so these are allowed only in their relevant resource directives. HTTPS content images remain allowed; review new external image hosts for privacy. External fetch/API connections are blocked. Add any future API origin through an explicit review, never a wildcard proxy.

Production source maps are disabled. Provision the single administrator through the local hidden-password CLI. See docs/admin.md for origin settings, persistent storage, backup/recovery, session limits, hashing, uploads, and production cookies. Run `npm run test:server` and `npm run test:admin` alongside the existing checks. A static-site CSP does not replace server controls.
