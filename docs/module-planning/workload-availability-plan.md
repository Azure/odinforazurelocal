# Workload availability refresh

## Current state

Sizer labels four workload families as Preview. Reference architectures also
badge Foundry Local and GitHub Enterprise Local and export outdated GitHub notes.
Historical release notes correctly describe their availability when introduced.

## Proposed change and verified sources

Status reviewed on 2026-12-03:

- [Microsoft Ignite announcement](https://techcommunity.microsoft.com/blog/azurearcblog/whats-new-with-sovereign-private-cloud-at-microsoft-ignite-2026/4573886):
  Foundry Local on Azure Local and GitHub Enterprise Local are GA.
- [Agentic Retrieval release notes](https://learn.microsoft.com/azure/azure-arc/agents-tools-foundry-local/release-notes#november-2026):
  core ingestion/retrieval is GA; Agent Service, managed knowledge-base connections,
  SQL knowledge sources and disconnected operations remain preview.
  The older AI workloads overview still calls the platform preview; prefer the
  newer, product-specific release notes.
- [Video Indexer release notes](https://learn.microsoft.com/azure/azure-video-indexer/arc/release-notes#march-2025):
  Arc video/audio indexing is GA. Its current overview still requires gated
  subscription approval; approval is not a preview status.
- [Foundry overview](https://learn.microsoft.com/azure/azure-sovereign-clouds/private/foundry-local/what-is-foundry-local-on-azure-local):
  guardrails and ARM64 workload support remain preview.
- [GitHub Enterprise Local overview](https://aka.ms/GHEL):
  explicitly identifies general availability.

Remove blanket badges, update dialog guidance and obsolete onboarding links,
and propagate reference-architecture notes into existing PowerPoint generation.
Retain scoped preview caveats, unrelated preview labels and historical notes.
Do not change sizing, workload IDs, payloads or application version.

## Files touched

- `sizer/index.html`, `sizer/sizer.js`, `sizer/sizer.css`
- `docs/reference-architectures/script.js`
- `scripts/ui-regressions.test.js`
- `README.md`, `CHANGELOG.md`, `js/changelog.js`

## Open questions resolved

- This is not a publication request. Record changes as Unreleased; preserve the
  shipped 0.23.09 summary and version. The next publication adopts CalVer.
- GA does not apply to every feature of a workload family. Keep the Agent Service
  preview visible in Combined/Agentic mode options without altering their values.
- No schema changes are needed because the export shape and enum values stay intact.

## Implementation order

1. Confirm linked product status and audit active labels.
2. Update cards, dialogs and reference-architecture content.
3. Add focused real-control tests for status, Add/Edit/Delete and export notes.
4. Validate responsive themes, What's New, automated gates and privacy.

## Validation evidence

- Release worktree, 2026-12-03: JS/HTML/CSS lint and whitespace/privacy checks
  passed. Additional reference-architecture ESLint has zero errors and existing
  legacy `var` warnings.
- File-mode suite: 1729/1729 passed. HTTP integration: 2013/2013 passed.
  Runner self-tests: 12/12 passed.
- Focused real-control regressions: 2/2 passed. Exercise all four workload
  Add/Edit/Delete paths, scoped caveats, Agentic mode inverse transitions,
  reference-purpose keyboard/inverse transitions, and actual PowerPoint XML.
- Workload dialogs: 375, 768 and 1280 px in both site themes, with no horizontal
  overflow. Reference cards: the same widths; diagram light/dark toggle covered.
- Integrated localhost browser: four default workload recommendations remained
  coherent (Foundry 2 nodes, Agentic 4, Video Indexer 2, GitHub 2); phone-width
  GitHub dialog and Designer What's New keyboard/Escape checks passed.
  Reference cards and guidance show GA with scoped preview caveats.
- Release follow-up: share the standalone documentation theme with Outbound
  Connectivity to repair the missing navbar handler. Verify both page themes,
  keyboard activation, persistence, independent diagram colors, and export.
- Full release matrices and native PowerPoint application review were not run:
  this change is not a release publication or a PowerPoint layout change.
- Product-link audit: checked 38 unique external links across all seven Sizer
  workload dialogs and all Foundry sizing-guide pages. All HTTP requests returned
  200 and all named section anchors existed, but one Foundry short link redirected
  to sign-in. Replaced it with the verified public multi-node/vLLM article URL.
- Expanded published-site audit completed after the user's scope clarification:
  160 public files, 457 unique URLs and 185 fragments; 455 public destinations
  passed, zero confirmed broken links remain, and the two reachable Azure Portal
  destinations intentionally require authentication. Corrected release-history
  links without changing their historical descriptions or dates.
- Final combined validation with ARB headroom: 1733/1733 file-mode tests,
  2017/2017 HTTP integration tests, 36/36 real-control UI tests and 12/12 runner
  tests passed, plus JS/HTML/CSS lint and PowerPoint package smoke.
  Both changes remain in the same Unreleased entry.

## PR #329 CI follow-up

The published-date correction leaves a UI assertion expecting `Unreleased`.
Saved light-theme reloads can also cancel the navbar's initial dark-logo request
when the documentation theme replaces it.

- Update the assertion to check the latest release's published date.
- Initialize the two Knowledge documentation navbars with the saved-theme logo;
  leave the other tools' existing navbar behavior unchanged.
- Delay logo requests in the existing architecture regression to reproduce the
  cancellation reliably. Retain all network-error checks and record failure
  reasons in diagnostics.
- Touch `js/nav.js`, `scripts/ui-regressions.test.js`, the three release-note
  surfaces, and this plan. No version or payload changes.
- Run the focused cases, full UI suite, file/HTTP suites, runner checks and lint;
  update the existing PR. No open design questions.

### CI follow-up validation

- The delayed-image reproduction reported `net::ERR_ABORTED` for the dark logo
  during a saved light-theme reload. The same reproduction reports zero failed
  requests after the fix; no network-error checks were relaxed.
- The new startup-logo assertion fails against the old navbar and passes after
  the fix. Both originally failing UI cases pass together.
- Complete real-control suite: 37/37 passed, including all PDF cases. The
  architecture case covers both themes at 375, 768 and 1280 px, keyboard
  activation, saved-theme reload, cross-page navigation and PowerPoint content.
- File-mode: 1733/1733; HTTP integration: 2017/2017; runner: 12/12;
  audit policy: 11/11. Live dependency audit and PowerPoint package smoke pass.
- JS/HTML/CSS lint and whitespace checks pass; JS has three existing warnings.
  Integrated localhost checks confirm saved light-theme logos, the inverse dark
  transition, and the rendered date/summary with Escape/focus restoration.
- These are affected-path and full automated-suite checks, not a claim that the
  complete manual release matrices or native PowerPoint review were repeated.
