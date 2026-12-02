# MEMOIR: security hardening and pre-publish audit

Audit date: 2026-12-02, client timezone Asia/Manila. Scope: the existing local workspace, its built frontend and local development/preview servers. **Classification: CONDITIONALLY READY for GitHub publishing.** The remaining conditions are owner review of public content/asset rights, repository initialization and security settings, and verification of the chosen HTTPS host's headers. Nothing was committed, pushed, published, deployed, revoked, or rewritten.

This is an evidence-based local review, not a claim that the application is completely secure. OWASP XSS/CSP and security misconfiguration guidance informed the checks. Remote account permissions, a live deployment, and a nonexistent Git history could not be assessed.

## Architecture and actual attack surface

- React 19 / Vite 6 static client, Three.js scenes and GLB models, GSAP animations, local Fontsource fonts and hash navigation. There is no backend, API proxy, authentication, database, upload endpoint, contact form, analytics or visitor profile.
- Chapter/project content is authored in the repository. React renders text without unsafe HTML APIs. Optional image and project URL fields are the relevant future content boundary.
- The app stores only `btc-theme=day|night` in localStorage. Production-browser checks found no cookies, sessionStorage entries or external runtime requests. Blob/data resources belong to embedded assets.
- Public assets are the favicon and two GLBs. Models have 25 and 2 animation clips, respectively; the city has one embedded image. Neither model references external asset URIs. Their JSON metadata contains generator/version, with no asset copyright declaration. Their hashes and original bytes are unchanged.
- Local dependency/source inspection found no production console logging or raw error/stack display. Camera diagnostic data attributes are non-confidential and retained for regression checks.

## Findings and severity

| ID | Severity | Finding and exposure | Resolution/status |
| --- | --- | --- | --- |
| S01 | High | Vite 6.4.1 had multiple known development-server advisories, including arbitrary file-read and Windows editor/path-handling issues. Exploit conditions vary; this was a dev-tool risk, not evidence of a compromised static deployment. | Updated compatibly to 6.4.6, with the lockfile preserved. Advisory audit changed from one high-severity vulnerable package to zero known vulnerable packages. Restart old dev processes. |
| S02 | Medium | No application-supplied production CSP/header policy existed. An unknown host's defaults cannot be assumed to prevent framing, mixed content, or MIME sniffing. | Added CSP meta fallback, centralized HTTP headers, generated `_headers`, HTTPS/HSTS instructions, and tests. **Actual hosting enforcement remains conditional** until response headers and HTTPS redirection are verified on the deployed domain. |
| S03 | Low | Optional repository-authored content URLs lacked an explicit scheme/credential allowlist. No active untrusted-input exploit was found, and current project collections are empty. | Defense in depth: reject executable schemes, embedded credentials, control characters, backslashes and ambiguous network paths. Images require relative paths or HTTPS; project links support relative paths and HTTP/HTTPS. Explicit `noopener noreferrer` and image `no-referrer` are applied. |
| S04 | Low | Publishing safeguards did not cover all common credential/key/database/log artifacts, and there was no staged-content scanner or security CI. There is no initialized project repository yet. | Expanded ignore rules; added redacted workspace/staged/history checks, a local pre-commit hook installer, least-privilege pinned CI and Dependabot. Hook installation and remote GitHub controls remain manual. |
| S05 | Informational | No local Git metadata or linked deployment/repository settings were available. | Tracked/staged/untracked Git state, ignored-but-tracked files and past commits cannot be assessed in this workspace. A reusable repository audit is provided for later initialization/clones. |
| S06 | Informational | Public narrative identifies academic/internship context; model licensing is not established by metadata. | No user content was removed or rewritten. Owner should confirm publication permission and model/font/asset licenses before making the repository public. |
| S07 | Informational | The existing main JS bundle exceeds Vite's 500 kB warning threshold. | Build succeeds. Performance warning retained; no unrelated code-splitting or visual changes were introduced. |

No critical vulnerability or live credential was identified by the performed checks. This does not exclude unrecognized credential formats or vulnerabilities outside the inspected surface.

## Credentials and environment protection

The redacted scanner inspected project source, configuration, documentation, generated graph output, artifacts, build files, ASCII metadata in binary files, GLB JSON and gzip content. Dependency installation contents are excluded from pattern scanning and assessed through the lockfile/advisory review. Results contain file/rule/line only, never matching values.

No credential patterns remained in the completed workspace/build scan. No credential rotation was indicated by those results. If any real key is discovered later, revoke/rotate it with its provider and inspect usage before publication; current-file removal alone is insufficient. No provider credentials were requested, revoked or changed during this audit.

There are no required app secrets or third-party API calls. Vite automatic custom environment serialization is disabled (`envPrefix: []`), and `.env.example` contains comments only. Private credentials must never be added to a future `VITE_*` mapping, public files, frontend code or browser storage. A future private API integration needs a separately secured backend; no unused proxy or secret store was introduced here.

## Cookies, sessions, backend and data protection

No session cookies, access/refresh tokens, login, logout, privilege changes, password storage, recovery flows, SQL/NoSQL queries, uploads or server-side requests exist. Cookie flags, session rotation, CSRF protection, database least privilege, request rate limiting and server-side authorization are therefore **not applicable to this implementation**, rather than controls claimed to have been implemented.

No tracking or analytics was added. The theme preference is non-confidential functional state, and no consent banner was introduced for nonexistent trackers. Future public photos, documents, names, school information, employer details and contact links need owner review. Images may come from HTTPS origins if added later; review their privacy implications and host list.

## Frontend and deployment hardening

`config/security-headers.js` defines the policy used in production preview and emitted for hosting:

- Scripts are same-origin only; inline script execution and eval are blocked. Objects, frames, base URLs and form submissions are disabled.
- Network fetches are restricted to the same origin and required asset blobs. HTTPS project images are allowed. Fonts may use local/data resources; image textures may use local/data/blob resources.
- Inline styles remain allowed because the existing CSS3DRenderer and GSAP animate DOM styles. This exception does not permit inline JavaScript.
- CSP `frame-ancestors 'none'` plus `X-Frame-Options: DENY`, MIME sniffing protection, a restricted referrer policy, denied unnecessary browser permissions, COOP and HTTPS HSTS are supplied.
- Production source maps stay disabled. No COEP policy was added that could break future cross-origin content images.
- Dev/preview bind loopback, restrict allowed hosts, disable cross-origin CORS and use strict ports. Development blocks env/Git/artifact/graph files and the editor endpoint; filesystem denial and workspace boundaries remain enabled.

The production test verified HTTP headers on local preview, CSP meta, inline-script/external-fetch blocking, private-path non-disclosure, actual 3D rendering, textures/fonts, folder/page navigation, theme switches, responsive bounds and reload. No unexpected runtime/CSP errors occurred after aligning the policy with embedded font and texture requirements.

**Hosting limitation:** `_headers` is interpreted only by supporting hosts, such as Netlify and Cloudflare Pages. It is not a universal server configuration and is not applied by GitHub Pages. Meta CSP cannot enforce frame ancestors or supply HSTS. Deploy only `dist/`, configure equivalent response headers where necessary, enforce HTTPS redirection, and verify the actual domain before treating deployment hardening as complete. Local HTTP tests cannot verify a real TLS certificate, HSTS transport enforcement, DNS/CDN settings or server-side redirect behavior.

## Dependency and supply chain review

The before audit identified one vulnerable direct dev package, Vite; the compatible 6.4.6 patch required no major upgrades or new dependencies. The after audit reports zero critical/high/moderate/low vulnerabilities across its 75 lockfile package entries. All lockfile package entries use the npm HTTPS registry and have integrity metadata. No deprecation flags were present in the lockfile.

The lockfile marks esbuild and optional macOS fsevents as having install hooks. They are expected platform/build tooling, not application hooks; the patch installation used `--ignore-scripts`. CI also uses `npm ci --ignore-scripts`. This is a metadata/lifecycle/advisory review, not an exhaustive source or binary audit of every dependency, and it does not prove packages cannot be compromised in the future.

GitHub Actions are pinned to official immutable release commits, checkout does not persist credentials, and workflow token permissions are read-only. The workflow runs secret scanning, audit, unit/build checks, production security checks and existing browser checks. Dependabot proposes weekly npm/Actions updates; nothing auto-merges or deploys. Remote CI execution has not occurred because no repository was published.

## Tests and evidence

Local evidence is retained in ignored `artifacts/security/`; it is not a production asset:

| Evidence | Result/scope |
| --- | --- |
| `npm-audit-before.json`, `npm-audit-after.json` | One high vulnerable package before; zero known vulnerabilities after compatible patch |
| `secrets-after-build.json` | No matching credential patterns in the completed workspace/build scan; file count recorded in the artifact |
| `repository.json` | No initialized project repository; lockfile integrity/registry and lifecycle inventory |
| `staged-scan-checks.json` | Synthetic token and env path blocked from staged blobs, even with a cleaned working copy; values redacted; no commits made |
| `dev-checks.json` | Private files/editor route, hostile Host and cross-origin CORS blocked on patched localhost Vite |
| `production-checks.json` | Headers/CSP and non-destructive attack probes pass alongside actual WebGL/folder/theme/mobile/reload checks |
| `asset-audit.json` | GLB hashes, embedded resources, animation counts and metadata inventory |
| `validation.json` | Final regression/build command results |

The application has no configured lint command; no unrelated lint stack was installed. Vite compiles JSX, unit checks validate relevant boundaries, and Node script syntax is checked separately. Existing 3D/browser tests run sequentially to avoid overwhelming software WebGL. `TEST_BASE_URL` permits an isolated patched server (port 5175 during this audit) without stopping the user's existing server; default behavior still uses port 5173.

Final application checks passed: `npm run test:all` completed all **12 files** (five unit and seven existing browser suites); `npm run test:security` passed the additional production suite. `npm run build` completed with Vite 6.4.6 and 70 modules, retaining only the existing bundle-size warning. The production CSS hash is unchanged from the pre-hardening build.

## Files created or modified

| Files | Purpose |
| --- | --- |
| `package.json`, `package-lock.json` | Vite patch and security commands |
| `vite.config.js`, `config/security-headers.js` | Dev boundaries, disabled custom env exposure/source maps, production CSP and generated host headers |
| `src/utils/safe-url.js`, `src/pages/ChapterPage.jsx` | URL boundary validation and external-link/image privacy hardening |
| `.gitignore`, `.env.example` | Safe publishing exclusions and updated public-config guidance |
| `scripts/security/scan-secrets.mjs`, `repository-audit.mjs`, `install-hooks.mjs`, `.githooks/pre-commit` | Redacted scans, repository/history/lock inspection and local staged hook |
| `.github/workflows/security.yml`, `.github/dependabot.yml` | Read-only pinned CI and proposed security updates |
| `tests/unit/security.test.mjs`, `tests/run.mjs`, `tests/e2e/security.test.mjs` | Security regression tests and production enforcement checks |
| Existing seven `tests/e2e/*.test.mjs` suites | Optional test-server URL; gallery fixture uses a safe local image rather than a data URL |
| `README.md`, `SECURITY.md`, `docs/security-audit.md` | Workflow, hosting contract, report and remaining actions |
| `graphify-out/` | Refreshed architecture evidence after source/document changes |

Branding, routes, storage keys, copy, model geometry, styles, timing and camera/crane algorithms were retained. No obsolete/legacy files were deleted.

## Remaining limitations and owner checklist

- [ ] Review the public academic/internship narrative and all intended personal content. Confirm rights/licenses for models, fonts, photos and documents.
- [ ] Initialize/link the intended Git repository when ready. Run `npm run security:repository` to inspect tracked, staged, ignored-but-tracked and historical content there. This audit did not initialize the main repository or inspect a remote account.
- [ ] Install the local hook with `npm run security:hooks`; record its executable bit on Unix. Review the staged file list before publishing, including `.env.example` and any future generated graph/data files.
- [ ] Enable GitHub secret scanning, push protection and private vulnerability reporting where available. Enable dependency alerts/security updates; review the provided workflow/Dependabot PRs.
- [ ] Require reviewed pull requests and the security/build check on the default branch. Restrict direct pushes/force pushes and workflow-edit permissions; use least privilege, MFA and narrowly scoped credentials. Actual settings could not be inspected without a linked repository.
- [ ] Restart any dev server that was running before the Vite patch. Port 5175 is the isolated patched preview used for local testing; an old process on another port can retain old code until restarted.
- [ ] Choose a static HTTPS host and deploy only `dist/` after approval. Verify redirect-to-HTTPS, TLS, CSP, frame-ancestors/X-Frame-Options, HSTS, MIME/referrer/permission headers and private-file non-disclosure on the final domain. Never expose a Vite dev server publicly.
- [ ] Re-run scans/audit/tests after future content, dependency, env or hosting changes. Custom regex scans and advisory databases have coverage limits; use GitHub protection and human review as additional layers.

These manual repository, content/rights and live-host controls are why the classification is **CONDITIONALLY READY**, despite the local hardening and passing completed security checks.

## Primary references

- [Vite arbitrary file-read advisory and affected versions](https://github.com/vitejs/vite/security/advisories/GHSA-p9ff-h696-f583)
- [Vite development-server host/filesystem options](https://vite.dev/config/server-options)
- [OWASP XSS Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)
- [OWASP Content Security Policy Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html)
- [MDN CSP reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy)
- [npm audit documentation](https://docs.npmjs.com/cli/audit/)
- [GitHub repository security settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-security-and-analysis-settings-for-your-repository)
