# MEMOIR mobile rendering refinement

## Evidence and limits

The screen recording referenced in the request was not available in this turn or
among accessible local video attachments. The investigation used current source,
before/after browser captures, real Three.js scenes, and controlled browser tests.
No physical iPhone, Safari installation on iOS, or Messenger WKWebView was tested.
No hardware FPS result is claimed.

## Confirmed mechanisms and fixes

1. **Printed label depth and shadows.** The cover extrusion reaches z=4 while
   its front print plane was at z=4.2; the inside bevel/print had the same 0.2-unit
   clearance. Those planes received shadows and used double-sided materials with
   a 1-to-30,000 camera depth range. Baseline captures show the broken print.
   Print now has 1.5 units of physical clearance, polygon offset, correct front
   faces, and no decal self-shadowing. Camera near/far planes follow its actual
   distance. Complete labels are visible in the inspected Chromium/WebKit captures.
   This identifies and repairs the local depth/shadow problem; attributing every
   artifact in the unavailable iPhone recording remains unverified.
2. **Independent mobile positioning.** Heading CSS, reference-space rail, pile
   offsets, and oversized bottom text had independent rules. `archiveLayout`
   measures heading clearance and lays out one, two, or three folder columns in
   container coordinates. Narrow screens can scroll vertically instead of shrinking
   every folder below a usable target size. The bottom caption/type has reserved
   space. Authored desktop poses remain the desktop path.
3. **Unreadable fixed preview.** The shared chapter introduction was constrained
   to a 292 × 180 physical paper surface with 9px body text. Compact previews now
   use the same live content in an HTML layer, with 14px body text, 44px buttons,
   natural wrapping, and scrolling when needed. Its actual rectangle anchors the
   shared-paper transition, and computed typography is retained on the morph clone.
   Opening/closing covers and the crane remain the existing 3D animation. Selecting
   a folder from a scrolled archive brings the preview into view and restores the
   previous archive scroll position when closing.
4. **Transition lifecycle hazards.** Destinations were prepared using two RAFs,
   without checking which React chapter had mounted. A wait for a rendered WebGL
   frame could remain pending for an invisible or lost context. Navigation now
   waits for the correct mounted chapter/heading and a measurable viewport, keeps
   readable content during preparation, and has a deterministic DOM recovery path
   for projection errors. Normal matrix navigation is asserted not to need that
   recovery path. A premature request for 3D view is queued until model readiness,
   retaining reading mode while loading.
5. **Context loss retained CSS3D state.** The dedicated recovery test exposed
   clipped/hidden paper state inherited by the Canvas fallback on desktop. The
   fallback clears stale transform/clip/opacity and updates ARIA state. Restoration
   restores the CSS3D transform, fixed paper dimensions, and visibility. Lost 3D
   content can be navigated through Canvas/HTML while waiting for restoration.
6. **Invisible rendering work.** Reading mode suspended controls but continued
   the city/room's three render passes. It now suspends those passes and resumes
   them on entry/replay. Draw counters remain unchanged during the tested hidden
   interval. Resize guards compare renderer dimensions, not CSS dimensions; mobile
   folder DPR is capped at 1.25. Teardown releases owned material textures, and the
   original animation clock/timings are retained.

## Responsive and accessibility details

- Container-based 3D placement; fluid CSS spacing/type; existing Grid/Flex page
  layouts retained. Desktop scene poses and typography are not redesigned.
- Stable viewport sizing with `vh` fallbacks, visual-viewport page sizing for
  browser/keyboard changes, viewport-fit cover, and safe-area padding.
- Touch-sized controls, 16px form inputs to avoid automatic iOS focus zoom,
  pinch-zoom permission, and separate native archive scrolling/custom city drag.
- Open menus make both archive and chapter content inert. An open compact preview
  blocks accidental background folder taps. Reduced motion remains supported.
- No backend, authorization policy, database record, uploaded model, or email
  configuration was changed. API/browser regression tests use fixtures, not new
  hosted submissions or emails.

## Verification

Chromium 158 and Playwright WebKit 27.2 ran on Windows, with emulated viewport sizes:
320, 360, 375, 390, 393, 414, 430, 768, 1024, 1280, and 1440 pixels. Heights include
740, 844, and 900; additional orientation/toolbar cases include 844 × 390,
740 × 360, 1024 × 600, and 390 × 650. The main matrix sweeps use reduced motion;
normal motion is exercised by rapid intent/back checks and the separate full
folder-navigation and monitor-handoff regressions.

Passed checks:

- Both browser matrices: all chapter/About/Contact destinations, both themes,
  preview readability/targets, no horizontal overflow, admin inbox widths,
  rapid intent, back navigation, and simulated context-loss fallback.
- WebKit also checked the legacy Reflection route at 320/390/1440 and landscape
  folder previews. The existing admin browser checks cover reflection editing.
- Dedicated loss → Canvas → restored WebGL tests at 390 and 1440 in both engines,
  including readable restored paper and hidden room/city draw-counter stability.
- Deferred-model checks in both engines: reading stays visible until the queued
  3D request can run after actual renderer readiness.
- Seven unit suites, existing folder/zoom/queue/Canvas checks, full folder-page
  transition regression, monitor handoff/reversal, full welcome/city/room smoke,
  Contact/inbox browser checks, Supabase admin browser checks, and backend
  Supabase/Contact security contracts and Contact SQL/RLS persistence tests.
- Production build: 93 modules; the existing large-chunk warning remains.
- Production security browser checks: CSP/headers, injection and external-connection
  blocking, private paths, WebGL, themes, mobile navigation and reload passed.
- Repository/history/staged audit: no findings.

One development matrix was invalidated by a source hot reload; it was rerun with
source frozen. No screenshot timeouts were raised and no assertions were skipped.

Evidence is in ignored `artifacts/mobile-adaptive/`, including `before-*`,
`after-*`, engine screenshots/results, and `summary.json`. Other regression
captures retain their existing `artifacts/folders`, `folder-navigation`, `smoke`,
`live-monitor`, `contact`, and `supabase-admin` destinations.

Run the matrix/recovery tests with `npm run test:adaptive`. To use WebKit in
PowerShell after installing its matching Playwright binary:

```powershell
$env:E2E_ENGINE='webkit'
npm.cmd run test:adaptive
Remove-Item Env:E2E_ENGINE
```

## Changed files

Application: `src/App.jsx`, `src/pages/HomePage.jsx`,
`src/components/archive/FolderNavigation.jsx`, `src/navigation/folder-navigation.js`,
`src/three/archive-layout.js`, `src/three/folder-scene.js`, `src/three/experience.js`,
`src/styles/folders.css`, `src/styles/mobile-adaptive.css`, and `index.html`.
Tests/workflow: `tests/unit/archive-layout.test.mjs`,
`tests/e2e/mobile-adaptive.test.mjs`, `tests/e2e/mobile-recovery.test.mjs`,
`tests/run.mjs`, and `package.json`. No application dependency was added.

## Remaining real-device acceptance

After an authorized LAN/staging test is available, check iPhone 12 Safari and
Messenger separately, recording iOS and Messenger versions. Test toolbar collapse,
notches in both orientations, keyboard/form focus, pinch zoom, scrolling to the
last folder and back, rapid taps, reading/3D changes, app background/resume, all
labels throughout opening/closing, and a long project/reflection. Inspect a new
recording frame by frame for transient blank frames and label damage. Emulation
does not establish iOS GPU-driver behavior or physical touch/thermal performance.

No commit, push, frontend deployment, or purchase was performed.
