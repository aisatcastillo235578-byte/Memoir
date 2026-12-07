# MEMOIR release verification

## Scope and preservation

Release preparation retains the existing public design, 3D models, animations,
Supabase content, local data and private backups. The private working-tree ZIP,
SQLite snapshot, hosted content/media snapshot and screenshot evidence are under
ignored `.memoir-data/backups/` and `artifacts/release/`; never upload these.

The release separates React, Three.js and GSAP into reusable vendor chunks and
adds explicit Vercel caching for hashed assets. No model compression, geometry
replacement or visual redesign was performed. The compatibility YearFourPage
re-export remains intact.

Two verified navigation defects were fixed: direct chapter URLs were normalized
after App evaluated its initial route, and a previously hidden destination could
wait forever for nonzero layout. Route normalization now precedes App evaluation;
the correctly mounted destination is unhidden for measurement while transition
opacity and inert state still control presentation. Chromium and WebKit regression
tests assert visible headings and descriptions, not just route changes.

## Security and hosted data

The additional `release_permissions` migration revokes unnecessary client execute
permissions on the platform RLS helper without changing application records or
the event trigger. Hosted migration versions are recorded with SQL hashes in
`supabase/migration-history.json`; do not replay applied SQL.

Hosted administrator authentication, public draft denial, private Storage,
revoked-session rejection and disabled signup were verified. A real Contact form
submission was persisted, received in Gmail with the expected Reply-To, managed
through read/unread and deletion, and removed after testing. The preexisting
message was retained. Duplicate submission was checked across two backend
instances.

Security advisor findings for deliberately policy-less private tables and the
two narrowly granted policy/auth helpers are intentional. Supabase leaked-password
protection requires Pro; this free-tier release does not enable or purchase it.
Public signup stays disabled and the sole administrator remains manually allowed.

Local populated environment files are intentionally private and Git-ignored.
The broad workspace scanner reports those files; candidate-release, staged-file,
history and built-output scans must independently show no exposed credentials.

## Vercel preview setup

The `melvs-dev/memoir` project is now created and linked locally. Its six
Supabase/Resend Preview variables were configured privately; server values are
stored as secrets. Production also has these six variables and the exact
`APP_ORIGIN`; privileged values remain server-only.

1. Authenticate privately with `npx vercel login`; never paste a token into chat.
2. Use the free Hobby plan. Connect this repository only after reviewing whether
   Git integration would automatically deploy production. On a new project,
   Vercel requires the first deployment to target Production. With explicit
   approval, use `vercel deploy --prod --skip-domain --yes` to bootstrap without
   promoting the public domain, then `vercel deploy --environment preview --yes`.
3. Use Node 24, `npm run build`, output `dist`, and the existing `vercel.json`.
4. Configure the two public identifiers `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_PUBLISHABLE_KEY` in Preview and Production.
5. Configure **server-only** `SUPABASE_RATE_LIMIT_KEY`,
   `SUPABASE_RATE_LIMIT_SECRET`, `RESEND_API_KEY`, and `RESEND_FROM_EMAIL`.
   Copy these privately from the local configuration; never use a `VITE_` prefix.
   Do not upload the administrator test password or migration credentials.
6. Set Production `APP_ORIGIN` to the exact HTTPS production origin, without a
   trailing slash. Preview derives its origin from Vercel's trusted `VERCEL_URL`;
   enable automatic System Environment Variables. Do not derive it from request
   Host headers.
7. Preserve disabled Supabase signup, sole-admin authorization, private bucket and
   RLS. Keep Resend's supported sender and recipient configuration. Verify the
   Supabase Site URL/redirect allowlist for the final domain if redirects are used.
8. Verify Preview: direct chapter/admin routes, login/logout, draft isolation,
   private uploads, Contact persistence/email, room/monitor/folder transitions,
   mobile Safari and Messenger. Promote only after these checks and approval.

The serverless media route redirects to authorized signed URLs; uploads retain
the existing 3 MiB cap. Durable sessions/content/rate limits reside in Supabase,
not the Vercel filesystem. `.vercelignore` excludes private local state and test
artifacts while retaining server modules required by API functions.

Vite deployments need the explicit `/api/:path*` rewrite to `/api/[...path]`.
The filename alone matched `/api/content` but nested admin and contact challenge
paths returned Vercel `NOT_FOUND` on the first deployed release. The media alias
targets that same function directly. Preserve these rewrites and verify nested
routes against a real deployment; the local Vite middleware does not reproduce
Vercel's file routing. Deployment Protection stays enabled; the owner must sign
in to Vercel to open the test URL. Automation cookies are private ignored files.

The initial staged Production deployment is the exact `fec30d5` build. The
corrected staged Production and Preview contain that build plus the routing fix.
The release also updates tab/social titles to `MEMOIR | My Comscie Journey` and
the description to Computer Science, preserving the welcome screen wording.
Do not promote the staged build: Production's configured `APP_ORIGIN` intentionally
rejects writes from its unique deployment URL. Use Preview for end-to-end testing
until the final production domain is approved. Keep PR #4 unmerged and do not
create the release tag until the owner's real iPhone checks pass.

Verified test URL: https://memoir-939wilq27-melvs-dev.vercel.app (protected Preview).
The corrected staged Production URL is
https://memoir-eekq2v6he-melvs-dev.vercel.app; its API was checked separately using
the configured production Origin header, not by relaxing browser origin checks.
Both Vercel builds passed. Actual Preview login/logout, private image loading,
public pages at 1440/390 widths, temporary project draft/publish/upload/gallery/
reflection/unpublish, Contact persistence and inbox controls, and Gmail receipt
passed. Production API authentication and a separate Gmail notification passed.
Temporary records were deleted and baseline database counts restored. Deployed
headers, private paths, anonymous authorization and cross-origin rejection passed;
the full live Chromium 3D smoke reported zero errors. All 10 unit suites passed.
Real iPhone Safari/Messenger verification remains the owner's release gate.

### CI execution budget

Run #21 on `cf19b2c` passed security, unit, backend, build and production browser
checks, then hit the existing 30-minute job limit during chapter-entry checks.
Seventeen E2E files had completed; chapter-entry screenshots continued passing
until cancellation at 13:41:50 UTC. This was aggregate execution time, not a
reported assertion failure. The earlier run #20 completed all 21 files.

The security/build job retains every security check. After it succeeds, three isolated
Linux runners each execute seven of the original 21 E2E files, sequentially per
runner. `E2E_SHARD=1/3`, `2/3`, or `3/3` selects non-overlapping groups. The unit
coverage check verifies their exact union and rejects invalid or empty groups.
`npm run test:e2e` without that variable still runs the entire original suite.
No per-test or job timeout was increased. Matrix fail-fast is disabled so every
group can finish and retain its own failure diagnostics. The final `audit` check
keeps the original required-check name and succeeds only when security and all
three interaction groups pass; a failed, cancelled or skipped group fails it.
Each isolated interaction runner builds its own static output before testing:
the admin browser harness serves `dist/`, which is not shared from the security
job. A missing build now fails with an explicit prerequisite error.

## Rollback

Keep the private source/data checkpoints. Roll back a faulty deployment to the
previous verified Vercel deployment, preserving current Supabase records. Do not
restore a database snapshot over newer user data or reverse applied permission
hardening automatically. Use an explicit forward migration for schema changes.
Do not merge/tag a release with failed CI or unresolved regressions.

## Completed local release checks (2026-12-06)

- All 20 E2E suites passed across the retained initial run and targeted reruns.
  Adaptive, context-recovery and actual monitor/chapter-entry suites also passed
  on WebKit. New direct-route and stale-hidden-layout checks passed on both engines.
- All nine unit suites passed after reconciling the expected hosted versions;
  existing backend tests and the new SQL permission regression passed.
- Production build passed (95 modules), with the existing large Three.js chunk
  warning retained. Production CSP/headers, injection blocking, private-path and
  cookie checks passed. Dependency audit reports zero vulnerabilities.
- History/lockfile/release-output/staged secret checks passed. Workspace findings
  are confined to the three ignored private local environment files.
- Final 1440px and 390px before/after captures preserve the existing composition
  and chapter layout. Hosted counts remain 7 chapters, 0 projects, 0 reflections,
  6 attachments, 1 preexisting message and 1 administrator, with 8 RLS tables.

| Measured output | Before | After |
| --- | ---: | ---: |
| Production output including public assets | 15,622,892 B | 15,618,812 B |
| Offline gzip total | 4,835,346 B | 4,833,838 B |
| JavaScript total | 1,124,631 B | 1,120,325 B |
| Largest JavaScript chunk | 1,102,840 B | 675,761 B |
| Public assets | 13,737,851 B | 13,737,851 B |

The main application entry is approximately 129 KB after splitting vendor code;
most bytes now live in cacheable vendor chunks. This does not establish a measured
runtime FPS or network speedup. No dependencies or models were removed; the only
confirmed obsolete removal was the empty root `button` file. Private source/data
checkpoint sizes include local configuration and are not comparable to public
production footprint. Remote CI and Vercel runtime verification are separate gates.

## Evidence limits

The final Graphify AST refresh was attempted but its preservation guard refused
to drop the saved `docs_contact_guide` semantic node. The existing graph and its
private checkpoint were retained; no force overwrite was used. SQL extraction
also reports the optional `tree_sitter_sql` dependency is unavailable. These are
local knowledge-graph limitations, not application or SQL-test failures.

Browser captures are emulated Windows headless Chromium/WebKit, software WebGL,
test DPR and reduced motion where specified. They are not real iPhone hardware
FPS measurements. Local development timing observations and offline gzip/Brotli
estimates do not establish production network performance. Actual Vercel runtime
and new real-device verification remain deployment gates.
