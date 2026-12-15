# AI findings and Dependabot remediation

**15 December 2026 | Preparing 0.23.12 in #341; delivery pending**

## Implementation status

- Findings 1-9: application, documentation and test changes are in the
  `Release` worktree. The Sizer meta element was removed; actual `nosniff`
  delivery remains a separate hosting requirement, not a completed fix.
- [#330](https://github.com/Azure/odinforazurelocal/pull/330): clean installation
  resolved HTML Validate's nested minimatch to 11.0.10. The live audit no
  longer reported minimatch. Confirm alert 52 after default-branch scanning.
- [#332](https://github.com/Azure/odinforazurelocal/pull/332): applied the
  setup-node 7.2.0 and CodeQL 4.39.5 pins. CI installs from the lockfile and
  fails after exhausted retries. Both previously failing disaggregated PDF
  cases passed before and after the changes. Hosted CI passed at `f54d5d4`.
- [#339](https://github.com/Azure/odinforazurelocal/pull/339): deferred.
  Required package versions were unavailable locally. Retain the current
  ESLint configuration. The live audit still reports glob
  7.2.3 (alert 53); do not close this PR as superseded.

### Local validation

Baseline `ea0b6d6`, Node 26.13.0, npm 11.20.0. File mode passed 1,764/1,764;
HTTP 2,063/2,063; runner 12/12; audit policy 11/11; real-control UI 54/54.
HTML and CSS lint passed, JS lint had three existing warnings and no errors.
The live audit returned six moderate findings and no high or critical findings.
At `f54d5d4`, 13 Designer and 18 Sizer scenarios passed. Additional checks
found mobile overflow and a runtime mismatch (below). Manual GPU capacity
reductions retain explicit warnings; no policy change is planned here.

PowerPoint package and XML smoke checks passed, including all 50 long notes,
mixed workloads, FC and iSCSI. Native PowerPoint opened the 125-slide HCI
stress deck and 18-slide disaggregated FC deck. Text bounds fit all 110
Sizer workload and recommendation slides. Representative workload, advisory,
SAN and topology slides were visually inspected. The FC deck was generated
through real Designer controls on an isolated local server because the demo
port served a different build; the headed demo was not run.

Use the approved 0.23.12 application version for the accessibility and
PowerPoint fixes. Archive the 0.23.11 README summary, update the shared
version, changelog and both summaries, then check the rendered dialog and
release history. No export format or Sizer payload version changes.

## Pre-implementation baseline

[PR #338](https://github.com/Azure/odinforazurelocal/pull/338) merged the plan,
not its implementation. [PR #340](https://github.com/Azure/odinforazurelocal/pull/340)
added SAN planning and export coverage. At `ea0b6d6` on both `main` and
`Release`, all nine reported code patterns remain. This is a source review,
not a fresh UI or PowerPoint test run.

| Original findings | Evidence at the merged revision |
| --- | --- |
| Designer and outbound guide (1-3) | Selection still overrides focus, diagram actions still require hover, and the embedded sidebar still forces `100vh` on mobile. |
| Sizer (4-5) | All three symbol-only close buttons still lack explicit names, and the unsupported MIME meta element remains. |
| PowerPoint and smoke tests (6-9) | Notes still paginate by count, workloads are capped at 24 bullets, advisory labels still use `B45309`, and the test checks three slides and the final note rather than the full sequence. |
| Dependencies and CI | Alerts 52 and 53 and PRs #330, #332 and #339 remain open. Neither the dependency updates nor the workflow pins were incorporated. |

Deliver the remaining work through the next `Release` to `main` PR.
Keep sizing formulas, JSON contracts, offline operation and unrelated report
layouts unchanged. No application version bump is proposed.

## Decisions before implementation

| Decision | Recommendation | If unresolved |
| --- | --- | --- |
| Node.js support | Approve narrowing the supported range only after testing the proposed ESLint dependency graph. | Retain existing support. Evaluate another maintained parent upgrade or mark the glob fix blocked. |
| HTTP response headers | Identify whether the hosting owner can deliver `X-Content-Type-Options: nosniff`. | Document the hosting limitation. Do not claim the meta removal enables protection. |

These decisions need not delay independent fixes. Do not change hosting,
raise runtime requirements or dismiss alerts to get a passing result.

## 1. Establish a baseline

Refresh the branch, alerts and PR checks. Integrate `main` into `Release`
without rebasing or force-pushing. Keep the work in focused commits on
`Release`. No release PR was open at review time; recheck before opening one.

Before changing tooling, record the revision, Node/npm versions, dependency
tree, audit, lint, UI and PPTX smoke results. Reproduce the two PDF failures
from [the failing Actions job](https://github.com/Azure/odinforazurelocal/actions/runs/48623802296/job/149428922538)
on unchanged `Release`, which already includes an empty-final-slice fix.
Compare the same cases after each tooling change. Distinguish existing failures
from regressions; do not suppress failures or add blanket retries.

## 2. Consolidate dependencies and CI

Both alerts concern transitive development packages. Passing the high-severity
audit gate alone does not verify either fix. Follow the existing
[CI tooling policy](ci-tooling-consolidation-plan.md).

| Order | Current state | Action and acceptance |
| --- | --- | --- |
| 1. [#330](https://github.com/Azure/odinforazurelocal/pull/330) | [Alert 52](https://github.com/Azure/odinforazurelocal/security/dependabot/52), low: HTML Validate resolves minimatch 11.0.8. | Apply the targeted npm lockfile update to 11.0.10 or a compatible patched release. Verify the nested dependency, not just the root copy. |
| 2. [#332](https://github.com/Azure/odinforazurelocal/pull/332) | CodeQL and setup-node updates. Two PDF UI cases failed and PPTX smoke was skipped. | Review and carry over the immutable action pins without changing inputs or intended runtimes. Compare PDF results against baseline and require both full UI and PPTX jobs to finish. |
| 3. [#339](https://github.com/Azure/odinforazurelocal/pull/339) | [Alert 53](https://github.com/Azure/odinforazurelocal/security/dependabot/53), medium: ESLint's dependency tree includes glob 7.2.3. HTML Validate already uses glob 14.0.6. | Remove the legacy path through a compatible parent upgrade. Do not force glob 14 under glob 7 consumers. This PR leaves the vulnerable nested minimatch in place, so it does not replace #330. |

### When a Dependabot version is not yet available locally

If a Dependabot PR proposes a newly published npm version that has not yet
reached the local feed, an approved, temporary GitHub-hosted workflow can
verify the published SHA-512 `dist.integrity` value against the PR's lockfile.
Limit the check to the exact public package and version under review. Use no
secrets or write permissions, do not install or execute the package, and
remove the workflow after verification. Stop if the values differ.

Integrity metadata supports review only. It does not establish that a package
can be downloaded, installed or tested. Keep local feed settings unchanged.

### Development continuity during package availability delays

Before editing the manifest or lockfile, check availability of the proposed
direct and transitive package versions. If any are unavailable locally:

- Continue independent application fixes against the last validated dependency
  graph. Keep dependency migrations in separate commits on `Release`. Do not
  silently downgrade packages or relax security requirements.
- Use approved CI checks where available. Record the revision and lockfile
  tested in each environment. Results from the existing graph do not count
  toward the proposed migration, and CI results do not replace local checks.
- Recheck availability before resuming the migration. Once available, run
  `npm ci` locally against the proposed lockfile and repeat the full lint,
  regression and audit checks before marking the migration complete.

Record each required check for the #330 graph (excluding deferred #339) as **Passed**, **Failed**,
**Blocked** or **Not run**. Note the reason for any blocked check.

| Required check | Local | CI |
| --- | --- | --- |
| Package availability | Passed | Not run |
| Integrity verification | Passed | Not run |
| Clean installation | Passed | Not run |
| Lint and regression tests | Passed | Not run |
| Dependency audit (high/critical gate) | Passed | Not run |

### ESLint compatibility gate

PR #339 proposes ESLint 10.17.0, which requires `^20.19.0 || ^22.13.0 || >=24`.
The locked HTML Validate and stylish packages already require at least
22.16 on Node 22 and exclude Node 23. Strict installation failed on
22.12.0 and passed on 22.16.0. Set `engines.node` in the manifest and
lockfile to the approved `^22.16.0 || >=24`, document the developer impact,
and add a strict minimum-runtime job to `.github/workflows/test.yml` while
retaining the existing Node 22 checks. PR #339's original lint
job installed `eslint@8` over the declared dependency, so that green result
does not validate ESLint 10.

If adopting ESLint 10:

- Migrate browser and tooling configurations and ignores to flat config.
  Preserve classic-script parsing, browser/Node scopes, readonly globals,
  rules and file coverage. Verify the diagram asset generator's lint path
  without committing incidental generated assets.
- Update the repository map in `CONTRIBUTING.md`, developer guidance in
  `.github/copilot-instructions.md`, and `_config.yml` exclusions so the new
  top-level config is documented but not published.
- Test clean installation and lint at the approved minimum and on current
  Node 22 and 24 LTS. Confirm the executed ESLint version matches the lockfile.

For any chosen upgrade, use npm to regenerate `package-lock.json` from
`package.json` and inspect unrelated churn. Use `npm ci` in the affected
lint, test, export and audit jobs in `.github/workflows/test.yml`; fail after
exhausted retries. Keep CodeQL pins aligned in `.github/workflows/codeql.yml`.
Preserve existing dependency floors and audit policy.

**Audit gate (15 December):** GitHub withdrew the picomatch advisory
[GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf)
on 18 November as not a security issue. Removed the exception from
`scripts/check-npm-audit.js` and updated contributor guidance. The revised
policy tests passed 9/9, including rejection of the formerly exempt finding.
The live audit reported no high or critical advisories.
No dependency update is needed. Do not reinstate the nanoid exception.

## 3. Fix keyboard access, embedded layout and Sizer metadata

Release validation found a 398px Sizer document at 375px. Cover the
Workload Scenarios actions in `scripts/ui-regressions.test.js`, restore
wrapping in `sizer/sizer.css` on mobile, and verify both themes and the
desktop layout before updating the 0.23.12 release notes.

CI follow-up: avoid animating workload tile widths and navigation dimensions
during resize and fit the final control at 320px. Check first-frame page bounds,
then verify the edit dialog closes and reopens before keyboard submission.

The hosted 320px screenshot showed populated statistics extending to 336px.
Exercise synthetic counters through the real stats bar, stack narrow Sizer
statistics, and remove `needs: test` from the standalone PowerPoint job so
an unrelated UI failure cannot suppress its result.

At 1280px the hosted browser wrapped desktop navigation labels beyond the
56px bar. Check every Sizer navigation control against the bar at tablet and
desktop widths, reduce horizontal spacing, and switch to compact navigation
before labels wrap. Keep the full opt-out visibility assertion.

PR #341 review: update the UI regression for the current and previous
release entries, restore focus by workload ID after saving an edit, and
budget a compact workload label on continuation slides. Verify with the
real Sizer controls and an oversized GPU workload in the PowerPoint smoke test.

Reproduce each behavior on rendered pages and extend
`scripts/ui-regressions.test.js` before applying the fixes.

| Finding | Change | Acceptance |
| --- | --- | --- |
| 1. Selected option cards lose focus styling | In `css/style.css`, use a theme-aware offset outline independent of selection shadows. | With the pointer stationary, Tab to selected and unselected cards. Require a visible difference from selection alone, at least 3:1 contrast against adjacent colors, no clipping, and working Enter/Space. Preserve disabled and ARB-specific styles. |
| 2. Diagram actions appear only on hover | In `docs/outbound-connectivity/styles.css`, reveal actions on `:focus-within` as well. If approved, label both buttons in `docs/outbound-connectivity/script.js`. | Tab through both controls without hovering. Verify names, visibility, activation, focus departure, pointer hover and discovery on touch devices. |
| 3. Embedded navigation fills the mobile viewport | In the same stylesheet, apply the iframe-specific full height only to the fixed desktop sidebar. | At 768px and below, content follows the actual navigation height. At 769px and above, desktop navigation remains fixed and full height. Test the iframe's own viewport, not just its parent. |
| 4. Sizer close buttons announce only a symbol | In `sizer/index.html`, name the workload, region picker and Autonomous Cloud Endpoint close buttons. | Check computed names, Tab order, keyboard activation, Escape, focus return and reopening each dialog. |
| 5. Ineffective MIME meta element | Remove the unsupported meta element from `sizer/index.html`. Document host-side header verification in `CONTRIBUTING.md`. | Check the actual deployed response separately. The published Sizer response lacked the header at review time; standard GitHub Pages provides no repository-level custom header setting. |

Use light and dark themes, phone and desktop layouts, and Windows forced
colors for focus checks. Exercise the standalone and embedded guide at 375,
768, 769 and 1440 CSS pixels. Record any remaining touch-only issue separately.

## 4. Preserve PowerPoint content and readability

Limit changes in `report/pptx-export.js` to Sizer notes and workloads. Route
both through height-aware pagination **before** the generic 24-bullet limit.
The SAN Deployment section added in 0.23.11 also uses `paginateBullets: true`.
Do not use that flag alone to select the new behavior. Preserve SAN pagination
and font sizing, other diagram layouts, S2D slides and existing continuation
rules. Keep the exporter browser-only and offline-capable.

### Finding 6: Sizing notes overflow the card

Measure wrapping against the 12.05 by 5.2 inch text box, accounting for
insets, indentation, font size and weight, 110% line spacing and paragraph
spacing. Allow for native font differences. A fixed character count cannot
establish fit.

Preserve all normalized handoff notes (up to 50 of 2,000 characters each).
Respect explicit breaks and blank lines. Split oversized notes at word
boundaries where possible, with a Unicode-safe fallback for unbroken tokens.
Every split must consume content. Preserve structured runs, bullet levels,
XML escaping and any hyperlink relationships by ID, not bullet position.
Never stringify bullet objects, silently truncate, or shrink text to fit.

### Finding 7: Workload details disappear after bullet 24

Keep each headline, GPU pools, GPU type and subtotal together if the group
fits on a fresh page. Split only oversized groups, retaining workload context
on continuation slides. Show cluster totals once. Avoid orphaned headings,
detached subtotals and empty slides. With no Sizer data, omit both sections.

### Finding 8: Advisory labels lack contrast

Use `F59E0B` for the 9pt advisory label on the `1A1A24` card. Measured
contrast improves from **3.44:1** with `B45309` to **8.03:1**. Check the
actual advisory runs for bold styling and at least 4.5:1 contrast, including
advisories split across slides. Do not count color occurrences deck-wide.

### Finding 9: Smoke checks miss lost recommendations

In `scripts/smoke-test-pptx.js`, resolve presentation order through slide IDs
and relationships, not ZIP enumeration. Reject malformed XML or missing
relationships. Extract decoded body paragraphs, runs and breaks without
titles or footers. Reassemble continuations without losing spaces or
inserting them into split tokens.

Compare the complete ordered sequence with the normalized synthetic fixture,
including repeated notes and occurrence counts. Verify a missing middle note,
duplicate or reordered pair fails. Check every workload and subtotal, not
just a matching GPU string anywhere in the deck.

| Fixture | Required result |
| --- | --- |
| 23, 24 and 25 short bullets; exact fit and just over height | Page boundaries follow available space, not a fixed slide count. |
| 24 multiline notes; one 2,000-character note with many breaks; 50 maximum-length notes | No clipping or lost content. Include blank lines, long tokens, Unicode, XML-special characters and styled advisories. |
| Mixed workloads with long names and multiple GPU pools exceeding 24 bullets | All groups, totals and details survive in order, including the last workload. |
| HCI and disaggregated decks, with and without Sizer data | Preserve section order, metadata, sources, diagrams, hyperlinks and footers. |
| SAN Deployment with FC and iSCSI | Retain the existing SAN report checks and verify that notes/workload pagination does not change SAN rows, sizing or continuation slides. |

The static `paginateBullets: true` guard in `scripts/run-tests.js` can now
match SAN even if notes lose pagination. Check notes and workloads independently
in the generated deck. Package and text checks cannot prove visual fit.

## 5. Validate and deliver

1. Record the user-visible fixes under `0.23.12` above
   the published 0.23.11 entry in `CHANGELOG.md`. Review `README.md` and
   `js/changelog.js` for user-visible fixes; document any unchanged summary.
   Check rendered What's New and keep historical entries intact.
2. On a clean install, verify the resolved tree excludes affected versions for
   GHSA-3924-r96c-gp9w and GHSA-c6wh-w8c3-cv3g. Inspect low and medium results
   explicitly as well as running the repository audit gate.

```powershell
npm ci
npm ls eslint glob minimatch --all
npm audit --json
npm run test:audit
node scripts/check-npm-audit.js
npm run lint:js
npm run lint:html
npm run lint:css
npm run test:runner
node scripts/run-tests.js --check-release-history
node scripts/run-tests.js
npm run test:http
npm run test:ui
node scripts/smoke-test-pptx.js
npx playwright test --config=tools\playwright.config.js generate-disagg-fc-deck.spec.js
git diff --check
```

3. Exercise affected Designer and Sizer real-control paths, inverse transitions
   and reciprocal handoff through report export. Run both complete matrices
   before release. Record revision, scenario, viewport, theme, counts, errors
   and remaining blockers. Report file, HTTP and UI results separately.
4. Inspect HCI, disaggregated and stress decks in native PowerPoint for repair
   prompts, clipping, readability and layout. Report package generation,
   XML/content checks and native inspection separately. Keep generated decks,
   videos and diagnostics out of commits.
5. Open or update the single `Release` to `main` PR with scope, versions,
   action pins and evidence for each numbered finding. Identify any deferred
   items and leave this plan active until the fixes ship. Wait for exact-head
   checks, including UI/PDF and PPTX smoke.
   Link the replacement before closing only fully superseded Dependabot PRs.
   Do not merge dependency PRs directly into `main`.
6. A human merges the approved Release PR. After default-branch scanning,
   verify both Dependabot alerts close. Investigate any remaining dependency
   path rather than dismissing alerts on the strength of local tests.
