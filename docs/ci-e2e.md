# Screenshot timeout investigation

Date: 2026-12-03. No commits, pushes, or remote workflow runs were initiated.

## Evidence and diagnosis

The failed `audit` job [143622165051](https://github.com/aisatcastillo235578-byte/Memoir/actions/runs/46926348514/job/143622165051) reached the mobile Day screenshot in `smoke.test.mjs` (previously line 116). Its screenshot call log explicitly says **fonts loaded** before the 30-second timeout. All preceding security/build steps passed. Failure diagnostics reported Day `1.000`, intro motion stopped, and `PAGE_ACTIVE` for `year-1`.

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
