# Linux pickup deadline investigation

Run 47637676711 / job 146044522537 failed at smoke.test.mjs:66 waiting for
the First Year preview. The preceding five screenshot captures took 25–29
seconds each. The retained failure artifact reports loaded fonts, no WebGL
context events, visible world/archive canvases, only 17 submitted archive frames,
and `NavigationDeadline: Navigation stalled: pickup` followed by recovery to Home.
The screenshot failure was diagnostic; the original assertion was pickup readiness.

The presentation clock limited each non-sunrise tick to 100 ms. A renderer
delivering sparse frames therefore stretched the nominal mechanical duration.
The pickup guard also observed only the high-level phase and paper transform:
the trolley/cable can be moving before either changes, producing a false stall.
The original artifact does not identify a Chromium driver defect or retain the
exact intermediate trolley pose. No font/context-loss explanation is supported.

A deterministic test on the original implementation advances foreground time
by 2.5 seconds across three ticks: a two-second sequence reaches only 0.3 seconds
(value 3 instead of 20), reproducing the duration drift independently of GPU speed.

The targeted fix opts folder mechanical timelines into elapsed foreground time,
using the existing sunrise clock policy. Shared-paper UI tweens retain their
existing bounded stall-smoothing contract. Normal frame
timing, easing, models and endpoints are unchanged. Hidden tabs still suspend;
visibility changes reset the clock. Pickup state now exposes actual timeline
progress to the existing deadline guard, and canvas diagnostics retain its phase
and time. No timeout, shader quality, screenshot or assertion was disabled.

Regression coverage includes sparse timeline callback ordering, hidden-tab
suspension and cancellation, plus a real WebGL folder pickup/open/return driven
by sparse ticks. The browser fixture resolves the exact Vite-versioned GSAP
module to exercise the application's ticker, rather than a second ticker instance.
Existing smoke, folder navigation and WebKit chapter-entry checks cover normal
interaction, reversal and visible content. Remote Linux CI remains the authority
for confirming the patched runner behavior; local tests are Windows emulation.

Follow-up Linux run 47640105170 passed the entire smoke and folder suites, proving
the pickup deadline was resolved. It caught a real continuity regression: a sparse
elapsed-time tick could skip the partially opened cover entirely. The clock now
retains an explicit printed-interior presentation landmark during opening.
Shared-paper transitions retain their existing intermediate-frame smoothing.
These require a meaningful frame,
not a delay or a larger timeout; subsequent ticks continue elapsed-time progress.
The sparse real-WebGL test now asserts an actually visible intermediate cover
pose, and the unit test verifies both directions of the paper transition.
