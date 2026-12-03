# ARB memory headroom during solution updates

## Current state

Sizer reserves 8 GB memory and 4 vCPUs once per Azure Local instance for ARB.
The shared memory constant feeds node recommendations, hardware auto-scaling,
capacity/headroom, growth projections and required-hardware summaries.
Sizing Notes mention only one appliance; the host overhead breakdown explains
per-machine root-partition reservations but not ARB update overlap.

## Proposed change

- Reserve 16 GB per instance: 8 GB for steady-state ARB plus 8 GB during solution
  updates. During the MocArb role step the replacement VM is created before the
  existing VM is removed.
- Preserve the existing steady-state 4-vCPU reservation; this request changes
  memory planning, not CPU sizing or workload demand.
- Keep per-instance ARB separate from per-machine host OS memory. Explain the
  8 + 8 = 16 GB math in the existing overhead breakdown and in Sizing Notes,
  including the per-machine requirement summary and exports/handoffs.
- Reuse the shared constant so all calculations reserve the same memory once
  per instance. Do not apply workload growth to the ARB reservation.
- No new setting, payload field, schema change or Sizer payload-version bump.

## Files touched

- `sizer/sizer.js`
- `tests/index.html`, `scripts/ui-regressions.test.js`
- `CHANGELOG.md`, `README.md`, `js/changelog.js`
- Report/Designer source only if testing reveals that existing Sizing Notes
  propagation does not preserve the new explanation.

## Open questions resolved

- User requested this in the same upcoming release as workload GA badge removal,
  after the comprehensive published-site hyperlink audit.
- The additional 8 GB is transient update capacity, not a permanent 16 GB ARB VM.
- Existing workload values and manual hardware choices remain owned by users;
  insufficient memory remains visible rather than clamping requirements.

## Implementation order

1. Complete the published-site hyperlink validation and verified link repairs.
2. Update the shared memory reservation and explanations.
3. Adjust affected boundary assertions and add focused update-overlap cases.
4. Exercise real-control Single Node/HCI/SAN and inverse transitions, required
   hardware/headroom, Multi-Instance scope, Word output and Designer handoff.
5. Run complete automated gates and update release evidence.

## Validation evidence

- Release worktree: file-mode suite 1733/1733, HTTP integration 2017/2017,
  real-control UI suite 36/36, and runner self-tests 12/12 passed.
  JS/HTML/CSS lint, whitespace checks and plan privacy scans passed.
- New boundary tests distinguish 208 GB from 216 GB of workload memory on a
  256 GB host and check one per-instance ARB reservation for one, two and three
  physical machines. CPU requirements retain the 4-vCPU allowance.
- Real controls: manual 256 GB/two-machine hardware remains unchanged when
  required memory increases to 264 GB. Correcting demand restores 256 GB.
  Single Node, HCI and SAN inverse transitions agree with their capacities.
  Four-instance scale-out preserves per-instance memory rather than multiplying
  the ARB reservation inside one instance.
- Word download and Designer JSON handoff retain the steady-state/update
  explanation, MocArb overlap and 16 GB total. No payload fields changed.
- Integrated localhost review: HCI three machines shows 432 GB workload memory
  capacity and 144 GB required per machine; SAN four machines shows 680 GB and
  99 GB respectively. Returning to HCI restores the earlier figures.
- Overhead math checked at 375, 768 and 1280 px in both site themes, with no
  horizontal overflow. Keyboard activation of the details summary works.
- PowerPoint package smoke passed; HCI/SAN report-export regressions passed.
  Native PowerPoint visual review and complete manual release matrices were
  not run. This remains an Unreleased change, not a publication.
