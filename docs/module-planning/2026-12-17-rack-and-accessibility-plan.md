# ODIN 0.23.13

The 0.23.12 baseline has twelve findings covering ARM, the outbound guide,
NUnit diagnostics and the Sizer rack scene. No payload or sizing changes.

1. Bind the eleven labels in `arm/arm.html` and remove the ineffective MIME
   meta element. Keep the existing HTTP hosting guidance.
2. In `docs/outbound-connectivity/`, fix Copy visibility, standalone versus
   embedded menu placement, lightbox focus and print styling.
3. In `sizer/rack3d.js`, release owned resources, mirror rotated uplinks,
   respect per-rack switch counts, start at U1 and count actual occupied units.
4. Correct NUnit escaping in `scripts/run-tests.js`, pin test-reporter 3.3.1
   in the test workflow (#342), and update version and release summaries.
5. Add focused regressions, exercise rendered controls, and run release gates.

No open product questions. The ESLint migration (#339) remains separate.
