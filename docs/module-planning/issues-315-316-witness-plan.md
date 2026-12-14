# Issues 315 and 316 - ARM witness type plan

## Current state

- Designer stores the witness as `Cloud` or `NoWitness` (`state.witnessType`).
- ARM generation passes that value straight through, falling back to `NoWitness`.
  Every quickstart template ODIN targets (`create-cluster`, `create-cluster-rac-enabled`,
  `create-cluster-for-usgov`, `create-cluster-san`, ADLess) only allows `Cloud` or
  `No Witness` (with a space), so no-witness designs fail parameter validation (#315).
- Disaggregated designs hide Step 05.5 and clear `witnessType`, so `create-cluster-san`
  always receives the invalid fallback and a Cloud witness can never be chosen (#316).

## Proposed change

- Keep the internal/JSON value `NoWitness` (schema and saved designs unchanged).
  Map to `No Witness` only when writing ARM parameters; map `No Witness` back on ARM import.
- Emit the witness storage-account placeholder whenever the witness is Cloud,
  instead of only for 2-node designs.
- Show Step 05.5 for disaggregated designs. Default it from the DA3 machine total
  (racks x machines per rack) using the HCI rules: 2 machines locks Cloud, otherwise
  default No Witness with Cloud selectable. Reset the default only when the total changes.
- Require a witness for disaggregated report/ARM readiness and show it in the summary.
- Migrate saved/imported disaggregated designs with no witness to the derived default.

## Out of scope

- Disk witness for SAN deployments (#317). The templates do not expose a disk-witness
  value; that option set is designed in #317.

## Files touched

- `js/script.js` (ARM mapping, import, readiness, summary, witness lock/default, migration)
- `js/disaggregated.js` (DA3 total change updates the witness default)
- `arm/arm.html` (witness storage help text)
- `docs/json-schema/odin-design.schema.json` (description only)
- `tests/index.html`, `scripts/ui-regressions.test.js` (regression coverage)
- `CHANGELOG.md`

## Implementation order

1. ARM mapping + import + placeholder (#315) with a test asserting ARM `witnessType`
   is always a template `allowedValues` entry.
2. Disaggregated witness step, lock/default, readiness, summary, migration (#316).
3. Real-UI regression: disaggregated design selects Cloud and the SAN ARM output
   carries `Cloud` plus the storage-account placeholder; inverse to No Witness.
