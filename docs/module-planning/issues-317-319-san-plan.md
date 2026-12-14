# SAN planning for 0.23.11 (#317, #318, #319)

Current: Designer models standard SAN, Cloud/No Witness and fabric subnets.
Sizer separates rack-aware HCI from SAN. The existing SAN ARM path cannot
be assumed to support new portal settings.

1. Check the Microsoft quickstarts. Extend Designer (index.html, js/script.js,
   js/disaggregated.js) and design schema with Disk, rack-aware FC and optional
   per-node iSCSI planning without secrets. Clear incompatible choices.
2. Extend Sizer and its schema with two equal racks of 1-8 machines and handoff.
3. Reflect the topology, prerequisites and portal steps in report outputs;
   avoid unsupported ARM substitutions.
4. Add regression tests, update release surfaces and history, validate real
   controls and automated gates, then publish Release for human review.

Decision: the Microsoft `create-cluster-san` quickstart accepts only Cloud
and No Witness. The separate `create-cluster-san-iscsi` template exposes
CHAP parameters but is not ODIN's export target. No rack-aware SAN template
was listed. Keep Disk and per-node iSCSI designs portal-only in ODIN.
No open questions.
