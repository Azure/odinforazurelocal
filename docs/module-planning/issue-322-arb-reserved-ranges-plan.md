# Issue #322 — ARB 1.8.0 Reserved IP Ranges

## Current state

- Azure Local 2610 new deployments ship Arc Resource Bridge (ARB) 1.8.0, which
  shrinks the ARB Kubernetes service CIDR from `10.96.0.0/12` to
  `10.96.0.0/24`. The pod CIDR stays `10.244.0.0/16`.
- Clusters created before 2610 keep `10.96.0.0/12`, even after updating. AKS on
  Azure Local still uses `10.96.0.0/12` (service) and `10.244.0.0/16` (default
  pod). The six-IP minimum management pool is unchanged.
- Source: [Reserved IP ranges to avoid](https://learn.microsoft.com/azure/azure-local/plan/cloud-deployment-network-considerations).
- The Designer always blocks `10.96.0.0/12` and `10.244.0.0/16`. The rules are
  duplicated with inconsistent wording in:
  - `js/script.js` — `validateInfraNetworkInputs()` (Infrastructure CIDR and IP
    pool). The CIDR is mandatory and node IPs, gateway and pool must sit inside
    it, so this check already covers nodes, cluster IP, ARB VM and gateway.
  - `js/dns.js` — DNS server check ("reserved AKS subnet").
  - `report/report.js` — Infra/DNS checks; `REF_ARB_IP_RANGES` links to the
    generic ARB page.
  - `index.html` — Step 15 help text and the proxy warning.
- Key constraint: if the infrastructure network sits anywhere in
  `10.96.0.0/12`, AKS can never run on that cluster (AKS nodes treat that range
  as their internal service network and cannot reliably reach the cluster IP,
  Arc Resource Bridge, DNS or proxy). Microsoft states the ranges do not change
  after deployment.
- AKS on Azure Local does not support a custom service CIDR: the
  [AKS IP address planning](https://learn.microsoft.com/azure/aks-hybrid-edge/local/hyperconverged/aks-hci-ip-address-planning)
  page states it is not supported, `az aksarc create` exposes only
  `--pod-cidr`, and the `provisionedClusterInstances` ARM `networkProfile` has
  no service-CIDR field. (A third-party blog showing `--service-cidr` conflicts
  with these official sources.) AKS in Azure and upstream kubeadm do allow it.

## Proposed change

Tiered, version-aware validation with a required deployment choice.

| Address band | Behavior |
|---|---|
| `10.96.0.0/24` or `10.244.0.0/16` | Always blocked. |
| Remainder of `10.96.0.0/12` (`10.96.1.0` – `10.111.255.255`) | Blocked until the user selects "New deployment on Azure Local 2610 or later" (AKS not used). |
| Anything else | Allowed (unchanged). |

The choice is not offered when:

- `state.sizerWorkloads` contains an AKS-hosted workload type (`aks`,
  `foundry`, `edgerag`, `videoindexer` — mirrors `isAksHostedWorkloadType()` in
  `sizer/sizer.js`); or
- `state.scenario === 'disconnected'` (ARB 1.8.0 is not documented for
  disconnected operations).

### UX — Step 15 Infrastructure Network

Shown only when the infrastructure CIDR/pool overlaps the relaxable band. An
amber-bordered `info-box caution` explains the consequences, then asks a
required question (`<fieldset>` + `<legend>` with a "Required" pill):

> **⚠ 10.100.0.0/24 is inside the Kubernetes service range (10.96.0.0/12)**
> New Azure Local 2610+ deployments (Arc Resource Bridge 1.8.0) reserve only
> 10.96.0.0/24 … However: AKS can't be used on this cluster; clusters created
> before 2610 still reserve 10.96.0.0/12; changing this later requires
> redeploying.
>
> **Which Azure Local deployment is this?** `REQUIRED`
> [ New deployment on Azure Local 2610 or later — AKS will not be used ]
> [ Created before 2610, or AKS will be used — choose another network ]
> *Select one option to continue.*

- Not chosen (`arbReservedRangeMode: null`): prompt visible, no red error,
  step incomplete, Report/ARM disabled.
- "New deployment on 2610 or later" (`new_2610_no_aks`): valid — "✓ Valid
  Range (N IPs) — allowed for new Azure Local 2610+ deployments without AKS".
- "Created before 2610, or AKS will be used" (`pre_2610_or_aks`): red error
  asking for a network outside `10.96.0.0/12`; the card stays selected so the
  user can change their answer.
- AKS workloads imported from Sizer or disconnected scenario: no cards; red
  error explains why.
- Moving the range out of the band hides the box; the stored choice is
  ignored while not applicable.
- Cards are native `<button type="button">` elements with `aria-pressed`
  (matching the machine-count chips); the prompt is the only live region.

### UX — DNS

- DNS servers in the relaxable band follow the single Step 15 choice. Unset or
  "before 2610 / AKS" shows an error pointing back to Step 15.

### UX — Configuration Report

- Separate checks for Arc Resource Bridge ranges and the AKS service range.
  The AKS check is a ⚠ row with "Step 15 selection: new Azure Local 2610+
  deployment without AKS" when allowed. Same rows in the Markdown export, with
  a link to the Azure Local reserved-ranges section.

### Text alignment

- Standardize on "Arc Resource Bridge / AKS reserved ranges".
- Update Step 15 help text and the proxy warning with the 2610 `/24` vs
  pre-2610 / AKS `/12` distinction and the Azure Local docs link.

### Out of scope

- ARM output (unchanged; Azure Local ARM templates have no proxy parameters).
- Broader AKS guidance (AKS logical networks, private endpoints) — tracked
  separately in the 2610 alignment issues.

### Proxy server IP (added after review)

- When `state.proxy === 'proxy'` (public path with proxy, or Private Path where
  Azure Firewall Explicit Proxy is mandatory), Step 15 asks for the proxy
  IPv4 address (`state.proxyServerIp`). Private Path labels it "Azure Firewall
  Private IP (Explicit Proxy)" with a note. Step 11 explains it is entered on
  Step 15.
- Required: Step 15, Report and ARM readiness stay incomplete until valid.
  Rules: IPv4 only (no scheme/port/prefix); never inside `10.96.0.0/24` or
  `10.244.0.0/16`; inside the rest of `10.96.0.0/12` only with the
  "new 2610+, no AKS" choice; not inside the Infrastructure IP Pool or equal to
  a node IP.
- The deployment choice now appears when any of the infrastructure network,
  proxy IP or DNS servers are in the `10.96.0.0/12` remainder; its heading
  lists which addresses.
- Report: proxy IP in summary and Markdown, plus "provided" and reserved-range
  checks in the Outbound area.

## Files touched

- `js/utils.js` — shared reserved-range classifier (used by script, dns and
  report).
- `js/script.js` — Step 15 validation and card wiring; new state field
  `arbReservedRangeMode` (`null` | `new_2610_no_aks` | `pre_2610_or_aks`) in
  `getInitialWizardState()`; reset paths; import migration resets unknown
  values.
- `js/dns.js` — tiered DNS check.
- `report/report.js` — tiered checks, warning rows, reference link.
- `index.html`, `css/style.css` — choice markup/styles and text updates.
- `.eslintrc.json` — globals for the shared helpers.
- `docs/json-schema/odin-design.schema.json` — new enum field.
- `tests/index.html` — regression coverage.
- `CHANGELOG.md` — `[Unreleased]` entry. README What's New and
  `js/changelog.js` describe published 0.23.09 and are updated when the next
  version is cut.

## Open questions

- Should the choice be offered for disconnected deployments once ARB 1.8.0
  applicability is confirmed? (Default: no.)

## Implementation notes

- First iteration used a checkbox; user feedback found it too easy to miss and
  asked for a mandatory pre-2610 vs 2610+ choice, so it became two required
  cards with no default.
- Second round of feedback: the cards blended into the amber box. They now use
  theme variables `--choice-card-bg` / `--choice-card-border` (set in
  `js/theme.js`, dark defaults in `css/style.css`): white cards with a 50%
  black border in light theme, a lighter translucent surface in dark theme, a
  2px border and a radio-style circle that becomes the blue ✓ when selected.
  A regression asserts the card border meets WCAG 3:1 non-text contrast
  against the box in both themes.
- Light-theme contrast: the amber title measured 1.99:1 during real-UI
  validation. The box keeps an amber border and ⚠ icon but uses
  `var(--text-primary)` for text and the underlined link. Covered by a
  computed-contrast regression in both themes.
- Report check names use a neutral form, e.g. "Infra CIDR: outside the AKS
  service range (10.96.0.0/12)"; allowed rows render as ⚠ via the existing
  non-pass status.
## Implementation order

1. Add the shared classifier and unit tests for each band boundary
   (`10.96.0.255`/`10.96.1.0`, `10.111.255.255`/`10.112.0.0`, `10.244.x`).
2. Wire Step 15 validation and the required deployment choice; add state, reset and
   import handling plus the schema field.
3. Apply the tiered logic to DNS.
4. Update report checks, Markdown export and reference link.
5. Align help text and the proxy warning.
6. Regression tests: blocked/unblocked bands, AKS-from-Sizer and disconnected
   blocking, DNS following the Step 15 choice, report warning row,
   import/reset clearing the choice.
7. Release notes; lint, HTML validation, `node scripts/run-tests.js`,
   `npm run test:runner`, `npm run test:http`; Designer real-UI validation
   (`.github/skills/designer-release-validation/SKILL.md`).
