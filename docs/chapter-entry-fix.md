# Monitor-to-chapter blank screen

## Confirmed reproduction and cause

The reported iPhone recording was not attached or accessible in this turn. The
described room → monitor → Second Year preview → View Folder sequence was
reproduced in Playwright WebKit on Windows, with motion enabled for the monitor
and chapter entry. This is browser emulation, not an iPhone hardware test.

The destination mounted correctly: `data-chapter-id=year-2`, heading `2nd Year`,
correct introduction, opacity 1, nonzero geometry, `PAGE_ACTIVE`, morph hidden.
Nevertheless the screenshot was a persistent orange rectangle. Hit-testing the
heading returned `.monitor-surface.monitor-transfer.monitor-overlay` above it.
The mobile monitor handoff floats that element directly under `.app` at z-index
16; the editorial viewport was its sibling at z-index 12. Hiding `.world` and
`.persistent-archive` did not hide the floated monitor's own orange background.

This is a stacking-order ownership error, not evidence of an iOS GPU defect,
failed route lookup, missing chapter copy, or paused renderer callback in the
reproduced failure. Previous DOM-only `isVisible()` checks passed even while the
opaque monitor covered the content. The broad responsive tests also entered
through reading mode, which bypasses the floating monitor.

## Execution path and targeted corrections

1. `HomePage` View Folder calls `App.select(folder.route)`, updating the existing
   navigation request. Hash/history and active navigation commit after entry.
2. `FolderNavigation` sends the request to `createFolderNavigation`. Its queue
   waits for pickup/open, zooms the physical folder, and waits for settling.
3. `renderPage` mounts `ChapterPage`; DOM and viewport layout readiness precede
   the existing shared-paper morph. The mobile preview is explicitly preferred
   over a possible CSS3D preview clone.
4. The editorial viewport now paints at **18**, above the monitor's **16** and
   below the global navigation's **20**. The morph and destination share that
   same correct layer throughout entry and reverse. No models, camera, clock,
   hidden-scene rendering policy, animation timing, backend, or design changed.
5. Before committing normal entry, the controller checks heading/description
   styles and geometry, then hit-tests in-viewport content for sibling occlusion.
   Below-fold descriptions remain naturally scrollable; an intentionally open
   navigation menu is not mistaken for a renderer failure.
6. Awaited preparation/animation steps check for **8 seconds without observed
   progress**, independent of RAF/GSAP. This is a liveness check, never a readiness
   sleep: changing poses, animation time, or phase retain the real animation.
   A software-rendered Chromium run advanced from grabbing through opening over
   eight seconds, so a fixed total-duration deadline was rejected during testing.
   Background visibility pauses/rearms the check. Failure cancels the stale
   morph, restores the scene state, mounts the requested chapter, and switches
   to the existing reading presentation. Successful navigation keeps 3D enabled.
   Recovery also waits for mounted layout and a paint before marking active.

## Temporary phone diagnostics and tunnel freshness

Open the same tunnel with `?memoirDebug=1` before the hash:

`https://tll3k9m7-5173.asse.devtunnels.ms/?memoirDebug=1`

The small **Diagnostics** control at bottom left opens a refreshable,
downloadable JSON report. Keep it closed while reproducing, then open it if a
failure occurs. Expected revision: **monitor-chapter-layer-20261206-1**.

The bounded report includes requests, phases, destination mounting, ink-owner
handoffs, foreground deadlines, recovery, route changes, visibility changes,
WebGL context events, public heading/description text, hit-test owner, computed
page/ancestor styles, and monitor/render state. It does not read forms, admin
records, credentials, sessions, local storage, network bodies, or URL queries.
Nothing is transmitted. Omit the query parameter to remove the diagnostic UI.

Direct HTTPS checks of the supplied tunnel returned HTTP 200 for its Vite entry,
the new revision-bearing diagnostic module, and the stylesheet with layer 18.
The transformed navigation controller, diagnostics module, and stylesheet also
had identical SHA-256 hashes on localhost and that tunnel. This confirms the
tunnel served the latest source at inspection time; the phone
must still reload that URL and confirm the displayed revision. No tunnel or
deployment settings were changed.

## Verification

`tests/e2e/chapter-entry.test.mjs` exercises the actual city/room/monitor entry,
enables normal motion, opens Second Year, First Year and About previews, presses
View Folder, checks exact chapter title/description, and hit-tests their painted
positions. It deliberately reinstates the old stack for a before screenshot:
the old `isVisible()` assertion passes while the monitor covers the heading.
It then tests recovery from that old order and a deliberately paused real morph
tween. The test is included in both adaptive and standard E2E runners.

Artifacts are ignored under `artifacts/chapter-entry/`: before/after screenshots,
browser observations, and diagnostic reports. WebKit's native ResizeObserver
delivery-loop notification during the existing entrance is retained as an
observation, distinct from application exceptions; no content, occlusion,
navigation, or recovery assertion is waived.

| Check | Result |
| --- | --- |
| New actual-monitor chapter-entry regression, Chromium | Passed; exact copy, occlusion, both forced recoveries, diagnostics |
| New actual-monitor chapter-entry regression, WebKit | Passed; same assertions, Windows emulation |
| Existing folder-navigation suite | Passed; all routes, both entry paths, reverse, queues, interruption, keyboard, mobile, reduced motion, Canvas fallback and unmount |
| Existing monitor-motion suite | Passed; mobile approach, shared handoff, interruptions, reverse, unchanged page/canvas and camera restoration |
| Unit tests | All 7 suites passed |
| Production build | Passed, 94 modules; existing >500 kB chunk warning remains |
| Production browser security regression | Passed; headers/CSP, injection/connection blocking, private paths, WebGL, themes, folder navigation, mobile and reload |
| Repository/history/staged/lockfile security audit | Passed, no findings |
| Patch whitespace | `git diff --check` passed |
| Workspace secret scan | Reports existing credentials in three ignored local environment files; no values printed, files untouched |

The workspace scan's findings are confined to `.env.local`,
`.env.supabase-check.local`, and `.env.supabase-setup.local`. Git confirms all
three are ignored. This scan is not reported as passed; its existing private
setup files were not deleted, changed, or exempted to obtain a green result.
The build required normal filesystem access because the sandbox blocked
esbuild's resolution of the existing Vite configuration. Public tunnel checks
required network access. Neither operation deployed anything.

## Files changed for this fix

- `src/styles/archive-pages.css`: corrected the shared page/morph layer.
- `src/navigation/folder-navigation.js`: readiness/occlusion verification,
  liveness failure recovery, mobile ink-owner selection, diagnostic events.
- `src/navigation/navigation-diagnostics.js`: opt-in device report and revision.
- `src/components/archive/FolderNavigation.jsx`: recovery callback wiring.
- `src/App.jsx`: reuse existing reading mode on failed entry only.
- `tests/e2e/chapter-entry.test.mjs`, `tests/run.mjs`: release-blocker regression.
- This report. Existing uncommitted work was retained.

Real iPhone 12 Safari and Messenger acceptance remains required. No hardware FPS
claim, hosted data write, email send, commit, push, or deployment was performed.
