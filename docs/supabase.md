# Supabase and Vercel setup

The hosted schema and function-permission migrations are applied to `vwmbdsbkeepchgcqlyud`; signup is disabled and confirmed Auth UUID `a94bd7a9-d84e-47ac-b868-d06fda705e1b` is authorized. Hosted API, real administrator login/logout, private Storage and migration integrity checks passed on 2026-12-05. The local application now uses Supabase through ignored `.env.local`, activated only after complete hosted verification. Its previous SQLite data, uploads, and backups remain intact. Never deploy the local filesystem backend on Vercel: Vercel functions are not persistent disks.

### Completed verification

- Real login through the backend's dedicated server-only rate-limit client, expected administrator UUID authorization, private session cookies, origin rejection, unauthenticated API denial, and revoked-session rejection passed.
- Anonymous draft-column/private-table access, anonymous writes and private RPC execution were denied. The administrator's JWT also cannot call the server-only budget RPC directly.
- Temporary unpublished project creation/update/deletion and real private image upload/signing/download/deletion passed. All test fixtures were cleaned up.
- The current local source contained **0 saved entries and 4 uploaded images**. Those four images were imported with the administrator JWT and RLS and verified by metadata and SHA-256; all four remain private to visitors. Older backup content was not restored or republished.
- All **19 original local data files** matched their pre-verification hashes before activation. The importer created an additional private backup and verification receipt without changing the originals. On activation, Vite's normal SQLite shutdown checkpoint changed `memoir.sqlite` and removed its temporary WAL/SHM files. A raw copy of those journals was not retained before shutdown, so physical preservation of all 19 files cannot be claimed after activation. Every logical row in all five database tables was compared with the pre-activation snapshot and matched; all 16 original upload/backup files remain byte-identical. A separate private post-activation preservation snapshot and `artifacts/source-preservation.json` retain this evidence.
- The activated website's real browser login, four-image administrator library, mobile admin layout, logout, and all seven public chapter/About/Contact destinations at desktop and mobile sizes passed with zero runtime errors. No credential screenshots, traces, or videos were recorded.
- Production build passed. Actual server key, HMAC secret and test password were checked against every generated output file and were absent. There was no schema replay, migration-history change, commit, push, or deployment.

Evidence is in ignored `artifacts/hosted-verification.json`, `hosted-activation.json`, `hosted-browser-verification.json`, `source-preservation.json`, and `hosted-production-build.log`. A separate valid non-admin Auth account has not been supplied; that rejection path is verified by local PostgreSQL tests, not by a second live account. Because the source has no saved projects, real owner project gallery/reflection content remains empty; no personal content was invented to populate it. The configured Supabase backend can now be used to add drafts privately through `http://127.0.0.1:5173/admin/login`.

The workspace secret scan reports the intentionally populated, Git-ignored `.env.local`, `.env.supabase-setup.local` and `.env.supabase-check.local`. These findings were not suppressed. Repository/history/staged auditing found no credentials or ignored-but-tracked files; private values were absent from production output. Never add these environment files to Git.

## Private verification setup (current project)

The ignored `.env.supabase-setup.local` is staged configuration and is not loaded by the normal Vite development mode. In Supabase Project Settings → API Keys, copy a secret key into its blank `SUPABASE_RATE_LIMIT_KEY` value. Keep the existing public URL, publishable key and random `SUPABASE_RATE_LIMIT_SECRET`; the latter is a separate HMAC secret, not a Supabase API key. Never paste the secret key into chat, source code or a `VITE_` variable. Supabase [secret keys are server-only](https://supabase.com/docs/guides/getting-started/api-keys).

In ignored `.env.supabase-check.local`, fill `SUPABASE_TEST_EMAIL` and `SUPABASE_TEST_PASSWORD` using the confirmed administrator account. Keep its expected administrator UUID. Quote dotenv values containing spaces or `#`. Do not share screenshots or file contents containing these values. Both files are Git-ignored; neither alone changes the running app's backend.

```powershell
npm run test:supabase:public
npm run test:supabase:hosted
npm run test:supabase:browser
```

The public command verifies disabled signup, seven ordered chapters, published-only rows, denied draft/private-table access, and denied anonymous private RPC execution. The hosted command requires the private credentials, starts an isolated loopback API using the actual backend, and checks real login/logout, HttpOnly cookies, CSRF origin rejection, expected UUID authorization, direct budget RPC denial to the administrator, draft writes, anonymous write rejection, and temporary private Storage uploads/signing/download/deletion. Temporary fixtures are never published and are removed in cleanup; cleanup failure prevents success. A separate valid non-admin test account has not been supplied, so rejection of a valid unauthorized Auth account is covered by local PostgreSQL tests, not certified by this live command.

The hosted command also compares every local entry's snapshots, chapter relationships, order, revision and update timestamp, and all image metadata and SHA-256 digests with hosted data. An empty or mismatched hosted portfolio fails integrity verification. It does not import automatically. Once authentication and Storage checks work, explicitly add `--import` to perform the existing verified importer using the administrator JWT and RLS (not the rate-limit secret key):

```powershell
npm run test:supabase:hosted -- --import
```

The importer creates an additional private backup but does not alter the preexisting local files. `artifacts/hosted-verification-local-data-before.json` holds their pre-activation preservation baseline; the migration verifier checks these hashes before and after its work. Keep this baseline, and do not regenerate it to hide a mismatch. After activation's SQLite checkpoint, the strict pre-activation verifier will correctly stop at the historical byte mismatch; it must not be weakened to call those original bytes unchanged. Use the cloud-only `test:supabase:live` command with the two private environment files explicitly loaded and `test:supabase:browser` for subsequent connected checks; see the recorded logical preservation comparison above. Reports exclude credentials and are written to ignored `artifacts/hosted-verification.json` only after success. No verification command activates the backend or applies schema SQL. Activation requires a complete successful report and verified migration, followed by public rendering comparison. Retain the existing database/uploads/backups even after activation until the owner approves retirement. After verification, remove the test password file privately when it is no longer needed; never include its password in `.env.local`.

## Current migration history

The local filenames now match the hosted versions reported by the owner on 2026-12-05:

| Hosted version | Name | Local file |
| --- | --- | --- |
| `20261205133323` | archive | `supabase/migrations/20261205133323_archive.sql` |
| `20261205133335` | function_permissions | `supabase/migrations/20261205133335_function_permissions.sql` |

Only filenames and references were reconciled. Both SQL files are byte-identical to their reviewed versions. `supabase/migration-history.json` records the previous filenames, SHA-256 digests, project reference, and evidence provenance; it is a local audit record, not Supabase CLI state. The permission migration's comment still mentions the original archive filename as historical context. There are no duplicate migration files with the old versions.

**Do not rerun either migration on this hosted project.** No `db push`, reset, migration repair, hosted ledger write, or SQL application was performed during reconciliation. Hosted history was supplied by the owner and has not been independently queried here. A future read-only migration list against the linked project can confirm it; if an unexpected discrepancy appears, investigate before applying anything. Supabase compares local files with the target's migration history; see the [CLI migration reference](https://supabase.com/docs/reference/cli/introduction).

Keep the local source of data until the administrator Auth UUID is authorized, private server configuration is complete, hosted authentication/RLS/Storage tests pass, and the verified content import and chapter-by-chapter comparison are complete. Do not activate the staged configuration, import content, remove SQLite/uploads/backups, or retire the legacy backend as part of history reconciliation. Create future schema changes as new migrations rather than modifying these applied files.

## 1. Create your free Supabase project

1. Sign in at [Supabase](https://supabase.com/dashboard). Create an organization and a new project. Choose a region close to your visitors. Use a unique database password and store it in your password manager. Do not paste it into chat or source files.
2. Wait for the project to finish provisioning. In the project settings, copy the **Project URL** and **publishable key**. These two identifiers are public; they are not your database password or secret key.
3. In Authentication settings, **disable “Allow new users to sign up”**. Disable anonymous sign-ins and unused providers. Keep email/password enabled. Set a strong password policy (16+ characters), enable available brute-force protections, and use a short access-token lifetime such as 15 minutes. Configure the Site URL to your final HTTPS Vercel/custom domain, and only allow the redirect URLs you actually use. The app has no registration endpoint.

Dashboard labels can change; see [Auth configuration](https://supabase.com/docs/guides/auth/general-configuration) and [API keys](https://supabase.com/docs/guides/api/api-keys).

## 2. Apply the schema and authorize one administrator

1. The current hosted MEMOIR project already has both migrations applied: skip schema application. For a separate new installation only, apply `supabase/migrations/20261205133323_archive.sql` then `supabase/migrations/20261205133335_function_permissions.sql`. An older installation with only the archive already applied needs only the permission migration. Do not rerun applied SQL or reset existing data.
2. In Authentication → Users, manually create your administrator email/password account. Confirm its email through the dashboard's supported process. Copy its user UUID.
3. Run this SQL with **your actual UUID**, not an email address:

   ```sql
   insert into public.administrators(user_id) values ('YOUR_AUTH_USER_UUID');
   ```

Only one administrator can be authorized. The browser cannot insert/change this row. Authorization uses the Auth UUID and an active server-side Auth session, never editable user metadata. An authenticated but unauthorized account cannot manage content. For account replacement, change the UUID manually in the SQL editor after verifying ownership.

The migration creates `chapters`, `projects` (including memory/About entries), `reflections`, `attachments`, the administrator allowlist, and a bounded shared login budget. All exposed tables have RLS. Anonymous readers receive only published snapshots and cannot select the `draft` column, even on published rows. Project reflections remain in their project's snapshot; yearly reflections have their own table. IDs, chapter relationships and position values retain the legacy representation.

## 3. Back up and migrate the existing content

Close admin editing while importing so the snapshot includes your latest changes. Keep the local website available for comparison.

```powershell
npm run data:backup
npm run data:migrate
```

The second command is a **dry run**. It creates another private SQLite `VACUUM INTO` snapshot plus a copy of every upload under `.memoir-data/backups/`, and reports counts. Backups contain private authentication records: keep them off Git, public folders and shared drives. Windows file permissions inherit your private user directory; restrict backup access and keep an encrypted off-device copy.

Create an ignored `.env.migration.local` file with the Project URL and a **temporary server-only secret key** from your Supabase project settings:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_MIGRATION_SECRET_KEY=YOUR_SERVER_SECRET_KEY
```

This privileged key is used only by the local importer. Never put it in a `VITE_` variable, Vercel, screenshots, chat, or Git. Then run:

```powershell
node --env-file=.env.migration.local scripts/migration/supabase.mjs --apply
```

The importer uploads original sanitized WebP files into the private bucket, preserves IDs and ordering, copies separate draft/published JSON and revisions, then downloads files to compare SHA-256 hashes and reads rows back to compare content. Existing cloud rows/files are not overwritten. If a conflict is found, it stops and retains the local data. Reruns resume verified identical records. Review the private `supabase-verification.json` receipt in the backup directory. Remove the local migration key file when finished and rotate/revoke that temporary key as appropriate.

Static Figma introductions, approved copy, routes and bundled models remain in source. Placeholder authoring prompts are not seeded as personal achievements. Legacy passwords/sessions are backed up but **not imported into Supabase Auth**; use the manually created account. The previous data source is deliberately retained. Do not retire it until you've compared every chapter, project, memory, reflection, image and order in the connected website.

## 4. Connect local development

Create ignored `.env.local`:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLIC_PUBLISHABLE_KEY
APP_ORIGIN=http://127.0.0.1:5173
SUPABASE_RATE_LIMIT_SECRET=REPLACE_WITH_A_LONG_RANDOM_SERVER_ONLY_VALUE
SUPABASE_RATE_LIMIT_KEY=YOUR_SERVER_ONLY_SUPABASE_SECRET_KEY
```

Generate the rate-limit secret locally:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Restart `npm run dev`. Sign in at `http://127.0.0.1:5173/admin/login`. The same admin interface now uses Supabase. Data persists across devices. Partial/missing cloud configuration fails closed; a cloud outage never silently switches writes back to SQLite. Removing both public Supabase variables and restarting deliberately restores the unchanged legacy backend for local comparison.

## 5. Deploy to Vercel

Import this existing repository as a **Vite** project. Use `npm run build`, output `dist`, and Node.js 24. Set these environment variables for each intended deployment environment:

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Public publishable key |
| `APP_ORIGIN` | Exact deployment origin, e.g. `https://your-memoir.vercel.app`; no trailing slash |
| `SUPABASE_RATE_LIMIT_SECRET` | Independent random 32+ character server-only HMAC value |
| `SUPABASE_RATE_LIMIT_KEY` | Supabase secret key (or legacy service-role key), server-only login-budget RPC client |

Configure `SUPABASE_RATE_LIMIT_KEY` only in the server environment on Vercel/local development, never with a `VITE_` prefix, never in chat, and never in Git. It is a Supabase secret key, not the random HMAC secret. A dedicated stateless client uses it only for `consume_login_budget`; it never signs in or receives user cookies/tokens. Content, authorization, and Storage operations continue using the publishable key plus the administrator's Auth token and RLS. Secret keys have broad project privileges: the narrow client interface does not make the credential itself least-privileged. Restrict environment access and rotate this key if exposed. Missing credentials or RPC errors fail login closed (503), while public content remains available. Do not add the local importer's key variable to Vercel. `envPrefix: []` remains; only the two named public identifiers are explicitly eligible for frontend replacement. The frontend calls same-origin API endpoints, so the existing strict CSP does not require a wildcard Supabase connection allowance.

`api/[...path].js` hosts the backend as a Node function. `vercel.json` retains the existing production security headers, rewrites `/media/:id` to the signed-file handler, and supports direct `/admin/login`, `/admin`, and chapter paths. Existing `/#/year-1` links remain valid. `/admin` can serve an empty application shell on Vercel; all data and modification endpoints enforce server authentication and RLS. Do not treat hiding the route as authorization.

For preview deployments, configure their exact `APP_ORIGIN` deliberately; CSRF checks reject a different origin. Do not use a broad `*.vercel.app` origin exception. Redeploy after changing environment variables. No deployment was performed during this implementation.

See [Vercel Node functions](https://vercel.com/docs/functions/runtimes/node-js), [rewrites](https://vercel.com/docs/rewrites), and [function limits](https://vercel.com/docs/functions/limitations).

## Security, files and performance

- Auth tokens and refresh tokens stay in HttpOnly, SameSite=Strict cookies (`Secure`, `__Host-` in production); they are not returned to frontend JavaScript or localStorage. Each admin request validates the Auth user and the allowlist. Logout revokes the Auth session, and RLS checks that session's continued existence, avoiding the remaining lifetime of a signed-out JWT granting writes. Password updates require reauthentication; email/identity changes are managed in Supabase.
- Mutations require the exact origin and a separate CSRF token. Login attempts use a Postgres budget shared across Vercel instances, plus Supabase Auth's own protections. The budget RPC explicitly revokes EXECUTE from PUBLIC, anon, and authenticated (including the allowed administrator); only service_role may execute it. HMAC hashes alone are not authorization. Configure Supabase Auth rate limits and Vercel firewall protections as appropriate; the application does not expose public registration.
- `memoir-private` stays a **private** bucket. An attachment becomes readable only through a published snapshot reference. Unpublished files require an authorized admin. Signed links expire after **60 seconds**; a previously issued link can still work until its expiry after unpublishing. Metadata/private-file responses are not cached by the app. Uploaded images are decoded, pixel-limited, reoriented and re-encoded as WebP; SVG/HTML/animated image payloads are rejected. PDFs are signature-checked, served as forced downloads, and are not malware-scanned: only upload documents you trust.
- New cloud uploads are limited to **3 MiB each** to stay below Vercel's 4.5 MB request-body limit. Existing legacy uploads up to 10 MiB are copied directly by the local importer. Larger new direct-to-Storage uploads require a separate signed-upload/quarantine flow and are not enabled here. Attachments currently support PDF, not arbitrary executables or Office files.
- Public content is prefetched when Home mounts, before folder pickup. Requests never run inside a Three.js frame loop. The hook shares in-flight work and a 30-second in-memory cache; published API responses use a short CDN cache. Keep the last successful data on failures and display a connection status. Images remain lazy-loaded. Publishing may take up to about 60 seconds to become visible through caches; an admin preview reads the private draft immediately.
- Monitor/city/room models remain under `public/assets/models/`; visual designs and hash/localStorage keys are preserved. No user data is stored in frontend localStorage.

## Verification and remaining live check

```powershell
npm run test:unit
npm run test:server
npm run test:e2e
npm run security:scan
npm run build
npm run test:security
```

`test:server` includes the unchanged SQLite tests, actual PostgreSQL migration/RLS tests using an embedded test engine with fixture Supabase-owned schemas, and HTTP adapter contracts with an injected SDK boundary. These tests **do not certify a live Supabase project or Vercel deployment**.

Once connected, run `npm run test:supabase:live` using a private ignored environment file containing the public URL/key and `SUPABASE_TEST_EMAIL` / `SUPABASE_TEST_PASSWORD`. The script requires configuration and fails rather than claiming success without it. It signs in/out, reads existing data and checks anonymous draft restrictions, current administrator authorization and private-file signing; it does not create/delete portfolio content. Afterward test the dashboard in two browser sessions (administrator and signed-out visitor), upload test content, publish/unpublish, verify private images cannot be opened anonymously, reload another device, and compare the migration receipt and original local website. Never remove the original database as part of these checks.

To load that private environment file explicitly with Node:

```powershell
node --env-file=.env.supabase-check.local scripts/migration/verify-live.mjs
```

## Function and policy review (2026-12-05)

The initial and follow-up migrations explicitly clear inherited/default client function grants before granting the required roles. `is_memoir_admin()` is SECURITY DEFINER with empty search_path and authenticated-only execution; it checks the manually authorized UUID and live Auth session. `mediapublished(text)` is SECURITY DEFINER with empty search_path, anon-only execution, and returns only whether an ID occurs in a published snapshot; anonymous attachment/Storage SELECT policies require it. `consume_login_budget(text)` is SECURITY DEFINER with empty search_path and service_role-only execution. `reorder_archive` remains SECURITY INVOKER, authenticated-only, with its own admin/session check and RLS. `revise_archive` is a trigger with no direct client EXECUTE grant; triggers continue to work.

RLS remains enabled on all application tables. No client grant permits modifying the administrator allowlist or login counters. Anonymous project/reflection SELECT privileges exclude draft columns. Private Storage policies remain bucket-scoped: anonymous reads require a published attachment reference; authorized administrator sessions alone can insert, update, or delete. No broad Storage grants or public bucket conversion were introduced. Preexisting unrelated permissive policies on an independently configured hosted project could widen access; local review cannot certify those. No hosted SQL, Auth setting, or Storage change was performed during this hardening.
