# MEMOIR

An interactive college journey archive built with React 19, Three.js, GSAP, and Vite 6. The app keeps the “Welcome to My College Journey.” introduction, a scroll-controlled city-to-room entrance, a live monitor, seven crane-operated folders, and editorial chapter pages.

## Local development

Prerequisites: **Node.js 24.13+** (built-in SQLite), npm, and Chrome/Chromium for browser checks. Verified with Node 24.20.0.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite, normally **http://127.0.0.1:5173/**. Keep that dev server running in a separate terminal for browser tests; their module fixtures use Vite's `/src/` URLs and expect port 5173 to be available. Stop an older dev server before starting another, so Vite does not silently choose a different port.

```sh
npm run build
npm run preview
```

The production frontend is built into `dist/`. Run `npm start` for the complete Node application. Supabase becomes the content backend when its environment is configured; the existing SQLite backend remains available locally until migration is verified. Static-only hosting and `npm run preview` do not provide administrator APIs or uploads. Use the [Supabase/Vercel setup guide](docs/supabase.md) for cloud deployment, or [legacy local administrator setup](docs/admin.md) for the retained local backend.

## Architecture

```text
index.html
  └─ src/main.jsx             React bootstrap
       └─ src/App.jsx         Application state and composition
            ├─ layouts/SiteHeader.jsx
            ├─ pages/WelcomePage.jsx
            ├─ three/experience.js
            │    ├─ entrance.js, scene-theme.js, student.js
            │    └─ monitor-surface.js → live DOM monitor
            └─ components/archive/FolderNavigation.jsx
                 ├─ pages/HomePage.jsx → three/folder-scene.js
                 ├─ navigation/folder-navigation.js → utils/quad-transform.js
                 └─ pages/ChapterPage.jsx
```

`App.jsx` owns the current chapter, scene stage, theme, reading/full-view state, and navigation requests. Presentational components receive those values and callbacks; they do not create independent copies of the scene or navigation state.

The archive stays mounted while a chapter is open. `FolderNavigation` connects its React pages to the existing queue in `navigation/folder-navigation.js`. The queue returns the previous folder, picks and opens the next one, enlarges it, and morphs its projected paper into the page below the global navbar. The shared projective math lives in `utils/quad-transform.js` and can be tested independently of GSAP or WebGL.

The city, room, traffic, student, entrance glass, lighting, monitor projection, and their cleanup remain in `three/`. React components do not own or duplicate their animation timelines. Keep lifecycle disposal and reduced-motion handling intact when extending them.

### Folder responsibilities

| Location | Responsibility |
| --- | --- |
| `src/main.jsx` | Mount the application; no page or scene logic |
| `src/admin/` | Private login, content editor, rich-text controls, preview, and account settings |
| `server/` | Same-origin Supabase authentication/content/storage adapter, retained SQLite backend, and local production server |
| `api/` | Vercel Node function entry point for the same protected API |
| `supabase/migrations/` | Versioned PostgreSQL schema, RLS, private Storage policies and administrator authorization |
| `scripts/migration/` | Private backups, verified legacy import, and live Supabase checks |
| `.memoir-data/` | Ignored private database and uploaded images; never static assets |
| `docs/admin.md` | Initial account, publishing, deployment, backup, and recovery instructions |
| `tests/server/` | Temporary-database administrator API and security checks |
| `src/App.jsx` | Application state, experience lifecycle, and composition |
| `src/pages/` | Welcome, interactive Home archive, and shared chapter destination page |
| `src/layouts/` | Global navigation/header layout |
| `src/components/archive/` | Persistent archive/page composition and projected paper outlet |
| `src/components/branding/` | MEMOIR's React monogram |
| `src/components/navigation/` | Journey progress display |
| `src/components/reader/` | Physical monitor toolbar |
| `src/components/ui/` | Shared interface primitives such as icons |
| `src/hooks/` | Browser history synchronization and published-content subscriptions |
| `src/navigation/` | Folder/page transition queue and navigation sequencing |
| `src/three/` | Imperative Three.js scenes, lighting, animation, and monitor/entrance controllers |
| `src/data/` | Editable chapter copy, projects, folder palette, poses, and route associations |
| `src/config/` | Browser-safe configuration; currently public model URLs |
| `src/utils/` | Framework-independent math/helpers |
| `src/assets/branding/` | Shared vector geometry used by the DOM and canvas logo |
| `src/styles/` | Existing responsive styles, grouped by responsibility |
| `public/assets/models/` | The original city and room GLB exports |
| `public/favicon.svg` | Browser tab monogram |
| `tests/unit/` | Import/asset integrity, projective math, seated pose, and lighting checks |
| `tests/e2e/` | Browser interaction, animation, scene, and responsive regression checks |
| `tests/run.mjs` | Sequential suite runner; one browser at a time |
| `scripts/legacy/` | Retained historical migration scripts, outside normal development workflow |
| `graphify-out/` | Project knowledge graph and interactive architecture viewer |
| `.vscode/settings.json` | Hide generated/dependency folders from Explorer and search |
| `artifacts/` | Ignored screenshots, diagnostics, and local refactor evidence |
| `dist/`, `node_modules/` | Generated build output and installed dependencies; ignored by Git |

`server/` owns authentication, SQLite persistence, validation, uploads, and production serving. `src/admin/` is the lazy-loaded private editor; `src/hooks/usePublishedChapter.js` connects published snapshots to existing public pages. See [the admin guide](docs/admin.md).

### Assets and fonts

- Both models moved from `public/models/` to `public/assets/models/`, with SHA-256 equality verified during restructuring. `src/config/assets.js` is the single runtime URL registry.
- GLB textures and animation clips remain embedded in the original exports. They were not unpacked, recompressed, renamed, or regenerated.
- No `.blend` source files or loose image/texture/animation assets were found in this workspace. If added later, keep editable Blender sources outside `public/` (for example `assets-source/blender/`), exported models in `public/assets/models/`, and actual loose textures/images under `public/assets/textures/` and `public/assets/images/`.
- Font files are provided locally by the installed `@fontsource/*` packages. Their CSS imports remain with the existing application/pages; no CDN or duplicate vendored fonts were introduced. Put genuinely custom owned fonts in `src/assets/fonts/` when needed.
- The existing CSS files were moved byte-for-byte. Global stylesheet order in `App.jsx` remains base → glass → themes → monitor → branding; archive feature styles continue to load through their page/components. Do not reorder them casually: later rules intentionally override earlier ones.

### Routes, content, and persistence

Existing hash routes are unchanged: `#/home`, `#/year-1`, `#/year-2`, `#/year-3`, `#/year-4`, `#/ojt`, `#/about`, `#/contact`, and the retained `#/reflection` route. The empty hash also starts at Home. Browser Back/Forward is handled by `hooks/useHashNavigation.js`; commits still flow through the folder transition queue.

All year destinations share `pages/ChapterPage.jsx`; separate copies of FirstYear/SecondYear/etc. are unnecessary. Edit actual experiences in `src/data/chapters.js`, and folder preview text, colors, and poses in `src/data/folders.js`. Draft authoring prompts are excluded from public rendering. Use the administrator interface for persistent publishing; no academic achievements or project records are invented.

A project record can contain:

```js
{
  id: 'your-project-id',
  title: 'Your actual project title',
  description: 'Your actual contribution and outcome.',
  images: [{src: '/assets/images/your-image.webp', alt: 'Describe your image', caption: 'Optional caption'}],
  technologies: ['Your actual tools'],
  url: 'https://your-project-url.example'
}
```

Other archive collections accept strings or `{id, title, body}` records. Section images use the same image shape. Keep public links intentional and replace draft prompts with verified personal content before publishing.

The Day/Night preference retains its existing `btc-theme` local-storage key. Reduced-motion behavior, manual intro scrolling, keyboard controls, Canvas fallback, full view/Escape, and Reading mode remain part of the experience.

## Environment and private configuration

`.env.example` documents server-only origin, listener, and storage settings. Keep secrets outside `src/`, `public/`, browser storage, and the Vite bundle. Automatic frontend environment exposure remains disabled with `envPrefix: []`. See [the admin guide](docs/admin.md) for explicit environment loading.

Browser tests read optional shell environment variables; Node does not automatically load `.env` for these scripts:

```powershell
$env:CHROME_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:SMOKE_DPR = '0.5' # optional lower render scale for software WebGL
npm test
```

```sh
CHROME_PATH=/path/to/chrome SMOKE_DPR=0.5 npm test
```

Local tests find standard Windows/Linux Chrome locations; `CHROME_PATH` overrides that choice. CI installs the headless Chromium revision matching the lockfile's Playwright version. To use it locally, run `node node_modules/playwright-core/cli.js install chromium --only-shell`, then set `E2E_MANAGED_BROWSER=1` (and unset `CHROME_PATH`). Set `PLAYWRIGHT_BROWSERS_PATH` during both installation and testing if using a custom cache.

`E2E_DPR=0.5` sets the actual browser render scale across every browser suite, including production security checks. CSS viewport sizes and layout assertions stay unchanged. `SMOKE_DPR` remains supported as a fallback alias; otherwise every suite defaults to `0.5` for software-rendering reliability. The transition/entrance checks use real context scaling rather than overriding `window.devicePixelRatio`.

`TEST_BASE_URL` optionally points the application browser suites at a separate local dev server. For example, run `npm run dev -- --port 5175`, then set `$env:TEST_BASE_URL='http://127.0.0.1:5175'` in the test terminal. The default remains port 5173. `test:security` starts its own production preview on port 4317 after a build; it also finds standard Linux Chrome/Chromium paths when `CHROME_PATH` is unset.

## Security and publishing

Read [SECURITY.md](SECURITY.md) for the hosting contract, staged-secret hook and development rules, and [the security audit](docs/security-audit.md) for findings, evidence and remaining manual actions.

```sh
npm run security:scan        # patterns only; reports locations, never values
npm run security:repository  # tracked/staged/history and lockfile checks
npm audit
npm run test:unit
npm run build
npm run test:security        # own production preview, Chrome required
```

After Git initialization, `npm run security:hooks` enables the local pre-commit scanner. The GitHub workflow uses read-only permissions and pinned Actions; Dependabot proposes npm and Actions updates. Neither configuration publishes the application.

The compatible Vite security update stays on major version 6. Deploy only `dist/` over HTTPS. The build adds a CSP meta tag and generates `_headers`; configure the equivalent HTTP headers on hosts that do not support that format. GitHub Pages does not apply `_headers`. Verify HTTPS redirection, HSTS and clickjacking headers on the actual deployed host. Source maps remain disabled. The original design and styles are unchanged by security hardening.

## Checks and development workflow

```sh
npm run test:unit     # no browser or dev server needed
npm test             # original end-to-end smoke flow
npm run test:archive  # folder geometry, pickup, zoom, page morph, queue, mobile/fallback
npm run test:camera   # camera interruption/reduced motion and rendered entrance
npm run test:e2e     # capture regression + seven application suites, sequentially
npm run test:all     # unit checks, then all browser suites
npm run build
```

Browser suites require `npm run dev` in another terminal and can take several minutes on software-rendered WebGL. Screenshots and failure diagnostics go to ignored `artifacts/` subfolders. Shared helpers in `tests/helpers/browser.mjs` wait for fonts and painted frames, keep native JavaScript RAF active during capture. Production renderers skip fully invisible WebGL surfaces while retaining animation/theme updates and redraw on reveal. Capture still has its 30-second limit. Endpoint checks replace layout settling sleeps; deliberate gesture/idle/stale-callback observation windows remain. CI retains artifacts on failure. See [the CI investigation](docs/ci-e2e.md) for evidence, limitations, and verification results. The structure unit check verifies local imports, Vite fixture URLs, model paths, the HTML entry, and the public/private configuration boundary.

For a change: update the appropriate data/component/controller, run the relevant focused check, run smoke for shared interaction changes, then build. Keep dependencies recorded in `package-lock.json`; a fresh clone should use `npm ci`. JavaScript modules/utilities/styles use kebab-case filenames; React components/pages/layouts use PascalCase, and hooks use `useName.js`. Imports name their actual files explicitly so case-sensitive hosts work too.

The internal npm package ID remains `beyond-the-code` to avoid an unrelated package identity change; the application brand is MEMOIR. `private: true` prevents accidental npm package publication and does not affect GitHub or static hosting.

`legacy/apply-figma.mjs` is an already-applied, historical source-rewriting migration. It is retained in `scripts/legacy/`, is not an npm task, and is not the way to edit the current extracted UI. Do not run it against the reorganized application. No old script, component, CSS rule, dependency, or generated artifact was deleted as unused during this restructuring; removal requires separate user approval.

### VS Code and GitHub

Explorer hides `node_modules/`, `dist/`, `artifacts/`, local design-tool output, and graph cache/backups using workspace settings. These folders remain on disk. `jsconfig.json` provides a focused JavaScript/JSX project for navigation without adding an alias or changing Vite's resolver.

Commit application source, `public/` exports, tests, configuration, this documentation, and `package-lock.json`. Keep private env files, local graph interpreter/root paths, generated artifacts, caches, and dependencies out of commits. Nothing in this task publishes to GitHub or a hosting provider.

## Before and after the restructuring

Before (project-owned runtime files were mostly flat):

```text
CollegeJourney/
├─ public/
│  ├─ favicon.svg
│  └─ models/{city,room}.glb
├─ src/
│  ├─ main.jsx                          # bootstrap + App + header + toolbar + welcome + icons
│  ├─ ChapterPage.jsx
│  ├─ FolderHero.jsx
│  ├─ FolderNavigation.jsx
│  ├─ MemoirMark.jsx
│  ├─ content.js, folders.js
│  ├─ experience.js, entrance.js, student.js
│  ├─ scene-theme.js, monitor-surface.js, folder-scene.js
│  ├─ folder-navigation.js              # queue + projective math
│  ├─ memoir-brand.js
│  └─ seven CSS files
├─ scripts/
│  ├─ ten checks mixed together
│  └─ apply-figma.mjs
├─ graphify-out/
├─ artifacts/, dist/, node_modules/, .taste-skill/
└─ README.md, AGENTS.md, package*.json, vite.config.js, index.html
```

After:

```text
CollegeJourney/
├─ .vscode/settings.json
├─ public/
│  ├─ favicon.svg
│  └─ assets/models/{city,room}.glb
├─ src/
│  ├─ main.jsx
│  ├─ App.jsx
│  ├─ assets/branding/memoir-mark.js
│  ├─ components/
│  │  ├─ archive/FolderNavigation.jsx
│  │  ├─ branding/MemoirMark.jsx
│  │  ├─ navigation/JourneyProgress.jsx
│  │  ├─ reader/ReaderToolbar.jsx
│  │  └─ ui/Icon.jsx
│  ├─ config/assets.js
│  ├─ data/{chapters,folders}.js
│  ├─ hooks/useHashNavigation.js
│  ├─ layouts/SiteHeader.jsx
│  ├─ navigation/folder-navigation.js
│  ├─ pages/{WelcomePage,HomePage,ChapterPage}.jsx
│  ├─ styles/{base,glass,themes,monitor,memoir-brand,folders,archive-pages}.css
│  ├─ three/{experience,entrance,student,scene-theme,monitor-surface,folder-scene}.js
│  └─ utils/quad-transform.js
├─ tests/
│  ├─ run.mjs
│  ├─ unit/{structure,quad-transform,student,scene-theme}.test.mjs
│  └─ e2e/{smoke,folders,folder-navigation,monitor,transitions,entrance,sunrise}.test.mjs
├─ scripts/legacy/apply-figma.mjs
├─ graphify-out/
├─ artifacts/, dist/, node_modules/, .taste-skill/  # retained, hidden from Explorer
└─ .env.example, .gitignore, .graphifyignore, jsconfig.json,
   README.md, AGENTS.md, package*.json, vite.config.js, index.html
```

Structural changes: `FolderHero` became `HomePage`; `content.js` became `data/chapters.js`; the monolithic `main.jsx` became `App.jsx` plus extracted UI; scene controllers moved together; the queue and projective utility were separated; styles/assets/tests were grouped; all runtime imports, native test references, browser fixture URLs, and model paths were updated. Source content, layout, scene algorithms, timings, and assets were retained. The monitor/transition browser checks were aligned with the current full-page destinations rather than the retired monitor-sized chapter UI.

## Project graph

Read `AGENTS.md` before architecture work. Query the existing graph with a token budget before loading many files. After source changes, refresh it using the interpreter recorded locally in `graphify-out/.graphify_python`; that machine-specific file is ignored by Git, so resolve a local Graphify installation on another machine. The graph is static evidence, not proof of runtime behavior; read CSS directly and inspect GLB assets with the relevant tools when necessary.
## Supabase / Vercel migration

Release evidence, private backup handling, rollback and the remaining Vercel
Preview setup are documented in [release verification](docs/release.md).

For the secure Contact form, Resend notifications, and private Messages inbox, see
[Contact setup and verification](docs/contact.md). The new contact migration must
be reviewed and applied before the form becomes available; Resend credentials
remain server-only.

The existing app now supports a Supabase backend without replacing its Vite/Three.js frontend. The legacy local backend remains available until migration is verified. Start with [the step-by-step Supabase and Vercel guide](docs/supabase.md) for creating the free project, disabling registration, authorizing one administrator, backing up/importing existing data, environment configuration and verification. No cloud project is connected by default.
