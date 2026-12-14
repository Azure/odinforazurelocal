# AI Findings and Dependabot Remediation Plan

Plan date: 2026-12-14.

## Scope and current state

Planning only. The maintainer authorized committing and pushing this document
on `Release`. No application fixes, release-number changes, dependency updates,
or PR changes are authorized by this planning task.

The nine supplied AI findings match the current code paths:

- `css/style.css`: selected option cards override the earlier keyboard-focus
  shadow while the focus rule disables the outline.
- `docs/outbound-connectivity/styles.css`: image actions appear only on hover;
  the later embedded-sidebar rule overrides the mobile `height: auto`.
- `report/pptx-export.js`: sizing notes paginate every 24 bullets regardless of
  wrapping; other custom extractors truncate at 24 bullets, including workloads;
  advisory runs use `B45309` on the dark presentation card.
- `scripts/smoke-test-pptx.js`: sizing-note checks require three slides and the
  final note, but do not verify every intermediate recommendation.
- `sizer/index.html`: the MIME-sniffing meta element is ineffective, and all
  three symbol-only modal close buttons lack descriptive accessible names.

`Release` already contains current `origin/main` and is seven commits ahead
at planning time. The existing release-review hardening plan contains related
keyboard-focus and PDF validation decisions; preserve those fixes. The completed
AI quality fast-follow plan describes earlier, separate findings.

Two Dependabot alerts and three dependency PRs also need consolidation, following
the existing CI tooling consolidation plan. The findings and PR states below
were checked on 2026-12-14; refresh them before implementation.

## Proposed changes

### 1. Selected-card keyboard focus

- Add a distinct focus outline that survives selection and specialized card
  styles, using existing theme variables rather than the suggested hardcoded
  white and blue values.
- Preserve selection borders, checkmarks, disabled states, pointer behavior,
  and existing ARB-specific focus behavior.
- Verify selected and unselected cards through actual Tab navigation in light
  and dark themes. Check outline contrast, clipping, and Enter/Space activation
  at phone, tablet, and desktop sizes.

### 2. Outbound guide keyboard actions and embedded layout

- Reveal image actions on `.diagram-container:focus-within` as well as hover.
  Keep the existing controls, focusability, and pointer interaction unchanged.
- Restrict the iframe-specific full-height sidebar to the existing desktop
  fixed layout; preserve content-driven sidebar height at widths up to 768px.
  Prefer the smallest media-query adjustment over redundant overrides.
- Test standalone and actual embedded guide layouts at 375, 768, 769, and
  1440px widths. Keyboard-focus each image action without hovering; verify
  visibility, activation, focus departure, and unchanged hover behavior.
- Confirm mobile content follows navigation without viewport-sized blank
  space, while desktop navigation remains fixed and correctly sized.

### 3. Lossless, height-aware PowerPoint pagination

- Replace count-only sizing-note pagination with a content-height budget based
  on the actual text-box width/height, font size, indentation, line spacing,
  paragraph spacing, and margins. Use browser text measurement with a
  conservative allowance for PowerPoint font/layout differences; validate the
  estimate in a native viewer before accepting its fit guarantee.
- Account for explicit line breaks, blank lines, long unbroken tokens, and
  mixed bold runs. Split an individual oversized note into bounded continuation
  paragraphs without dropping, duplicating, or reordering text.
- Preserve bullet objects, levels, rich-text runs, XML escaping, and hyperlink
  relationship IDs when splitting. The proposed `String(bullet)` patch would
  stringify the existing objects and lose their content and styling; do not
  adopt it. Links are relationship definitions, not a positional bullet array.
- Preserve the existing 2,000-character per-note normalization contract; do
  not introduce additional truncation or silently shrink text to unreadability.
- Paginate workload content instead of taking its first 24 bullets. Keep each
  workload headline, GPU pools/type, and subtotal together where it fits;
  explicitly continue an oversized workload across pages when necessary.
  Preserve cluster totals once and retain workload order.
- Share pagination only where needed for notes and workloads. Audit affected
  custom-section dispatch so removal of the shared truncation cannot overflow
  footer-diagram, picture-card, S2D, or other custom sections. Preserve those
  layouts and existing continuation behavior; do not apply text-only geometry
  to narrower picture slides or repeat diagrams and extra shapes blindly.
- Keep export browser-only, offline-capable, and dependency-free beyond the
  existing vendored bundle. Preserve report bridges and section order.

### 4. Advisory contrast and preservation checks

- Calculate advisory text contrast against the actual presentation card
  background and select an existing suitable presentation color, or a minimal
  exporter-owned color constant if necessary. The deck has its own dark theme;
  CSS custom-property references cannot be embedded as OOXML color values.
- Require at least 4.5:1 for the 9pt advisory text. Treat `F59E0B` as a candidate
  to measure, not an automatically accepted patch.
- Derive expected notes from the complete synthetic seed fixture, rather than
  a separate three-item list. Extract OOXML text with entity decoding and check
  every note in order, including content split across paragraphs/slides.
- Add focused cases for many short notes, 24 long/multiline notes, one maximum-
  length note, long tokens, rich advisory runs, and XML-special characters.
- Seed enough mixed/GPU workloads to exceed 24 bullets; verify every workload,
  pool, GPU type, subtotal, and total survives export in the correct order.
- Assert page-fit budgets and continuation behavior, not an invariant of three
  sizing-note slides. Keep existing package, source, hyperlink, diagram,
  metadata, and GPU checks. Add a negative case showing a missing middle note
  fails the preservation assertion.

### 5. Sizer metadata and accessible close buttons

- Remove only the ineffective `X-Content-Type-Options` meta element.
- Add contextual accessible names to workload, region-picker, and Autonomous
  Cloud Endpoint close buttons. Preserve their existing handlers, focus trap,
  Escape behavior, and focus return.
- Verify each button's accessible name and keyboard activation through the
  rendered dialogs, including opening and closing each dialog again.
- Treat real `X-Content-Type-Options: nosniff` delivery as a separate hosting
  requirement. A planning-time HEAD request to the published Sizer returned
  no such header. Standard GitHub Pages does not expose repository-level
  arbitrary response-header configuration; do not add a misleading config
  file or claim removing the meta element enables protection.
- Document that host owners must configure and verify the actual HTTP header
  where hosting supports it. Any proxy, CDN, or hosting migration requires
  explicit approval and is outside this code-fix scope.

### 6. Dependabot alerts and dependency PRs

#### Verified findings

- [Alert 52](https://github.com/Azure/odinforazurelocal/security/dependabot/52):
  low-severity minimatch matcher-cache poisoning, GHSA-3924-r96c-gp9w.
  Both `main` and `Release` resolve HTML Validate's nested minimatch to
  vulnerable `11.0.8`; the first patched version is `11.0.10`.
  [PR 330](https://github.com/Azure/odinforazurelocal/pull/330) supplies that
  lockfile-only update. Its checks pass, but its branch is behind `main`.
- [Alert 53](https://github.com/Azure/odinforazurelocal/security/dependabot/53):
  medium-severity glob ignore-rule bypass, GHSA-c6wh-w8c3-cv3g.
  GitHub flags legacy glob `7.2.3` in both branches. HTML Validate's separate
  glob installation is already patched at `14.0.6`; updating it again would
  not remove the legacy dependency path.
- [PR 339](https://github.com/Azure/odinforazurelocal/pull/339) removes legacy
  glob by upgrading ESLint from 8 to 10, but does not update HTML Validate's
  vulnerable minimatch. It therefore does not replace PR 330. Its green lint
  check is misleading: the workflow installs `eslint@8`, overriding the
  proposed version. Existing legacy ESLint configuration also needs migration.
- [PR 332](https://github.com/Azure/odinforazurelocal/pull/332) targets `Release`
  and updates the pinned CodeQL and setup-node actions. Its unit-test job
  fails on two PDF UI export cases and skips PPTX smoke. Do not treat its
  passing file-mode/HTTP counts as a successful complete run.

Both alerts concern transitive development dependencies. That limits the
published-site exposure but does not justify ignoring them or assuming the
affected build/tooling paths are safe.

#### Consolidation and implementation

1. Keep all work on `Release`. Refresh remote state, preserve contributors'
   work, and integrate `main` before implementation. If branches diverge,
   merge `origin/main` into `Release`; never rebase or force-push.
2. Apply PR 330's targeted minimatch fix first and regenerate the lockfile
   through npm, not manual JSON edits. Preserve unrelated dependency versions
   and confirm the nested HTML Validate copy is patched.
3. Trace the legacy glob path before choosing its replacement. Prefer a
   maintained compatible parent upgrade that removes the affected version.
   PR 339's ESLint 10 migration is the candidate, not an as-is merge.
   Do not force glob 14 under packages that require glob 7, or globally force
   minimatch 11 under incompatible legacy consumers.
4. If adopting ESLint 10, migrate browser and tooling configurations/ignores
   to flat config, preserving classic-script parsing, browser/Node scope,
   shared readonly globals, existing rules, and intended ignored files.
   Update consumers such as `scripts/generate-report-diagram-assets.js`;
   validate the normal lint command and that script's configuration-loading
   path without committing incidental regenerated assets.
5. Check the selected ESLint release and its dependencies against the declared
   Node minimum and CI runtimes. If they require a higher minimum, explicitly
   document and approve that compatibility change before raising it; do not
   let a passing latest-Node CI job hide broken minimum-version support.
6. Replace the lint job's `npm install eslint@8` with installation of committed
   dependencies using `npm ci`. Use lockfile-faithful installation in the
   affected test, export-smoke, and audit jobs too, so checks do not silently
   regenerate a different dependency graph. Any retained retries must fail
   after exhaustion. Confirm CI executes the declared ESLint version.
7. Carry PR 332's reviewed immutable action pins into `Release`, preserving
   existing action inputs and application/test runtime intent. Reproduce its
   PDF failures against current `Release` before attributing them to Actions:
   current unreleased work already includes a PDF empty-final-slice fix.
   Rerun the exact failing cases and complete UI/PPTX jobs on the combined head.
   Do not suppress failures or add broad retries to manufacture a pass.
8. Preserve every existing security override and audit-policy boundary.
   The picomatch exception expires at 2026-12-18 00:00 UTC; remove it if a
   patched path is available, otherwise leave expiry blocking as designed.
   Do not broaden/renew it or reinstate the removed nanoid exception.
9. Run a fresh clean install and all relevant checks on the combined graph.
   Inspect `npm ls` output for glob, minimatch, ESLint, and their parents;
   verify no affected copies for alerts 52/53 remain. Run `npm audit --json`
   to inspect these low/medium findings explicitly: the high-severity CI gate
   passing alone does not establish that either alert is fixed.
10. Keep the existing
    [Release PR 338](https://github.com/Azure/odinforazurelocal/pull/338)
    as the sole `Release` to `main` PR. Once each replacement is validated,
    update its description with dependency versions, action pins, resolved
    findings, test evidence, and outstanding blockers. Then comment on and
    close only the fully superseded Dependabot PRs, linking the replacement;
    do not close PR 339 until its glob remediation is actually included.
    Record changed PRs as artifacts when performing those future actions.
11. A human merges the fully checked `Release` PR. After publication/default-
    branch dependency scanning, verify alerts 52 and 53 close automatically.
    Do not dismiss them as fixed merely because local audit passes. If either
    remains open, inspect the default-branch dependency graph and scan status.

Direct Dependabot-to-`main` merges are not part of this plan. No additional
feature branches, parallel release PRs, automated merges, or auto-merge settings
are needed.

## Expected files touched during implementation

- `css/style.css`
- `docs/outbound-connectivity/styles.css`
- `report/pptx-export.js`
- `scripts/smoke-test-pptx.js`
- `scripts/ui-regressions.test.js` (extend existing real-control coverage)
- `sizer/index.html`
- `CONTRIBUTING.md` (hosting-header limitation and verification guidance)
- `package.json` and npm-generated `package-lock.json`
- `.github/workflows/test.yml` and `.github/workflows/codeql.yml`
- ESLint configuration/ignore files and
  `scripts/generate-report-diagram-assets.js`, as required by the selected
  migration; retain repository publication exclusions for development files
- `docs/module-planning/ci-tooling-consolidation-plan.md` (reconcile evidence
  and remaining work without rewriting historical outcomes)
- `CHANGELOG.md` (current `[Unreleased]` fixes)
- `README.md` and `js/changelog.js` (review/update current summaries, or record
  why either summary needs no change)
- This plan, with outcomes and outstanding manual checks

No schema, sizing-formula, payload-format, vendored-browser-library, or
application-version changes are expected. Development tooling dependencies
are in scope for the later implementation. Future release numbering remains
undecided.

## Validation and acceptance

During implementation, reproduce each defect before fixing it and add focused
regressions in the existing tests. Follow the relevant Designer and Sizer
real-UI skills for affected paths, including reciprocal handoff/report smoke
checks; a release candidate requires both complete matrices.

Run the following before push:

```powershell
npm run lint:js
npm run lint:html
npm run lint:css
npm run test:audit
npm run test:runner
node scripts/run-tests.js
npm run test:http
npm run test:ui
node scripts/smoke-test-pptx.js
npx playwright test --config=tools\playwright.config.js generate-disagg-fc-deck.spec.js
node scripts/check-npm-audit.js
node scripts/run-tests.js --check-release-history
git diff --check
```

For dependency implementation, also perform a clean `npm ci`, inspect
`npm ls eslint glob minimatch --all`, and review `npm audit --json` as described
above. Distinguish unresolved unrelated advisories from the two targeted
findings without weakening the repository's audit policy. Check the declared
minimum Node version and CI runtime compatibility, and wait for exact-head
PR checks, including PDF/UI and PPTX smoke, to finish successfully.

Inspect generated HCI and disaggregated decks in native PowerPoint for repair
warnings, clipping, pagination, readable advisory text, diagrams, and footers.
Include a stress deck with long notes and more than 24 workload bullets.
Report package/XML checks, automated layout estimates, real-control UI checks,
and native PowerPoint inspection separately. If PowerPoint is unavailable,
mark that check blocked and leave decks outside version control for review.

Record revision, scenario, viewport/theme, expected/observed results, test
counts, and console errors. Keep generated decks/videos and diagnostics out
of commits. Scan this plan for private information before staging.

## Implementation order and open decisions

1. Refresh branch/PR/advisory state and apply the focused minimatch update.
2. Complete the compatible glob/ESLint remediation and lockfile-faithful CI
   installation, then integrate the reviewed Actions pins and verify PDF cases.
3. Reproduce the nine AI findings and add focused failing regression cases.
4. Apply the isolated CSS and Sizer accessibility/metadata fixes.
5. Implement and validate lossless notes/workload pagination and contrast.
6. Run dependency checks, full gates, affected UI paths, export checks, and
   native-deck inspection.
7. Update release summaries and the existing Release PR, record evidence,
   and close only verified superseded dependency PRs.
8. A human performs the final PR merge; verify default-branch alert closure
   afterward.

Open decisions for implementation approval:

- Whether native PowerPoint is available for required visual acceptance.
- Whether a host owner can provide `nosniff`; otherwise retain that item as
  an explicitly documented hosting limitation, not a completed protection.
- Whether the selected maintained ESLint path requires an approved Node
  minimum change. Stop for that decision rather than silently raising it.

No application changes or implementation tests have been performed by this
planning task.
