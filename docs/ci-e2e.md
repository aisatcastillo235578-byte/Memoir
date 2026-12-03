# Screenshot timeout investigation

Date: 2026-12-03. No commits, pushes, or remote workflow runs were initiated.

## Follow-up: Linux run 47058835871

This section supersedes the RAF-fence mitigation described in the historical investigation below. Work is on `fix/ci-reliability`; no commits, pushes, or remote workflow runs were initiated during this follow-up.

### New evidence

Inspected the actual [job 144088906304](https://github.com/aisatcastillo235578-byte/Memoir/actions/runs/47058835871/job/144088906304) at commit `3d045f5` and downloaded [browser-diagnostics artifact 15697330992](https://github.com/aisatcastillo235578-byte/Memoir/actions/runs/47058835871/artifacts/15697330992). The downloaded ZIP matches GitHub's SHA-256 digest `acf088449dd8a9eff61f0386ea70d0332e1086e6fda4a905c2fbf560fec3cf01`. Local evidence is retained under ignored `artifacts/ci-47058835871/`.

- Linux used matching Chromium 159 and actual DPR 0.5. All security/unit/build checks, production browser security checks, and the lightweight capture regression passed.
- Mobile Night captured in 3,072 ms; the next mobile Day capture failed after 30,044 ms. The diagnostic retry failed after 5,015 ms. Both call logs reached **fonts loaded**. Theme was Day `1.000`, intro stopped, camera settled, and navigation `PAGE_ACTIVE` for `year-1`.
- The artifact's `capture-failure-3426.json` describes `failure.png`, not the original mobile Day image: the diagnostic retry overwrote the first failure's JSON. This evidence gap is fixed below.
- Source inspection confirms `archive-pages.css` makes the entire `.world` opacity zero when page reveal reaches 1, and the persistent archive also fades to zero. Nevertheless, `experience.js` submitted city, room, and entrance render passes every RAF. Daylight enables a 2048-by-2048 shadow map that updates while the surface is invisible.

### Diagnosis and correction

The confirmed defect is unnecessary WebGL submission on fully invisible surfaces during the four-second mobile theme transition. The previous fence only canceled future JavaScript RAF callbacks at capture time; it neither synchronized previously submitted GPU work nor addressed the hidden rendering that preceded capture. A global RAF freeze also changes Chromium frame delivery while capture is requesting a surface. The artifact cannot establish which compositor/GPU operation hung, so a specific driver defect or fence-induced deadlock remains unproven.

The fix addresses the confirmed rendering defect before capture:

- Added `src/three/render-visibility.js`: native `checkVisibility` with opacity/visibility checks and a compatible computed-style fallback. Fully transparent ancestors, hidden elements and detached surfaces do not draw. Every nonzero opacity, including partial fades, keeps rendering.
- World rendering skips only invisible WebGL passes. Mixers, traffic, camera state, theme tweens and monitor projection keep updating. Contexts, shaders and models remain allocated; the first visible frame uses current state.
- Folder geometry and CSS projection keep updating while invisible. WebGL draws resume on visibility restoration even if the folder was previously idle.
- Removed the test harness's RAF replacement, cancellation queue and capture pause. Native RAF stays active during screenshots. Fonts/paint readiness, the 30-second capture deadline, browser pinning and all security checks remain.
- Added render-state/frame-count diagnostics. Counters record render submissions, **not GPU completion**. Failure records have unique capture filenames, plus canvas visibility/bounds/context-event evidence and separate readiness/capture timings.
- Expanded regressions: native RAF during successful and rejected screenshot calls; visibility API and fallback; ancestor opacity zero versus partial opacity; detach/reveal; repeated real mobile Day/Night screenshots with unchanged hidden-canvas draw counters; and Home rendering resumed with the latest theme.

No styles, content, routes, models, animation clips, easing, theme durations, or security policies were changed. Only production draw scheduling for invisible surfaces changed.

### Follow-up verification

Final verification used Windows, matching Chromium 159.0.8154.6, SwiftShader and DPR 0.5:

| Check | Result |
| --- | --- |
| Capture regression | Passed: native RAF, visibility/fallback, errors propagate, both failure records retained |
| Smoke / repeated mobile themes | Passed, zero runtime errors; hidden submission counters unchanged |
| Mobile Day captures | 96 ms initial / 86 ms repeat; Night repeat 106 ms (individual local observations) |
| Folder geometry/responsive/fallback and folder navigation | Passed |
| Monitor / Home reveal / latest-theme rendering | Passed |
| Camera transitions and seven entrance captures | Passed |
| Sunrise / interrupted reversal / persistence | Passed |
| Production security browser checks | Passed, including CSP attack probes and no unexpected runtime requests |
| Unit suites | 5/5 passed |
| Secret / repository-history / staged / lockfile scans | Passed, no findings |
| npm audit --audit-level=low | 0 vulnerabilities |
| npm run build | Passed, 71 modules; existing >500 kB chunk warning remains |

The first full E2E run stopped at an existing camera test that recorded mobile width after only two RAFs. With changed render scheduling, that baseline could precede ResizeObserver/CSS3D settlement. The test now waits for the expected focused projection and stable camera/reader geometry before recording the baseline; its exact interrupted-zoom restoration assertion remains. The focused camera group then passed. All eight E2E files passed across the full and focused runs; the last run also rechecked the expanded capture regression and production security. No test was skipped or assertion removed. The exact new patch still requires an approved push and Linux CI run. This Windows workstation has no WSL/Linux runtime, so no patched-Linux pass is claimed.

References: [CSSOM View visibility checks](https://drafts.csswg.org/cssom-view/#dom-element-checkvisibility), [Playwright screenshot API](https://playwright.dev/docs/api/class-page#page-screenshot).

## Historical investigation of the first failure

The following sections document the earlier attempt in commit `3d045f5`, including its now-removed RAF fence and the tests available at that time.

## Evidence and diagnosis

The failed `audit` job [143622165051](https://github.com/aisatcastillo235578-byte/Memoir/actions/runs/46926348514/job/143622165051) reached the mobile Day screenshot in `smoke.test.mjs` (previously line 116). Its screenshot call log explicitly says  **fonts loaded** before the 30-second timeout. All preceding security/build steps passed. Failure diagnostics reported Day `1.000`, intro motion stopped, and `PAGE_ACTIVE` for `year-1`.

This confirms a timeout after font readiness, during screenshot capture, rather than a failed Day/navigation assertion or an unfinished font download. It does not identify a specific Chromium/GPU-driver defect: the original workflow did not retain browser traces or GPU diagnostics.

The relevant test weakness was treating animation metadata as sufficient screenshot readiness. The main scene continuously submits three WebGL render passes per animation frame, even behind a full-page chapter. Theme metadata is updated before rendering. With SwiftShader, screenshot capture competes with that work. Continuous software rendering is a likely contention mechanism, rather than a proven Linux driver bug. CSS-only animation disabling would not stop the Three.js/GSAP JavaScript loops.

The workflow also selected the runner image's moving system Chrome, instead of the Chromium revision supported by its installed Playwright. Browser versions and rendering options differed across suites. Two suites overrode the JavaScript DPR property without changing Chromium's actual device scale. These were reproducibility risks; the original log does not prove browser-version mismatch caused this incident.

## Changes

- `tests/helpers/browser.mjs` centralizes browser launch, actual render scale, paint readiness, and captures. CI uses Playwright-managed headless Chromium; local Windows/Linux Chrome and `CHROME_PATH` remain supported.
- Captures wait for font readiness and two animation frames, then temporarily fence JavaScript RAF submissions so Chromium can drain pending rendering work. The fence restores queued callbacks in `finally`, including on capture errors, and preserves cancellation. It operates only in the test browser during screenshots. Interaction assertions run with animations active. Mid-morph and sunrise snapshots avoid extra paint frames to preserve their sampled state.
- The screenshot limit stays at **30 seconds**. No GPU, WebGL, shadow, animation, console-error, or navigation checks were disabled. Diagnostic screenshots have a separate short budget and cannot replace the original test failure.
- Layout settling sleeps were replaced with stable camera/reader geometry or existing folder animation-state checks. Deliberate gesture pacing, idle observations, and stale-callback observation periods remain.
- All seven application suites and production security checks use the shared setup. Transition/entrance checks now set real browser context DPR. `E2E_DPR` applies consistently; `SMOKE_DPR` remains a fallback alias. All suites now default to actual DPR 0.5, matching the verified CI configuration.
- CI installs matching Chromium with Linux dependencies, keeps the sequential runner and every security step, requires the intended Vite port, and retains failure artifacts for seven days. Captures record durations and failed readiness/capture phases.
- `capture.test.mjs` tests delayed fonts, continuous WebGL rendering, RAF resumption after successful and failed captures, cancellation, and propagation of a real screenshot API error. The deliberately rejected API call is an expected assertion, not a skipped test.

The application source, styles, models, branding, routes, and animation logic were not edited.

## Local reproduction and verification

The original smoke test passed on Windows Chrome 158 with SwiftShader and DPR 0.5. Its mobile Day capture took 191 ms. Thus the exact Linux timeout did **not** reproduce locally in that configuration; these results are not evidence that the old workflow was reliable.

An additional Windows run at the original default DPR 1 passed every capture, including mobile Day (285 ms), but its saved-Day reload exceeded the existing 120-second readiness deadline. The failure capture also timed out after fonts loaded; diagnostics showed theme initialization completed but no camera render metadata yet. This reproduces software-rendering pressure during context/shader warmup on Windows, while not proving the identical Linux driver mechanism. The test-only default is now DPR 0.5 across suites, retaining the exact CSS viewport dimensions, scene geometry, shadows, and all assertions. Capture and model-readiness timeouts were not increased. Higher `E2E_DPR` values remain available for deliberate rendering stress tests.

The revised smoke test also passed on local Chrome 158; the mobile Day capture took 471 ms, including the helper's readiness work. The matching Chromium 159 run captured it in 544 ms. These are individual observations, not a performance benchmark.

Verification completed on Windows with SwiftShader and actual DPR 0.5:

| Check | Result |
| --- | --- |
| Original smoke, system Chrome 158 | Passed; Linux timeout not reproduced |
| Revised smoke, system Chrome 158 | Passed, zero runtime errors |
| Full E2E, matching Chromium 159 | 8/8 suites passed, including all seven original suites |
| Final capture-helper regression rerun | Passed |
| Production security browser checks, matching Chromium 159 | Passed, including enforced CSP attack probes |
| Unit checks | 5/5 suites passed |
| Workspace secret scan | Passed, no findings |
| Repository/history/staged/lockfile audit | Passed, no findings |
| npm audit --audit-level=low | Passed, 0 vulnerabilities |
| Production build | Passed, 70 modules; existing >500 kB chunk warning remains |
| Workflow YAML / patch whitespace | Parsed / passed |

The build needed normal filesystem access outside the agent sandbox for Vite/esbuild config resolution. Dependency auditing and the browser download needed network access. These were local sandbox restrictions, not application or CI failures.

This workstation has no installed WSL/Linux runtime. The changed Ubuntu workflow still needs a GitHub Actions run after the user approves committing/pushing. No claim is made that the patched Linux workflow has already passed.

## Running the same browser locally

```sh
node node_modules/playwright-core/cli.js install chromium --only-shell
```

Set `E2E_MANAGED_BROWSER=1`, `E2E_DPR=0.5`, and unset `CHROME_PATH`; then run `npm run test:e2e` with the Vite development server running. If a custom `PLAYWRIGHT_BROWSERS_PATH` was used for installation, set that same path for testing. Run `npm run build` before `npm run test:security`.

Inspect ignored `artifacts/e2e-captures.jsonl`, `capture-failure-*.json`, and suite screenshots after a failure. The intentionally invalid capture regression also produces a failure-phase record while its enclosing test passes. Browser versions are printed in test logs.

References: [Playwright browser/version installation](https://playwright.dev/docs/browsers), [screenshot API](https://playwright.dev/docs/api/class-page#page-screenshot).
