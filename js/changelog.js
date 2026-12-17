// Shared changelog modal - loaded by both Designer and Sizer pages
// Show changelog/what's new
/**
 * Opens the shared "What's New" changelog modal.
 * Intended to be called from HTML (e.g. onclick handlers).
 * @global
 */
function showChangelog() { // eslint-disable-line no-unused-vars
    const previousFocus = document.activeElement;
    const overlay = document.createElement('div');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', "What's New");

    // Reusable close handler — used by X button, overlay click, and Escape key.
    const closeChangelog = () => {
        document.removeEventListener('keydown', onKeyDown);
        overlay.removeEventListener('click', onOverlayClick);
        if (overlay.parentElement) {
            overlay.parentElement.removeChild(overlay);
        }
        if (window.closeChangelog === closeChangelog) {
            window.closeChangelog = undefined;
        }
        if (previousFocus && previousFocus.isConnected) previousFocus.focus();
    };
    const onOverlayClick = (e) => {
        if (e.target === overlay) {
            window.closeChangelog && window.closeChangelog();
        }
    };
    const onKeyDown = (e) => {
        if (e.key === 'Escape' || e.key === 'Esc') closeChangelog();
        if (e.key !== 'Tab') return;
        const focusable = Array.from(overlay.querySelectorAll('button, a[href]'));
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    };
    window.closeChangelog = closeChangelog;
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0,0,0,0.7);
        z-index: 10001;
        display: flex;
        align-items: center;
        justify-content: center;
        animation: fadeIn 0.2s ease;
        padding: 10px;
        box-sizing: border-box;
    `;

    overlay.innerHTML = `
        <div style="background: var(--card-bg); border: 1px solid var(--glass-border); border-radius: 16px; padding: 20px; max-width: 700px; width: 100%; max-height: 90vh; overflow-y: auto; overflow-wrap: anywhere; box-sizing: border-box;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                <h3 style="margin: 0; color: var(--accent-blue); font-size: 18px;">What's New</h3>
                <button aria-label="Close What's New" onclick="closeChangelog()" style="background: transparent; border: none; color: var(--text-secondary); font-size: 28px; cursor: pointer; padding: 0 8px; line-height: 1;">&times;</button>
            </div>

            <div style="color: var(--text-primary); line-height: 1.8;">
                <div style="margin-bottom: 24px; padding: 16px; background: var(--subtle-bg); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.23.13</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 17, 2026</div>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Sizer 3D racks</strong> &mdash; servers start at U1 without a SAN. Uplinks follow installed switches, and used space includes SAN appliances and Fibre Channel switches.</li>
                        <li><strong>ARM fields</strong> &mdash; click a field label to focus its input. Screen readers can announce the associated label.</li>
                        <li><strong>Outbound guide</strong> &mdash; reach Copy by keyboard or touch and open the mobile menu below the navigation bar. Enlarged diagrams return focus on close, and print preview preserves diagram colours.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: var(--subtle-bg); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.23.12</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 15, 2026</div>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>PowerPoint exports</strong> &mdash; long sizing notes and workload lists continue across slides. Exports retain GPU details and subtotals and show higher-contrast advisory labels.</li>
                        <li><strong>Designer and Sizer</strong> &mdash; selected Designer cards show keyboard focus. Sizer dialogs have named close buttons and return focus when dismissed. Sizer navigation adapts to the screen width. On small screens, statistics stack and workload actions wrap.</li>
                        <li><strong>Outbound connectivity</strong> &mdash; use outbound guide diagram controls by keyboard or touch. The embedded guide fits smaller screens better.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: var(--subtle-bg); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.23.11</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 14, 2026</div>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>New deployments</strong> &mdash; plan a dedicated 1 GB Disk witness or a two-zone rack-aware FC SAN (preview).</li>
                        <li><strong>iSCSI</strong> &mdash; record each machine's iSCSI Path A/B addresses and authentication type without credentials. Use the portal for per-node iSCSI or Disk witness.</li>
                        <li><strong>Azure Local 2610</strong> &mdash; US Gov Arizona (preview), revised reserved IP and outbound guidance, and corrected ARM witness values.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: var(--subtle-bg); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.23.10</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 3, 2026</div>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Reference Architectures</strong> &mdash; the navbar switches the page between light and dark without changing the diagram theme. Documentation navbar logos load directly in the saved theme.</li>
                        <li><strong>ARB update headroom</strong> &mdash; reserve 16 GB memory per instance: 8 GB for the running Azure Resource Bridge VM plus 8 GB while solution updates create its replacement. Capacity Runway excludes this reserve and warns if no memory remains for current demand. The steady-state allowance remains 4 vCPUs. Fixes <a href="https://github.com/Azure/odinforazurelocal/issues/326" target="_blank" rel="noopener noreferrer">#326</a>.</li>
                        <li><strong>Development tooling</strong> &mdash; patch the cross-spawn and ws dependencies used for validation. Neither ships with the site.</li>
                        <li><strong>Published-site link repairs</strong> &mdash; correct outdated documentation targets and section anchors, including report/PowerPoint references and historical release links.</li>
                    </ul>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);"><strong>Current workload availability</strong> &mdash; remove obsolete Preview badges for Foundry Local on Azure Local, core Agentic Retrieval, AI Video Indexer enabled by Arc, and GitHub Enterprise Local. Keep feature-specific preview caveats and Video Indexer's gated access requirement. Sizing calculations and JSON compatibility are unchanged.</p>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: var(--subtle-bg); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.23.09</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">November 19, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">3.2 TB and custom Sizer disks, plus a patched development-tool dependency chain.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>3.2 TB disks</strong> &mdash; select the size already offered by S2D Calc for capacity and cache disks, including tiered storage and instance hardware imports.</li>
                        <li><strong>Custom disk sizes</strong> &mdash; choose Custom to enter 0.1-100 TB for capacity and cache disks, including Hybrid and Mixed All-Flash. Custom capacity stays manually fixed; values survive save/resume, JSON round-trips, and Designer handoff. Invalid active sizes hide sizing results, including S2D volume guidance, until corrected, and retain a distinct keyboard-focus indicator.</li>
                        <li><strong>Development dependency security</strong> &mdash; update HTML Validate's glob/minimatch chain to address the minimatch denial-of-service advisory in <a href="https://github.com/advisories/GHSA-g3hv-75wg-m249" target="_blank" rel="noopener noreferrer">Dependabot alert 50</a>. No website runtime dependency is added.</li>
                        <li><strong>Designer, report, and audit hardening</strong> &mdash; render DNS values safely, keep planning text readable in light, dark, and Print Friendly modes, and reject malformed dependency-audit results. Strengthen node-preservation and actual diagram-pixel regressions.</li>
                        <li><strong>Compatibility unchanged</strong> &mdash; existing disk defaults, sizing formulas, JSON payload shapes, and the independent Sizer payload version stay the same.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: var(--subtle-bg); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.23.08</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">November 18, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Disaggregated node settings, reliable Help/Import, and stronger browser regressions.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Node settings preserved</strong> &mdash; Disaggregated designs with 1&ndash;16 nodes retain Static IP addresses and machine names when edited. Sequential autofill and manual name overrides are preserved. Fixes <a href="https://github.com/Azure/odinforazurelocal/issues/309" target="_blank" rel="noopener noreferrer">#309</a>.</li>
                        <li><strong>Help and Import</strong> &mdash; Designer Help and Escape preserve Import without a reload. Designer/Sizer guides contain keyboard focus and restore it to Help when closed.</li>
                        <li><strong>Reliable report exports</strong> &mdash; fix Disaggregated PDF diagram capture, including offline files, preserve readable labels in light/dark and Print Friendly modes, and repair malformed outbound SVG paths. Permanent real-control Playwright checks now run in CI alongside offline and HTTP tests.</li>
                        <li><strong>Compatibility unchanged</strong> &mdash; HCI node restrictions and JSON payload shapes stay the same.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: var(--subtle-bg); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.23.07</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">September 30, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Import Hyper-V estates with HVTools, follow the two-phase Azure Local ARM deployment workflow, and preserve switchless networking across design outputs and imports.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Foundry Local sizing help</strong> &mdash; a centered first-use guide provides practical sizing steps and a how-to link on every card, including token counting, concurrency, GPU placement, and performance validation. Reopen it using <strong>Help sizing Foundry Local</strong> at the top of the dialog or beside GPU Requirements, without changing workload inputs.</li>
                        <li><strong>Release validation</strong> &mdash; automated localhost integration checks now complement offline tests, with explicit completion, failure evidence, and stronger release-readiness checklists.</li>
                        <li><strong>Report Help and scope</strong> &mdash; a first-visit guide explains report contents and exports. A permanent statement in the report and exports identifies it as a starting point, not a complete business/technical requirements document or a replacement for reviewed low-level design (LLD) documentation. The ARM page title now reads "Azure Local Instance | ARM Deployment Automation".</li>
                        <li><strong>ARM first-visit help</strong> &mdash; a skippable three-step guide explains fields, placeholders, Validate/Deploy, and generated files. Reopen it with Help; disconnected designs get local deployment guidance.</li>
                        <li><strong>HVTools (Hyper-V) import</strong> &mdash; RVTools / HVTools auto-detects export-all XLSX workbooks and VM Overview JSON exports. Memory uses the larger of startup and assigned memory; shared virtual disks are counted once after filtering. JSON exports provide in-use storage only.</li>
                        <li><strong>Browser-local processing</strong> &mdash; nothing from the imported estate is transmitted. Host/cluster names and disk identifiers are used only in memory; per-VM mode saves VM names as workload names in browser local storage. Licensing data and export user names are ignored.</li>
                        <li><strong>Two-phase ARM deployment</strong> &mdash; an Azure Context dropdown selects Validate first, then Deploy for a second ARM deployment, updating JSON and copy actions immediately. Separate phase downloads and generated scripts/workflows distinguish Azure Local validation from ARM preflight/What-If and check the Validate-created cluster before Deploy.</li>
                        <li><strong>Switchless NIC mappings preserved</strong> &mdash; confirmed adapters and custom NIC names stay aligned across diagrams, reports, SVG/draw.io downloads, and ARM networks and intents.</li>
                        <li><strong>CIDR-aware storage networking</strong> &mdash; autofill and outputs respect block sizes, including /30 and octet rollover. ARM imports retain link subnets and manual addressing order; invalid, overlapping, or undersized subnets block readiness.</li>
                        <li><strong>Development dependency security</strong> &mdash; development-only overrides enforce js-yaml &gt;=4.3.2 &lt;5.0.0 and fast-uri &gt;=4.2.1, including the mailto header-injection fix, without adding a runtime dependency.</li>
                        <li><strong>What's New layout and keyboard access</strong> &mdash; release history and its help link stay inside one scrollable panel on phones. The named dialog keeps keyboard focus inside and returns it to the trigger when closed.</li>
                        <li><strong>Designer infrastructure readiness</strong> &mdash; deployment transitions clear stale infrastructure inputs, and missing or invalid IP pools block Report and ARM output until corrected.</li>
                        <li><strong>Validated Designer examples</strong> &mdash; corrected example DNS addresses and automated full-page checks for every template; blank DNS entries and DNS conflicts block completion and Report/ARM output. AD-less DNS zone edits immediately update progress and readiness.</li>
                        <li><strong>AD-less ARM inputs</strong> &mdash; current and legacy local-identity outputs hide the irrelevant Active Directory OU path.</li>
                        <li><strong>Consistent DNS completion</strong> &mdash; invalid DNS clears the Identity/DNS step checkmark as well as blocking progress and outputs.</li>
                        <li><strong>Whole-worker GPU packing</strong> &mdash; AUTO inventory fits all indivisible workers across N-1 machines, including mixed worker sizes. Insufficient manual inventory warns and blocks Designer handoff without changing the selection.</li>
                        <li><strong>Clean Designer reset and role guidance</strong> &mdash; Start Over removes the obsolete Sizer import confirmation; workload clusters no longer show the previous management role's fixed-three-machine explanation.</li>
                        <li><strong>Azure DevOps pipeline setup</strong> &mdash; generated YAML declares its required service-connection placeholder and authorization guidance.</li>
                        <li><strong>Disaggregated validation</strong> &mdash; invalid node addresses also block reports, HCI witness details no longer leak into disaggregated summaries, and reports omit inactive dedicated iSCSI and backup subnets.</li>
                        <li><strong>Disconnected management transitions</strong> &mdash; cloud and architecture changes keep the fixed three-machine controls, summary and readiness synchronized.</li>
                        <li><strong>Designer machine naming</strong> &mdash; generated names follow later first-machine prefix changes while manual overrides are preserved, including after resume or import.</li>
                        <li><strong>Clearer Sizer hardware requirements</strong> &mdash; expand "Hardware sizing - view detailed information" to compare overhead-inclusive requirements with sized cores and memory in aligned Required / Sized tables per machine and per instance, with cores-per-socket multiplication. Sized means the hardware selected in Hardware Configuration. The breakdown is collapsed by default to keep capacity bars and warnings prominent, but always included in exports. Auto-scaling policy is unchanged.</li>
                        <li><strong>Safer warnings and deployment automation</strong> &mdash; prevent HTML injection in Sizer placement warnings and exported Word notes; choose a Designer-aligned Azure region or Custom code for generated automation and create missing resource groups before Validate preflight. ARM Help uses the familiar ODIN splash-screen layout.</li>
                        <li><strong>Keyboard and print improvements</strong> &mdash; accessible Designer machine counts and Sizer rack toggles, visible info-tip focus, clean browser printing, and corrected ratio guidance.</li>
                        <li><strong>OEM/BMC proxy guidance</strong> &mdash; reports and exports flag the manual addition of OEM-required host-to-BMC proxy exclusions, distinguishing USB passthrough addresses from external OOB management IPs. All report content links remain readable in both themes and Print Friendly mode, with visible keyboard focus and consistent Word-export styling.</li>
                        <li><strong>PowerPoint readability</strong> &mdash; dedicated OEM/BMC guidance and continued infrastructure notes keep text clear of diagrams and footers.</li>
                        <li><strong>Supported AI GPU worker sizes</strong> &mdash; Foundry Local and Video Indexer GPU workers use supported AKS Arc VM SKUs, with separate Agentic embedding and local-LLM selections. CPU, RAM, GPU count and VRAM follow the chosen sizes; compatible older GPU workloads migrate with an explicit notice. Capacity sizing is not an inference-performance guarantee. The public v5 JSON schema now requires the applicable worker SKU fields while preserving legacy and unversioned compatibility.</li>
                        <li><strong>Per-machine GPU worker placement</strong> &mdash; AUTO inventory respects the largest worker's GPU requirement. Selected AI worker pools must also fit one machine's usable CPU and RAM after host reservations. Insufficient capacity produces a placement warning and blocks the Designer handoff.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.1); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.23.06</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">September 3, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Quality maintenance modernizes S2D shared-link handling and resolves GitHub Code Quality findings. Shared configurations preserve Unicode through standards-based browser APIs while malformed or incomplete payloads remain rejected.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Modern UTF-8 shared links</strong> &mdash; S2D configuration names and data use standards-based browser encoding and decoding APIs.</li>
                        <li><strong>Single shared-state definition</strong> &mdash; serialization and completeness validation use the same typed field list while retaining each control's access behavior.</li>
                        <li><strong>Quality cleanup</strong> &mdash; the Arc Private Link icon is restored, clipboard fallback drops an unused parameter, and the onboarding revision-key policy is documented.</li>
                        <li><strong>GitHub Actions dependencies refreshed</strong> &mdash; checkout 7.0.1, setup-node 7.0.0, and upload-artifact 7.0.1 remain pinned to immutable commit SHAs and pass the complete CI workflow.</li>
                        <li><strong>Release UI validation completed</strong> &mdash; full Sizer and Designer matrices cover supported topologies, transitions, imports, outputs, handoffs, resets, keyboard access, both themes, and responsive layouts. The pass fixed narrow-screen overflow, stale reset, region, and architecture state, dialog Escape handling, and option-card disabled and nested-link semantics.</li>
                        <li>All <strong>1,577 / 1,577</strong> browser tests pass.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.23.05</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">September 3, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Security maintenance updates development dependencies, code scanning, and CI supply-chain integrity. The high-severity advisories affected development-only validation tooling. The affected package was not shipped to, loaded by, or executed in the public-facing ODIN website, and the dependency remediation does not change runtime application behavior.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Dependency alerts resolved</strong> &mdash; the development-only transitive <code>fast-uri</code> dependency is enforced at 4.1.4, resolving four high-severity advisories.</li>
                        <li><strong>Code scanning cleanup</strong> &mdash; two unused report-validator reference constants are removed without changing report output.</li>
                        <li><strong>Immutable workflow dependencies</strong> &mdash; GitHub Actions use full commit SHA references to prevent tag-retargeting risk.</li>
                        <li><strong>Safer action updates</strong> &mdash; grouped weekly GitHub Actions updates use a seven-day Dependabot cooldown.</li>
                        <li><strong>Sizer import buttons and onboarding restored</strong> &mdash; Sizer and embedded S2D onboarding no longer remove the Import, Azure Migrate, or RVTools dialogs for first-time visitors; Escape dismisses the visible dialog without deleting shared overlays; and the Sizer tour introduces both estate-import paths in an even tile layout.</li>
                        <li>All <strong>1,572 / 1,572</strong> browser tests pass.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.1); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.23.04</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">August 28, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Private Path planning now reflects Azure Local 2608 general availability for hyperconverged and disaggregated deployments.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Generally available</strong> &mdash; Designer no longer labels ExpressRoute/VPN Private Path as Coming Soon.</li>
                        <li><strong>Both architecture paths</strong> &mdash; Hyperconverged and Disaggregated designs support Private Path with required Arc Gateway and Azure Firewall Explicit Proxy.</li>
                        <li><strong>GA prerequisites</strong> &mdash; Designer guidance and reports include Azure Local 2608+, ExpressRoute or site-to-site VPN, Azure networking, proxy bypass, and no-TLS-inspection requirements.</li>
                        <li><strong>Consistent cloud constraints</strong> &mdash; clouds where the Designer disables Arc Gateway cannot select, resume, or import Private Path.</li>
                        <li><strong>Output alignment</strong> &mdash; HTML, Markdown, validation, PowerPoint, and the public Designer JSON schema use the same GA semantics.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.1); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.23.03</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">August 26, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Sizer now aligns GPU and AI/GitHub workload planning with current Microsoft Learn and GitHub Enterprise Server guidance, including explicit AKS infrastructure ownership.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Total VM GPU requirements</strong> &mdash; enter up to 252 GPUs for four-per-machine models such as L40S or 126 GPUs for two-per-machine models such as A2, preserving N&minus;1 capacity across 64 physical machines.</li>
                        <li><strong>Per-machine limits preserved</strong> &mdash; Per-VM and other workload modes retain each model's supported limit, and model changes clamp oversized values.</li>
                        <li><strong>Instance-wide validation</strong> &mdash; combined same-model workloads cannot exceed the selected model's 63-machine N&minus;1 effective capacity, and GPU totals drive machine recommendations.</li>
                        <li><strong>Growth at the GPU ceiling</strong> &mdash; Sizer removes and explains the automatic 10% growth allowance when it alone would exceed N&minus;1 GPU capacity; manually selected growth remains unchanged and receives an actionable over-capacity warning.</li>
                        <li><strong>H100 removed</strong> &mdash; NVIDIA H100 is no longer offered in Sizer hardware or workload GPU choices.</li>
                        <li><strong>Learn-aligned support</strong> &mdash; Arc VM DDA and GPU-P expose their exact documented model sets for both hyperconverged and disaggregated deployments; A10 is added for GPU-P and A100 is removed.</li>
                        <li><strong>Right-sized GPU inventory</strong> &mdash; automatically managed GPUs per machine are reconciled after machine scaling, including returning to zero after the final GPU workload is removed while preserving manual inventory.</li>
                        <li><strong>Stable scaling and reset behavior</strong> &mdash; Agentic Retrieval production defaults select a compatible GPU and synchronize Hardware Configuration; topology/rack transitions settle without recursive reversal; disaggregated rack capacity is rechecked; and ALDO Reset re-enables all workload cards.</li>
                        <li><strong>Minimum-fit procurement guidance</strong> &mdash; the first Sizing Note displays an amber &ldquo;Advisory&rdquo; label within the bold &ldquo;Advisory - minimum-fit hardware&rdquo; heading below 32 physical cores or 384 GB memory per machine.</li>
                        <li><strong>Single Node availability guidance</strong> &mdash; Single Node results place a matching Advisory first, explaining that one machine has no live-migration or workload-failover destination and restart-requiring maintenance interrupts workloads.</li>
                        <li><strong>Sizing Notes in design documents</strong> &mdash; Sizer recommendations flow into Designer and appear in both HTML and PowerPoint cluster design documents.</li>
                        <li><strong>Design report fidelity</strong> &mdash; reports identify Designer-only or Sizer-and-Designer workflow inputs, include each workload's resolved GPU model and mode, match the Sizer's Advisory styling, use the unified design report title, and label GPU racks as &ldquo;GPU Enabled.&rdquo;</li>
                        <li><strong>S2D guidance in design reports</strong> &mdash; Single Node, standard, and rack-aware Sizer results show the recommended volume count and maximum supported size per volume, then carry the exact calculation through Designer into every report format.</li>
                        <li><strong>GPU instance totals</strong> &mdash; Sizer-originated reports show the full NVIDIA model per node and total physical GPU count across the instance.</li>
                        <li><strong>ToR configuration planning link</strong> &mdash; Host Networking reports and the Physical Network Configuration PowerPoint slide link to the portable ToR Switch Configuration Generator &amp; Validator for example Cisco and Dell configurations.</li>
                        <li><strong>Infrastructure IP Pool auto-ending</strong> &mdash; entering a valid Starting IP in Designer automatically fills the minimum six-address Ending IP without overwriting a manual ending address, including after resume or import.</li>
                        <li><strong>Designer session and mobile reliability</strong> &mdash; valid Infrastructure IP Pool edits persist for resume, while compact navigation and aligned breadcrumbs keep utility controls accessible on narrow mobile screens.</li>
                        <li><strong>Designer UI and report reliability</strong> &mdash; completed SAN designs report architecture-aware selections without HCI-only false warnings; all report formats preserve workflow metadata, bounded Sizing Notes, and Advisory headings; the template picker is keyboard-operable; and the welcome screen identifies AI workloads in Sizer coverage.</li>
                        <li><strong>AMD Turin catalog coverage</strong> &mdash; standard 5th Gen AMD EPYC sizing now includes the catalog-listed 84-core-per-socket option.</li>
                        <li><strong>GPU-P and guidance</strong> &mdash; cluster-wide partition consistency is enforced, and GPU controls link to the relevant Microsoft Learn pages.</li>
                        <li><strong><a href="https://github.com/Azure/odinforazurelocal/issues/284" target="_blank" rel="noopener" style="color: var(--link-color);">No AKS double-counting</a></strong> &mdash; specialized AI workloads visibly include their dedicated AKS Arc infrastructure; GitHub Enterprise Local is a standalone GHES appliance VM.</li>
                        <li><strong>AI sizing refresh</strong> &mdash; Foundry uses published worker profiles and per-deployment model caches; Agentic Retrieval and Video Indexer no longer add undocumented overhead.</li>
                        <li><strong>Foundry model discovery</strong> &mdash; the Worker Profile input links to Microsoft&rsquo;s current Foundry Local model catalog for compatible OSS model exploration.</li>
                        <li><strong>GHES feature allowances</strong> &mdash; GitHub Enterprise Local defaults to one VM and can include the documented Actions and Code Security CPU/memory increments.</li>
                        <li><strong>Integrated release validation</strong> &mdash; reusable Sizer and Designer real-UI matrices now complement static tests for releases and relevant pull requests.</li>
                        <li>All <strong>1,560 / 1,560</strong> browser tests pass.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.23.02</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">August 9, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Agentic Retrieval sizing now follows the current Foundry Local deployment requirements, with explicit deployment modes and language-model endpoint capacity.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Current worker topology</strong> &mdash; all modes include three CPU workers; Combined and Knowledge add two embedding GPU workers, while Agentic-only does not.</li>
                        <li><strong>Language-model endpoint sizing</strong> &mdash; choose an external endpoint or include the documented Foundry Local minimum or production GPT-OSS-20B host capacity.</li>
                        <li><strong>GPU validation</strong> &mdash; Agentic Retrieval accepts the full AKS Arc DDA GPU list, identifies NC8_A2 and NC8_A16 as recommended sizes, and validates the local model-host VRAM baseline.</li>
                        <li><strong>Compatible exports</strong> &mdash; Sizer payload version 3 adds deployment and endpoint fields; older Agentic Retrieval exports continue to import.</li>
                        <li><strong>Dependency security updates</strong> &mdash; available js-yaml and brace-expansion fixes are enforced, restoring the scheduled policy-aware audit.</li>
                        <li>All <strong>1,504 / 1,504</strong> browser tests pass.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.1); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.23.01</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">August 5, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">New browser-only storage planning and discovered-estate import workflows, refreshed Agentic Retrieval guidance, and one shared application release header.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Azure Migrate collector import</strong> &mdash; import an original collector ZIP in Sizer and create grouped or per-machine VM workloads from discovered processor, memory, and disk capacity. Archive processing stays in the browser with strict path, encryption, duplicate, size, and JSON validation.</li>
                        <li><strong>Storage Spaces Direct calculator</strong> &mdash; plan maximum supported volume size and storage-pool consumption for Azure Local and Windows Server, including resiliency, thin/fixed provisioning, single-tier and tiered disks, formulas, examples, text-report export, named shareable configuration URLs, the same physical-machine terminology used by Designer and Sizer, matching blue result values, a first-visit Help walkthrough, and local Resume or Start Fresh for changed configurations. Pool reporting separates physical available capacity from copy-adjusted customer-usable capacity and excludes cache drives from tiered capacity. The volume count rounds usable capacity divided by the individual-volume limit up, then uses the higher of that result or the machine count, keeping equal Fixed volumes within the supported maximum and creating at least one volume per machine. Azure Local automatically deducts the required 256 GB Infrastructure_1 and 20 GB ClusterPerformanceHistory volumes from usable capacity; Windows Server does not. Sizer applies the same 276 GB requirement throughout node and disk sizing, deducting it from hyperconverged S2D usable capacity or adding it to disaggregated SAN demand. Tiered layouts require at least as many capacity drives as cache drives. Fixed volumes receive an equal-size recommendation; Thin volumes explain on-demand pool consumption and display the current individual-volume limit. Defaults use 8 single-tier drives at 6.4 TB or 2 cache plus 4 capacity drives at 6.4 TB per machine.</li>
                        <li><strong>Meaningful S2D counter</strong> &mdash; the anonymous S2D total increments only for the first valid user-driven calculation per page load, rather than for every setting explored.</li>
                        <li><strong>Agentic Retrieval guidance</strong> &mdash; the former Edge RAG label and knowledge links now point to canonical Microsoft Learn guidance while retaining the compatible <code>edgerag</code> payload type.</li>
                        <li><strong>Shared release branding and privacy footer</strong> &mdash; Designer, Sizer, ToR Switch, and S2D Calc use one application release value and shared logo/version/What's New markup, preventing page-version drift.</li>
                        <li>All <strong>1,501 / 1,501</strong> browser tests pass, including schema-drift, vendor-integrity, shared-branding, Azure Migrate, and S2D telemetry checks.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.22.71</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">July 29, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Security hardening for browser-side configuration imports and exports. Shared Sizer URLs, imported JSON files, restored browser state, and generated documents are now consistently treated as untrusted input.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Import XSS protections</strong> &mdash; Sizer workload cards escape imported names/details and normalize action IDs; Designer printable documents escape all imported state values and reject unknown state keys.</li>
                        <li><strong>Bounded imports</strong> &mdash; JSON files are limited to 5&nbsp;MB, shared URL payloads are bounded, and imported workload counts/names have explicit limits.</li>
                        <li><strong>Legacy import compatibility</strong> &mdash; recognized older Designer values are migrated before apply; incompatible state is rejected without changing the current design. Sizer/Designer files used at the wrong import entry point now open centered guidance with a direct action to the correct tool.</li>
                        <li><strong>Consistent interactions</strong> &mdash; Designer and Sizer share accessible, dismissible toasts plus centered dialogs for Reset, Start Over, Share URL, and Designer Export, including an in-app fallback for Safari 14.</li>
                        <li><strong>Azure Local machine paste validation</strong> &mdash; pasted machine JSON is size- and type-checked, text fields are normalized, and unsupported core or memory values are rejected before preview.</li>
                        <li><strong>CSV formula protection</strong> &mdash; spreadsheet formula-trigger prefixes are neutralized before export.</li>
                        <li><strong>Dependency classification corrected</strong> &mdash; HTML validation tooling is development-only and CI installs it reproducibly with <code>npm ci</code>.</li>
                        <li><strong>Firebase rule guidance tightened</strong> &mdash; documented counter rules allow only creation at <code>1</code> and atomic <code>+1</code> updates.</li>
                        <li>All <strong>1,454 / 1,454</strong> tests pass, including direct malicious-markup, legacy-import, and shared-interaction regressions.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.22.70</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">July 21, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Disaggregated storage &mdash; <strong>iSCSI external SAN now supports the 6-NIC layout only</strong>. Azure Local build <strong>2607</strong> ships iSCSI SAN attach with dedicated 6-NIC connectivity; the earlier <strong>4-NIC shared-fabric</strong> option has been withdrawn. The DA1 <em>Storage Type</em> card and the Sizer <em>Storage Connectivity</em> dropdown no longer offer iSCSI SAN (4-NIC), and any saved or imported design that used it is transparently upgraded to iSCSI SAN (6-NIC).</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>iSCSI SAN (4-NIC) removed from the pickers</strong> &mdash; the DA1 storage-type card (Designer) and the disaggregated <em>Storage Connectivity</em> dropdown (Sizer) now list only <strong>Fibre Channel SAN</strong> and <strong>iSCSI SAN (6-NIC)</strong>.</li>
                        <li><strong>Legacy 4-NIC designs auto-upgrade to 6-NIC</strong> &mdash; a previously saved session, an imported Designer/Sizer JSON, or a Share-as-URL link that still carries <code>iscsi_4nic</code> is silently remapped to <code>iscsi_6nic</code> on load, so nothing reverts to the Fibre Channel default or lands on an unavailable option.</li>
                        <li><strong>Switch Config Quick Start iSCSI profile retired</strong> &mdash; the <em>Disaggregated &mdash; iSCSI</em> Quick Start builder (which scaffolded a 4-NIC cluster) has been removed; build iSCSI disaggregated clusters in the Designer instead. iSCSI QoS auditing and the disaggregated-iSCSI QoS profile are unchanged.</li>
                        <li><strong>6-NIC iSCSI + backup topology corrected</strong> &mdash; when In-Guest Backup is enabled on a 6-NIC iSCSI cluster, NIC3/NIC4 stay as <strong>standalone Cluster 1/2</strong> networks and the customer <strong>manually adds a Backup vNIC (VLAN 800) on top of the Management + Compute vSwitch</strong>. The previous design that built a <code>ClusterBackupSwitch</code> SET on NIC3/NIC4 has been removed from the host-networking diagrams (Designer and report), intent zones, port layouts, and QoS notes.</li>
                        <li><strong>iSCSI Fabric VLAN mode is now selectable</strong> &mdash; DA4 adds an <strong>Access/Trunk</strong> toggle for iSCSI Fabric A/B (paired, like the Cluster networks). The DA8 override VLAN fields are read-only and bound to DA4: <code>0</code> in Access mode, or the DA4 VLAN ID in Trunk mode.</li>
                        <li><strong>Backup Network is always Trunk</strong> &mdash; the In-Guest Backup vNIC always tags its VLAN, so the DA4 Backup Network row is fixed to Trunk (the Access option was removed).</li>
                        <li><strong>Fixed a false “missing subnet” error on Confirm Overrides</strong> &mdash; the DA8 Cluster/iSCSI subnet defaults are now seeded into state, so leaving them untouched no longer blocks confirmation (and the defaults flow through to the ARM export).</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.22.69</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">July 9, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Designer content improvement &mdash; the <strong>Private Endpoints</strong> step now lists the <strong>full set of Arc endpoints that cannot use Private Link</strong> (not just a single FQDN) and, when <em>Enabled</em> is selected, adds a proxy-bypass reminder linking to the Microsoft Learn proxy-configuration guide. Content/UI only; no logic or JSON-schema change.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>All three unsupported Arc endpoints are now shown</strong> &mdash; the red card previously named only <code>his.arc.azure.com</code>. It now reads <strong>Arc Private Link Scopes</strong> and lists <code>*.his.arc.azure.com</code>, <code>*.guestconfiguration.azure.com</code>, and <code>*.dp.kubernetesconfiguration.azure.com</code>, with the clarified note that <em>Azure Arc Private Link Scopes are not supported by Azure Local</em>.</li>
                        <li><strong>Proxy-bypass reminder</strong> &mdash; when Private Endpoints are <em>Enabled</em>, an information box now appears below the service list: <em>&ldquo;When using a Proxy server, you <strong>must</strong> add your Private Endpoints to the <strong>Proxy Bypass List</strong> configuration of the physical machines &mdash; otherwise the private traffic will attempt to route through the proxy server,&rdquo;</em> linking to <a href="https://learn.microsoft.com/en-us/azure/azure-local/manage/update-proxy-settings" target="_blank" rel="noopener">Configure proxy settings for Azure Local</a>.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.22.68</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">July 6, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Sizer bug fix &mdash; <strong>Share as URL</strong> now faithfully reproduces the shared configuration. A shared design (e.g. a disaggregated cluster with <strong>12 machines / 64 cores / 1024&nbsp;GB</strong>) previously reloaded as a different, larger design (<strong>22 machines / 32 cores / 512&nbsp;GB</strong>) because the page-load hardware initialisation reset the CPU configuration back to defaults <em>after</em> the shared config had been applied, then re-ran auto-scaling with the wrong core count. JSON <em>file</em> import was unaffected.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Share-as-URL round-trip fixed</strong> &mdash; on page load, <code>initHardwareDefaults()</code> ran unconditionally after a shared-URL config had already been applied, resetting the CPU generation and cores-per-socket (e.g. <strong>64&nbsp;&rarr;&nbsp;32</strong>) to their defaults; the follow-up recalculation then auto-scaled into a larger node count and lower per-node memory. The fresh-load initialisation is now skipped when a shared-URL config has been loaded, so the machine count, CPU, and memory match exactly what was shared.</li>
                        <li><strong>Disaggregated Storage Connectivity is now restored on import/resume</strong> &mdash; the <em>Storage Connectivity</em> choice (Fibre Channel vs iSCSI) was written to exports and shared URLs but never re-applied when loading, so an iSCSI SAN design silently reverted to the Fibre Channel default. It is now restored on both JSON import / Share-as-URL and on session resume.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.22.67</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">June 12, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Sizer bug fix (issue #261) &mdash; selecting <strong>Disaggregated Storage</strong> no longer sizes the <strong>internal disks</strong> to hold the workload&rsquo;s storage. On a disaggregated cluster the workload data lives on an <strong>external SAN</strong>, so the physical machines only need OS / boot disks. The Sizer now pins the internal <em>Physical Machine Storage Configuration</em> to a fixed <strong>2 &times; 0.96&nbsp;TB</strong> boot mirror and excludes internal storage from the node-count decision.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Internal disks are boot-only on Disaggregated</strong> &mdash; previously the auto-scaler grew the internal capacity disks to absorb the full workload storage (the same as Hyperconverged), so the greyed-out <em>Physical Machine Storage Configuration</em> &mdash; and the exported JSON &mdash; showed a proportional share of the SAN capacity as if it were local disk. It is now reset to a minimal <strong>2 &times; 0.96&nbsp;TB</strong> mirror that is never auto-scaled to the workload.</li>
                        <li><strong>Storage no longer drives node count on Disaggregated</strong> &mdash; the conservative node-scaling loop and storage-headroom checks now ignore internal disk utilisation for disaggregated clusters (SAN capacity is sized separately), so node count is decided purely by compute, memory, and GPU pressure.</li>
                        <li><strong>Switching Hyperconverged &rarr; Disaggregated cleans up</strong> &mdash; the internal disk fields are reset to the boot mirror as soon as the deployment type changes, so a design that was first sized as Hyperconverged no longer carries its inflated internal-disk values into the disaggregated view.</li>
                        <li><strong>4&nbsp;PB storage-limit warning now points to Disaggregated Storage &amp; gates the right action</strong> &mdash; when a Hyperconverged design&rsquo;s total raw cluster storage exceeds the 4&nbsp;PB (4,000&nbsp;TB) per-pool maximum, the storage-limit banner and sizing note now suggest switching the deployment type to <strong>Disaggregated Storage</strong> (external SAN, which removes the internal-storage limit) as well as the existing reduce-machines/disk-count/disk-size advice. The banner used to say &ldquo;export is blocked&rdquo; but only the Word export was gated &mdash; it now correctly reads that <strong>Configure in Designer</strong> is blocked (reports can still be exported), and the stray Word-export block was removed. The <strong>Configure in Designer</strong> button is also greyed out with a hover tooltip while the limit is exceeded, so the blocked action is obvious up-front rather than only on click.</li>
                        <li><strong>GitHub Enterprise Local is now Public Preview in the Knowledge tab</strong> &mdash; the GHEL reference-architecture card and its <em>About this architecture</em> write-up now read <strong>Public Preview</strong> (was <em>Private Preview</em>), matching the Sizer, and the narrative now includes a <strong>Learn more</strong> link to <a href="https://aka.ms/GHEL" target="_blank" rel="noopener">What is GitHub Enterprise Local? (preview)</a>. The <strong>Foundry Local</strong> card now also reads <strong>Public Preview</strong> (was a <em>New</em> badge) for consistency, with its own <strong>Learn more</strong> link to <a href="https://learn.microsoft.com/en-us/azure/azure-sovereign-clouds/private/foundry-local/what-is-foundry-local-on-azure-local" target="_blank" rel="noopener">What is Foundry Local on Azure Local?</a>, and the <strong>General Purpose Workloads</strong> tile description now opens with &ldquo;Azure Local VMs enable data residency, &hellip;&rdquo;.</li>
                        <li><strong>Knowledge tab pages are now shareable via the URL</strong> &mdash; opening the Knowledge tab and switching between its sub-pages (<em>reference architectures</em>, <em>Outbound Connectivity</em>, <em>AzLoFlows</em>) now reflects the current view in the address bar as <code>?tab=knowledge&amp;topic=&lt;slug&gt;</code>, so the link can be copied and shared. Previously the address bar always showed the bare root URL with no way to link to a specific Knowledge page. Opening a shared link now restores both the tab and the correct sub-page; the Designer tab still uses a clean root URL and the Sizer&rarr;Designer import flow is unaffected.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.22.66</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">June 11, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Disaggregated Designer &mdash; <strong>iSCSI external SAN is no longer gated as &ldquo;Coming Soon&rdquo;</strong>. Microsoft has published external storage array attach for Azure Local (version <strong>2604+</strong>), with <strong>iSCSI offered in Preview</strong>. The DA1 <em>Storage Type</em> cards now flag iSCSI as <strong>Preview</strong>, plus a version-requirement note and a supported-SAN-vendor reference, and the Sizer Storage Connectivity row gets the same note.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>DA1 storage-type badges</strong> &mdash; the two iSCSI cards (4-NIC and 6-NIC) change from a <code>Coming Soon</code> badge + <em>&ldquo;Feature not available yet&rdquo;</em> note to a <strong>Preview</strong> badge; the Fibre Channel card is left unbadged. The wizard logic was already fully implemented (and the Sizer already exposed iSCSI ungated) &mdash; this only corrects the now-inaccurate availability signalling.</li>
                        <li><strong>DA1 availability note</strong> &mdash; new note under the storage-type cards: <em>Fibre Channel &middot; iSCSI (Preview)</em>, requires Azure Local 2604+, plus a collapsible <strong>Supported SAN arrays</strong> list (Dell PowerStore, Pure Storage FlashArray, Hitachi VSP One, HPE Alletra MP 10000, NetApp ONTAP, Lenovo ThinkSystem) linking to the official Microsoft Learn SAN-requirements and external-storage docs.</li>
                        <li><strong>Sizer Storage Connectivity row</strong> &mdash; same one-line iSCSI Preview + 2604+ note under the dropdown.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.22.65</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">June 4, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Sizer <strong>Capacity Runway projection</strong> rewritten &mdash; accuracy fixes plus a new opt-in <strong>No/Yes dropdown</strong> that <strong>sizes the hardware for the full 5 years of compound YoY growth</strong> (issue #254) instead of just Year&nbsp;1. The single switch in <code>getGrowthFactor()</code> automatically propagates into workload totals, the node-count recommendation, the auto-scale loop, the capacity bars, the GPU bar, and the sizing notes &mdash; no per-call-site changes.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>New No/Yes dropdown: <em>Size hardware to accommodate 5 years of compound YoY growth</em></strong> (issue #254) inside the <code>&#x1F4C8; Capacity Runway</code> section. Defaults to <strong>No</strong>. Set to <strong>Yes</strong> and <code>getGrowthFactor()</code> switches from <code>(1 + pct/100)<sup>1</sup></code> to <code>(1 + pct/100)<sup>5</sup></code> &mdash; 10&nbsp;% becomes &times;1.61, 20&nbsp;% becomes &times;2.49, 30&nbsp;% becomes &times;3.71, 50&nbsp;% becomes &times;7.59. State persists through Resume, JSON import/export, Share-as-URL, and &#x1F504;&nbsp;Reset (returns to <strong>No</strong>).</li>
                        <li><strong>Capacity Runway projection &mdash; 6 accuracy fixes:</strong>
                            <ul style="margin: 4px 0 0 0; padding-left: 20px;">
                                <li>Storage column read from a non-existent <code>#usable-storage</code> element with a wrong <code>&times;&nbsp;1024</code> conversion &rarr; now reads from <code>#storage-total</code> (the capacity-bar element) with the correct <code>&times;&nbsp;1000</code> decimal-TB conversion.</li>
                                <li>Round-trip drift eliminated &mdash; the projection used to receive <em>already-grown</em> totals and divide back out, drifting +1 vCPU / +1 GB and making Year&nbsp;1 read 101&nbsp;%. The function now receives <strong>raw pre-growth totals</strong> directly from <code>calculateRequirements()</code>.</li>
                                <li><strong>Disaggregated Storage now supported</strong> &mdash; suppresses the storage utilisation column (SAN scaling isn't bounded by the cluster) and instead shows the <strong>projected SAN size required</strong> per year (e.g. <em>Year&nbsp;5: 87.3 TB SAN</em>).</li>
                                <li><strong>GPU column</strong> when any workload requests GPUs, with GPU pressure feeding into peak-utilisation.</li>
                                <li><strong>&quot;Already at capacity&quot; detection</strong> &mdash; if Year&nbsp;0 (Now) is already &ge;&nbsp;90&nbsp;%, the summary reads <em>&#x1F6AB; Already at capacity (&ge;&nbsp;90&nbsp;%) at current demand &mdash; design cannot absorb additional N&nbsp;% annual growth</em> instead of confusingly reporting zero-year runway.</li>
                                <li>Dead <code>nodeCount</code> parameter dropped from <code>updateGrowthProjection()</code>.</li>
                            </ul>
                        </li>
                        <li><strong>New testable helper <code>_computeGrowthMultiplier(pct, years)</code></strong> extracted from <code>getGrowthFactor()</code> so the compound-growth math has direct unit coverage without DOM stubs.</li>
                        <li><strong>New top-level field <code>sizeFor5YrGrowth</code> (boolean)</strong> documented in the published Sizer JSON Schema. Backwards-compatible (optional; absent / false keeps the historical Year-1 sizing).</li>
                        <li><strong>Disaggregated &rarr; Hyperconverged auto-downgrade</strong> &mdash; symmetric inverse of the existing auto-upgrade. When the cluster was auto-upgraded to Disaggregated (the <em>Deployment Type</em> dropdown still carries its <strong>AUTO</strong> badge), and workloads are later removed so the design now fits in <strong>&le;&nbsp;12 machines on standard Hyperconverged</strong> (16 &times; 0.80 headroom), the Sizer now drops <em>Deployment Type</em> back to <strong>Hyperconverged</strong> in a single step (skipping the rack-by-rack shrink) and shows a toast. A 4-machine gap between the upgrade threshold (recommendation &gt;&nbsp;16) and the downgrade threshold (recommendation &le;&nbsp;12) gives a stable [13..16] band so workloads near the boundary do not ping-pong between the two deployment types. A user who manually changed the <em>Deployment Type</em> is never disturbed.</li>
                        <li><strong>AUTO badge on Deployment Type now persists across the post-upgrade recalc</strong> &mdash; the auto-upgrade fires once and re-runs the calculation; on that second pass the upgrade branch can't re-fire (we're already disaggregated) so the badge was being wiped by <code>clearAutoScaledHighlights()</code>. That also broke the new auto-downgrade, which needs the badge to know it's allowed to drop back to HCI &mdash; so e.g. reducing memory from 2&nbsp;TB to 1&nbsp;TB per node would auto-upgrade to Disaggregated as expected, but then removing the <strong>MANUAL</strong> override on memory would land at 2 racks of 7 nodes instead of going back to Hyperconverged. The badge now persists across the recalc (same re-apply pattern already used for <code>disagg-rack-count</code> and <code>future-growth</code>), so <strong>AUTO</strong> stays visible on <em>Deployment Type</em> and the symmetric downgrade fires correctly when the trigger condition disappears.</li>
                        <li><strong>AUTO-scaled field state now survives F5 / Resume, JSON Import, and Share-via-URL</strong> &mdash; the in-memory <code>_autoScaledFields</code> Set and <code>_disaggAutoUpgraded</code> guard were not persisted in the saved Sizer state or in exported JSON, so after pressing <strong>F5</strong> and clicking <strong>Resume</strong> &mdash; or after opening a Shared URL, or after importing an exported JSON &mdash; every AUTO badge was lost (including the cluster-type badge required by the auto-downgrade). Symptom: removing a <strong>MANUAL</strong> override on <em>Memory</em> after Resume / Import / URL-load left the cluster stuck on Disaggregated, instead of dropping back to Hyperconverged like it did in the same session before the reload. The saved state and exported JSON now carry <code>autoScaledFields</code> and <code>disaggAutoUpgraded</code>; both Resume and Import re-hydrate them before the next calculation, the AUTO badges reappear, and the symmetric auto-downgrade fires correctly. Schema updated; both fields are optional and backwards-compatible, so older JSON exports continue to import cleanly.</li>
                        <li><strong>UX polish</strong> &mdash; the optional electricity-price annual cost in the <em>Estimated Power, Heat &amp; Rack Space per Instance</em> panel now shows a small grey two-line <code>Annual cost:</code>&nbsp;/&nbsp;<code>(estimated)</code> label (matching the <code>Input:</code> label above it) so the value reads clearly as e.g. <em>Annual cost: 47,041/yr</em> instead of the bare <em>47,041/yr</em>. The label only appears when the price field is populated. The matching figure in the <strong>Multi-Instance Scale-Out</strong> panel is renamed to <em>Total Annual Cost:</em>&nbsp;/&nbsp;<em>(estimated)</em> (also two-line) for consistency and to stop the cell wrapping awkwardly. The <strong>Total Annual Energy</strong> figure (both single-instance and multi-instance) now auto-scales from <code>kWh/yr</code> to <code>MWh/yr</code> at &ge;&nbsp;1&nbsp;M&nbsp;kWh, so a 10&times; scale-out reads <em>1,605.7&nbsp;MWh/yr</em> instead of <em>1,605,710&nbsp;kWh/yr</em>. Also added a small vertical gap between the <code>&#x1F4C8; Capacity Runway</code> collapsible and the <em>Azure Local Instance &mdash; Sizing Notes</em> block so the two cards no longer butt up against each other. The Capacity Runway section header itself is also renamed to <code>&#x1F4C8; Capacity Runway &mdash; 5 Year-over-Year (YoY) Additional Workload Growth Projection</code> so the 5-year horizon and the <em>additional</em> nature of the growth (on top of today's workloads) are obvious from the header alone, with the <em>Allow for Future Growth</em> tooltip updated to match.</li>
                        <li><strong>Sizer polish &mdash; final pass for this release:</strong>
                            <ul style="margin: 4px 0 0 0; padding-left: 20px;">
                                <li><strong>Growth-applied banner</strong> under the four Total Requirements cards. When <em>Future Growth</em>&nbsp;&gt;&nbsp;0&nbsp;% or the new 5-year compound switch is <strong>Yes</strong>, a small yellow tip appears explaining where the multiplier came from &mdash; e.g. <em>&quot;Totals above include 20&nbsp;% YoY growth compounded over 5 years (&times;2.49) &mdash; hardware is sized for the full 5-year horizon.&quot;</em> &mdash; so the difference between raw workload demand and the hardware-sizing target is no longer invisible. Hidden when both growth&nbsp;=&nbsp;0&nbsp;% and years&nbsp;=&nbsp;1.</li>
                                <li><strong>Disaggregated auto-rack-scale toast wording</strong> now reads <em>&quot;exceeds N racks capacity&quot;</em> instead of <em>&quot;exceeds (N &times; 16)-machine capacity&quot;</em>, and reports the <strong>final</strong> rack count after the recursive recalc settles (a 6&nbsp;&rarr;&nbsp;7&nbsp;&rarr;&nbsp;8 cascade only shows the innermost toast).</li>
                                <li><strong>Auto rack-scale now climbs all the way to 8 racks</strong> (was hard-capped at 4). The cap was redundant because the caller already respects a MANUAL pin on <em>Number of Racks</em>. <strong>Crucially, the bump-walk skips rack counts that don't add capacity</strong> &mdash; per-rack cap is non-monotonic (1&ndash;4 racks &rarr; 16/rack&nbsp;=&nbsp;64 total; 5&nbsp;&rarr;&nbsp;60; 6&nbsp;&rarr;&nbsp;60; 7&nbsp;&rarr;&nbsp;63; 8&nbsp;&rarr;&nbsp;64), so from 5 racks (60) auto jumps straight to 7 (63) skipping the no-op 5&nbsp;&rarr;&nbsp;6 step. From 4 racks (already at the 64-machine architectural max) auto correctly does nothing &mdash; no later N has a higher cap.</li>
                                <li><strong>MANUAL-override capacity warning</strong> on Disaggregated now suggests <em>increasing Number of Racks</em> when it would genuinely help (over-utilised resource is Compute or Memory, <em>Number of Racks</em> is pinned at MANUAL, the cluster is at its per-rack cap, and a higher rack count exists whose total capacity is strictly greater than current). Stays silent when the only over-utilised resource is Storage (SAN-backed, more racks don't help) or when no later N would beat the current total cap.</li>
                                <li><strong>Multi-Instance Scale-Out &mdash; SAN-power note on Disaggregated</strong> &mdash; the multi-instance summary panel now shows the same <em>&quot;SAN storage appliance/array power is not included &mdash; consult your SAN vendor&quot;</em> callout that already appears on the per-instance power panel, but only when the deployment type is <em>Disaggregated Storage</em>, so the omission isn't lost when reading the cross-instance roll-up.</li>
                            </ul>
                        </li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.22.64</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">June 4, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Disaggregated Storage Sizer <strong>auto-scales the rack count both ways</strong> &mdash; up when the conservative node loop has hit the per-rack machine cap with utilisation still &ge;&nbsp;90&nbsp;% (preferring more racks / machines over escalating to 3-4&nbsp;TB DIMMs), and <strong>back down when workloads shrink or are removed</strong> and the workload comfortably fits at fewer racks &mdash; and renames the per-rack dropdown label to <strong>Physical Machines per Rack</strong> to match the wider Sizer &quot;Nodes &rarr; Physical Machines&quot; terminology refresh.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Disaggregated rack auto-scale (up)</strong> &mdash; when the cluster type is <em>Disaggregated Storage</em>, the user has <strong>not</strong> manually pinned <em>Number of Racks</em>, and the conservative auto-scale loop has reached the per-rack machine cap (<code>rackCount &times; 16</code>) with utilisation still &ge;&nbsp;90&nbsp;% on any resource (CPU / memory / storage / GPU), the Sizer now bumps <em>Number of Racks</em> up (1 &rarr; 2 &rarr; 3 &rarr; 4, capped at 4 racks) <strong>before</strong> falling through to aggressive memory / ratio escalation. This is the &quot;prefer more racks over higher DIMMs&quot; weighting &mdash; adding a rack of cheap 2&nbsp;TB machines is preferred over jumping to 3-4&nbsp;TB DIMMs at the same machine count. The dropdown gets a persistent <strong>AUTO</strong> badge, <em>Number of Physical Machines</em> is rebuilt for the new rack count, and the Sizer re-runs the calculation. An info toast confirms the change. <strong>Going beyond 4 racks (5&ndash;8) stays a manual decision</strong> because that forces fewer machines-per-rack (5 &rarr; 12, 6 &rarr; 10, 7 &rarr; 9, 8 &rarr; 8) &mdash; a real fabric / floor-space change.</li>
                        <li><strong>Symmetric rack auto-shrink (down)</strong> &mdash; when workloads are removed or shrunk and the rack count was previously AUTO-set (user still hasn't pinned it), the Sizer now drops one rack tier per recalc if the workload fits at (<code>currentRacks &minus; 1</code>) racks with <strong>&ge;&nbsp;20&nbsp;% headroom</strong>. Single-step + 20&nbsp;% buffer prevents oscillation at the boundary (e.g. a workload right at 32 nodes won't ping-pong between 2 and 3 racks). Manually-chosen rack counts are never disturbed.</li>
                        <li><strong>Dropdown label rename: <em>Nodes per Rack</em> &rarr; <em>Physical Machines per Rack</em></strong> in the Sizer's Disaggregated Storage view, matching the wider v0.22.63 &quot;Nodes &rarr; Physical Machines&quot; terminology refresh for physical-server references. The dropdown <em>values</em> themselves (e.g. &quot;16 Nodes per Rack (32 total)&quot;) are intentionally <strong>unchanged</strong> because failover-cluster terminology still uses &quot;Node&quot;.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.22.63</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">June 4, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Splits <strong>Multi-Instance Scale-Out</strong> into its own metric pair &mdash; <strong>Total Annual Energy (kWh/yr)</strong> plus an optional, currency-agnostic <strong>Electricity Price &rarr; Total Annual Cost</strong> input independent of the per-instance one &mdash; and now <strong>persists</strong> the <em>Number of Instances</em> and both Electricity Price boxes across page reloads, <strong>Resume</strong>, &#x1F504; <strong>Reset</strong>, <strong>Share Sizer Config as URL</strong>, and JSON import/export. Also completes the <strong>Sizer terminology refresh</strong> from "Node" &rarr; "Physical Machine" for physical-server references, refreshes the <strong>first-visit Help tour</strong>, defaults <strong>Allow for Future Growth</strong> to <strong>10&nbsp;%</strong> with an AUTO/MANUAL badge, aligns <strong>Storage Resiliency</strong> wording (50&nbsp;% / 33&nbsp;% efficiency), and adds the three new Multi-Instance fields to the published Sizer JSON Schema.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Multi-Instance Scale-Out &mdash; Total Annual Energy &amp; optional Total Annual Cost</strong> &mdash; the multi-instance summary now shows a <strong>Total Annual Energy (kWh/yr)</strong> figure derived from per-instance annual energy &times; number of instances, plus a new optional, currency-agnostic <strong>Electricity Price (per kWh)</strong> input that drives a <strong>Total Annual Cost</strong> value (<code>per-instance annualKwh &times; instances &times; price</code>). The multi-instance price sits on its own line under the energy figure with an &quot;Input:&quot; hint and an &#9432; tooltip, and is fully independent of the per-instance Electricity Price already in the <em>Estimated Power, Heat &amp; Rack Space per Instance</em> panel &mdash; leave either, both, or neither populated.</li>
                        <li><strong>Persistence for Multi-Instance Scale-Out controls + the per-instance Electricity Price</strong> &mdash; the <em>Number of Instances</em> dropdown, the per-instance Electricity Price, and the multi-instance Electricity Price are now part of <code>getSizerState()</code> so they save to <code>localStorage</code> on every change and recalc, and are restored by both <strong>Resume</strong> (from the banner) and <strong>Apply</strong> (from JSON / URL import). That means <strong>Share Sizer Config as URL</strong> and <strong>Import / Export JSON</strong> also round-trip them. Previously they all reverted to defaults on reload.</li>
                        <li><strong>Sizer terminology refresh &mdash; "Nodes" &rarr; "Physical Machines"</strong> for physical-server references throughout the Sizer (user-facing labels, hardware-requirement summaries, sizing notes, power &amp; rack-unit breakdowns, GPU lock tooltips, host-overhead notes, Word export, and the 3D rack legend / per-server tile labels). <strong>Failover-cluster terminology stays as "Node"</strong> wherever it refers to the cluster role rather than the hardware (e.g. the <em>Single Node</em> deployment type, the <em>1&ndash;16 Nodes</em> / <em>N Nodes per Rack</em> dropdown values, <em>cluster node</em>, <em>witness node</em>, <em>storage node</em>, <em>worker node</em>, <em>AKS Arc node pools</em>).</li>
                        <li><strong>Sizer first-visit Help tour refreshed</strong> &mdash; the three-step onboarding modal now reflects current Sizer capabilities: the <em>Workload Modelling</em> tile lists every supported workload (VM, AKS Arc, AVD, GHEL, SQL, Foundry, File Server); the <em>Deployment Types</em> tile lists <strong>Single Node, Hyperconverged, Rack-Aware Cluster, Disaggregated Storage, or ALDO Management Cluster</strong> (matching the actual dropdown order); <em>Auto-Save &amp; Import/Export</em> mentions the <strong>RVTools</strong> estate import; the <em>Pro Tips</em> page documents the <strong>10&nbsp;% Future Growth default</strong>, the <strong>Multi-Instance Scale-Out</strong> view, and the <em>Auto-Scaling</em> rule that the engine grows cores / memory / disks per machine before adding more machines. Onboarding key bumped so existing visitors see the refreshed tour once.</li>
                        <li><strong>Sizer &quot;Allow for Future Growth&quot; now defaults to 10&nbsp;% (recommended)</strong> &mdash; first-time visitors see a realistic sizing envelope instead of <em>No additional growth</em>. The dropdown shows an <strong>AUTO</strong> badge on fresh load so it's clear the 10&nbsp;% is a recommended default; any change &mdash; including switching back to <em>No additional growth</em> &mdash; replaces it with a <strong>MANUAL</strong> badge so an explicit &quot;no growth&quot; choice is preserved and visible. Dismissing the MANUAL badge with &times; reverts the dropdown back to the <strong>AUTO 10&nbsp;%</strong> default. Restoring a previous Sizer session leaves the saved value untouched and shows no badge.</li>
                        <li><strong>Storage Resiliency dropdown wording aligned</strong> &mdash; <em>Two-way Mirror (50% efficiency)</em> / <em>Three-way Mirror (33% efficiency)</em> now match the existing <em>Four-way Mirror (25% efficiency)</em> (rack-aware) and <em>Three-way Mirror (33% efficiency)</em> (ALDO Management) labels in both the static 2-node default and the dynamic 2-node rebuild path. The previous mixed <em>(min N nodes)</em> / <em>(N% efficiency)</em> wording was inconsistent.</li>
                        <li><strong>&quot;Info: Sizer hardware scaling weighting logic&quot; link moved to its own line</strong> under the <em>Physical Machine(s) &mdash; Example Hardware Configuration</em> section description so it's easier to spot and no longer crowds the first sentence.</li>
                        <li><strong>&#x1F504; Reset now clears Multi-Instance Scale-Out controls</strong> back to their defaults (Number of Instances &rarr; 1, per-instance Electricity Price &rarr; blank, multi-instance Electricity Price input &rarr; blank, cached multi-instance price &rarr; empty), matching the rest of <code>resetScenario()</code>'s clean-slate behaviour.</li>
                        <li><strong>Three new top-level fields documented in the published Sizer JSON Schema</strong> (<code>docs/json-schema/odin-sizer.schema.json</code>) &mdash; <code>instanceCount</code>, <code>powerPriceInput</code>, <code>multiPowerPriceInput</code>. Backwards-compatible (the fields are optional). The schema-drift CI guard picks them up automatically as part of <code>getSizerState()</code>.</li>
                        <li><strong>Fix: Sizer Number of Physical Machines dismiss-&times; now cascades cleanly to resiliency</strong> &mdash; clicking the dismiss-&times; on the <strong>MANUAL</strong> badge for <em>Number of Physical Machines</em> now resets the dropdown to the current cluster type's minimum (1 / 2 / 3) <strong>and</strong> re-runs the resiliency-options + cluster-info refresh, so the <strong>Storage Resiliency</strong> dropdown immediately reflects the new node count (e.g. a 3-way mirror that's no longer valid at 2 machines is removed) instead of leaving a stale combination on screen.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.22.62</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">June 3, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Adds <strong>GitHub Enterprise Local (GHEL)</strong> as a first-class Sizer workload type with tier-driven sizing and Advanced HA replica configuration, introduces a <strong>Sizer hardware scaling weighting logic</strong> info popup so users can see how the auto-scaler picks node count / memory / ratio / cluster type, and adds a <strong>memory-density 2-node &rarr; 3-node soft preference</strong> so a high-RAM 2-node cluster is auto-bumped to 3 nodes for a stronger 3-way mirror.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>GitHub Enterprise Local (GHEL) workload</strong> &mdash; new Sizer tile with <strong>tier-driven sizing</strong> (Trial through 8000&ndash;10000 seats from the GHES minimum recommended requirements), HA Yes/No basic dropdown, and an <em>Advanced configuration</em> panel for picking 0&ndash;7 replicas (1 primary + N) with a link to the GHES HA docs and a throughput note. Workload-card detail line shows the topology (HA pair, Primary + N replicas) and includes a <code>(sizing info)</code> link straight to the GHES reference.</li>
                        <li><strong>&quot;Info: Sizer hardware scaling weighting logic&quot; popup</strong> &mdash; new inline blue link in the <em>Physical Node(s) &ndash; Example Hardware Configuration</em> section opens a modal that documents the auto-scaler's rules in order: prefer-more-nodes-over-bigger-nodes (1.5 TB / 2 TB memory cap), cores &rarr; sockets &rarr; ratio escalation, two-pass memory limits (1.5 TB conservative / 4 TB aggressive), the new 768 GB / 2-node &rarr; 3-node preference, the auto-upgrade to Disaggregated Storage at 16 nodes, and the step-back-down reduction loop &mdash; plus an explicit override note: every auto-decision is advisory and manually setting any field locks that choice.</li>
                        <li><strong>2-node memory-density 3-node preference</strong> &mdash; when the conservative auto-scale pass lands on exactly 2 nodes but per-node memory has climbed above 768 GB, the Sizer now auto-bumps to 3 nodes and re-runs auto-scale so per-node memory drops to the next-lower DIMM tier. This unlocks a <em>three-way mirror</em> (full data redundancy after any single node failure) and spreads workloads across smaller, cheaper DIMMs. Only runs when conservative scaling already succeeded, the user has not pinned the node count, and the 3-node solution stays under 90&nbsp;% utilisation; otherwise the Sizer reverts to 2 nodes.</li>
                        <li><strong>SIZER_VERSION bumped 1 &rarr; 2</strong> to reflect the new <code>tier</code> / <code>ha</code> / <code>replicas</code> fields on GHEL workloads in the Sizer export payload. The importer continues to accept v1 payloads (forward-compatible). ESLint clean; HTML validation clean; full suite passes <strong>1,325 / 1,325</strong>.</li>
                        <li><strong>Foundry Local references refreshed for Build 2026</strong> &mdash; updated the SLM / LLM model-class examples in the Sizer to the current Foundry Local catalog (Phi-4, Phi-4-reasoning, gpt-oss-20b, gpt-oss-120b (vLLM-only), Mistral-7B-v0.2, DeepSeek-R1 7b/14b, Qwen3, NVIDIA Nemotron, Whisper), clarified the <strong>ONNX-GenAI (CPU or GPU) vs vLLM (GPU only)</strong> engine choice, called out <strong>multi-node inference</strong> scheduling across cluster-wide GPU / CPU capacity, and refreshed the <em>Learn more</em> links block &mdash; now includes <a href="https://learn.microsoft.com/en-us/azure/azure-sovereign-clouds/private/foundry-local/what-is-foundry-local-on-azure-local" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">What is Foundry Local on Azure Local?</a>, <a href="https://learn.microsoft.com/en-us/azure/azure-sovereign-clouds/private/azure-local/ai-workloads-overview" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">AI workloads on Azure Local (overview)</a>, the <a href="https://aka.ms/build26blog" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">Build 2026 announcement</a>, <a href="https://techcommunity.microsoft.com/blog/azurearcblog/scale-on-prem-ai-with-foundry-local-on-azure-local-multi-node-inference-and-vllm/4516692" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">Multi-node inference, vLLM &amp; expanded model catalog</a>, and <a href="https://aka.ms/AgentsAndToolsBuildBlog2026" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">Agentic Retrieval, Knowledge &amp; Chat UI in Foundry Local</a>.</li>
                        <li><strong>Privacy footer refreshed + analytics opt-out added</strong> &mdash; the footer on all 5 pages (Designer, Sizer, ARM, Report, ToR Switch) now clearly states that user inputs / configurations / template data stay in the browser and discloses that anonymous integer-only usage counters (page views and feature use, no IP / identifier) are incremented to populate the header stats. A new <strong>Page views opt-out</strong> checkbox sits in the top navigation bar (right of the light/dark theme toggle) &mdash; preference persisted in <code>localStorage</code> (<code>odin-analytics-opt-out=1</code>) &mdash; and analytics also auto-disables when the browser sends <code>navigator.doNotTrack</code> or <code>navigator.globalPrivacyControl</code>. Footer links to the <a href="https://github.com/Azure/odinforazurelocal/blob/main/js/analytics.js" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">analytics source</a> for transparency.</li>
                        <li><strong>Fix: Sizer &quot;VM cannot be placed on a single machine&quot; false positive for Total VM Requirements input</strong> &mdash; the per-VM placement validator compared the workload's <code>vcpus</code> / <code>memory</code> fields against per-node capacity, but in <strong>Total VM Requirements</strong> input mode those fields hold the fleet-wide totals (with <code>count = 1</code>), not the spec of any individual VM. A modest 1000-VM fleet totalling 4000 vCPUs / 16&nbsp;000 GB was therefore flagged with a red &quot;&#x1F6AB; This VM cannot be placed on a single machine&quot; note, fired the <em>&quot;One or more VMs exceed per-machine capacity&quot;</em> toast, and blocked the <strong>Configure in Designer</strong> button. The check now runs only for <code>inputMode === 'per-vm'</code> workloads, where per-VM semantics actually hold.</li>
                        <li><strong>Sizer 3D Hardware Visualization &mdash; consistent default zoom for single-rack deployments</strong>, regardless of server / node count. Previously the single-rack camera distance scaled by node count, so the empty default 2-node page looked noticeably smaller / further away than the post-calculation view of a busy 8&ndash;16-node rack. Single-rack mode now uses one fixed camera distance so the full 42U rack body (plus the core switch above) fills the frame identically on first load and after any calculation. Pure camera-distance tweak; look-at target, tilt, camera angle, and the multi-rack / rack-aware / disaggregated / two-row layouts are all unchanged.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.22.61</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">June 2, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Documents ODIN's export/import format as machine-readable <strong>JSON Schemas</strong> and hardens the importers (<a href="https://github.com/Azure/odinforazurelocal/issues/237" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">issue #237</a>). The Designer and Sizer each get their own draft-07 schema so designs can be validated and automated offline. Also bundles a few Sizer import/reset UX fixes.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Two JSON Schemas</strong> &mdash; one for the Designer export (<code>version</code> / <code>exportedAt</code> / <code>state</code>) and one for the Sizer export (<code>_meta</code> / <code>data</code>, with a <code>workloads</code> model keyed by workload type). Both forward-compatible, self-documenting, and published so they can be referenced by URL in a <code>$schema</code> key.</li>
                        <li><strong>Format docs</strong> &mdash; how to validate an ODIN export from CI, Terraform, or any language (ajv, python-jsonschema, VS Code) with no ODIN code required.</li>
                        <li><strong>Schema-drift tests</strong> &mdash; CI fails if a Designer or Sizer state field changes without the matching schema being updated, so the published schemas stay accurate.</li>
                        <li><strong>Import hardening</strong> &mdash; prototype-pollution guard (Designer) and workload-shape validation (Sizer), with non-blocking warnings for unknown fields so existing files keep working.</li>
                        <li><strong>Sizer Estimated Power &mdash; Annual Energy (kWh/yr) + optional running cost</strong> &mdash; the <em>Estimated Power, Heat &amp; Rack Space</em> panel now shows an estimated yearly energy figure (total Watts run 24/7/365) and an optional, currency-agnostic <strong>Electricity Price (per kWh)</strong> box that estimates the annual running cost in whatever currency you enter (with an &#9432; hover tip), alongside the existing per-machine Watts, total Watts, and BTU/hr.</li>
                        <li><strong>Sizer import / reset UX fixes</strong> &mdash; importing a Sizer Configuration JSON now confirms with a toast; the RVTools cluster picker no longer forces a selection (you can clear the last cluster); and <em>Reset</em> from a Disaggregated Storage config now properly hides the <em>Number of Racks</em> / <em>Storage Connectivity</em> rows.</li>
                        <li><strong>3D Sizer SAN overlap &amp; disaggregated text fixes</strong> (<a href="https://github.com/Azure/odinforazurelocal/issues/245" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">issue #245</a>) &mdash; the 3D rack view no longer draws the first node overlapping the SAN appliance by 1U on Disaggregated Storage deployments, and the <em>host compute overhead</em> assumptions text no longer references the S2D stack / Software Storage Bus / storage-repair headroom for external-SAN hosts (the reservation math is unchanged).</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.22.55</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">June 2, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Adds <strong>RVTools Excel import</strong> to the Sizer (<a href="https://github.com/Azure/odinforazurelocal/issues/230" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">issue #230</a>) &mdash; turn a VMware RVTools <code>.xlsx</code> export into Sizer workloads in a few clicks, entirely client-side &mdash; and fixes a node-count sizing bug.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>RVTools import tab + &#x1F4CA; toolbar button</strong> &mdash; reads <code>vInfo</code> (and <code>vCluster</code> / <code>vHost</code> when present), summarises each source cluster (VMs, vCPU, memory, storage, hosts) with a whole-file totals banner.</li>
                        <li><strong>Pick one or more clusters</strong> &mdash; selecting several consolidates into one cluster (grouped bands merge; per-VM lists concatenate), seeding a generic <em>Consolidated</em> name. A <strong>select-all</strong> checkbox in the picker header ticks every cluster at once.</li>
                        <li><strong>Two modes</strong> &mdash; Grouped (bands by vCPU / RAM size class) and Per-VM (one workload per VM). Privacy: VM names appear <strong>only</strong> in Per-VM mode and no RVTools data leaves the browser.</li>
                        <li>Choose <strong>Provisioned</strong> or <strong>In Use</strong> storage, optionally include powered-off VMs (templates excluded). A new editable <strong>Cluster Name</strong> field carries through <strong>Sizer &rarr; Designer &rarr; ARM</strong>. Excel parsing via <strong>SheetJS Community 0.20.3</strong>, vendored locally and lazy-loaded with a pinned SHA-256.</li>
                        <li><strong>Fixed</strong>: the auto-scale node loops now use the same S2D-aware host reserve as the <em>&gt;90% capacity</em> banner, so a recommended config no longer trips its own warning on high-memory nodes (e.g. 1536 GB/node now recommends 3 nodes, not 2 at 95%).</li>
                        <li>Clearer Sizer labels (<em>Total</em> &rarr; <em>Required</em>, a <em>Number of Workloads</em> box, the per-node heading now states the active <em>X:1</em> overcommit ratio). ESLint clean; HTML validation clean; full suite passes <strong>1,314 / 1,314</strong>.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.22.01</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">June 1, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Improves the Sizer's <strong>physical-host compute reserve / overhead model</strong> (<a href="https://github.com/Azure/odinforazurelocal/issues/232" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">issue #232</a>), reorients the <strong>rack-layout diagrams</strong> bottom-up (<a href="https://github.com/Azure/odinforazurelocal/issues/233" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">#233</a>), removes <strong>Low Capacity</strong> (<a href="https://github.com/Azure/odinforazurelocal/issues/234" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">#234</a>), and refines the <strong>imported Azure Local instance</strong> experience (<a href="https://github.com/Azure/odinforazurelocal/issues/235" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">#235</a>).</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>S2D-aware host reserve</strong> &mdash; sized by cluster type and storage shape instead of a flat percentage: CPU <code>max(ceil(20%), 2)</code> (ALDO management) / <code>max(ceil(10%), 1)</code> (disaggregated) / <code>max(ceil(10%), 2)</code> (standard S2D); memory base 32 GB (S2D) or 24 GB (disaggregated) + <code>ceil(4 GB &times; cacheTB)</code> + 64 GB when ALDO management is hosted, floored at 8% of host RAM. A new collapsible <em>assumptions &amp; math</em> section shows the tables.</li>
                        <li><strong>Bottom-up rack diagrams</strong> &mdash; all four <code>report/rack-svg.js</code> generators, the 3D view, and the wizard preview stack servers from the bottom up (switches stay at the top); real Designer node names surface via new <code>getRackNodeLabel()</code> / <code>getRackTorLabel()</code> helpers.</li>
                        <li><strong>Low Capacity removed</strong> (#234) &mdash; gone from Designer and Sizer (Designer now offers 5 templates) and the cluster-type mapping helpers.</li>
                        <li><strong>Imported instance refinements</strong> (#235) &mdash; imported CPU / memory / disk / node count locked to MANUAL; the overcommit ratio still escalates (4&rarr;5&rarr;6) on a fixed cluster; a new <strong>Disaggregated Storage</strong> import option greys out the S2D disk picker; the import disk-size dropdown matches the Sizer; <em>Parse &amp; Preview</em> hides after a clean parse.</li>
                        <li><strong>Report security controls</strong> &mdash; the report always lists all seven controls as Enabled / Disabled. ESLint clean; HTML validation clean; all <strong>1,240 / 1,240</strong> tests pass.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.21.14</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">May 20, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Adds the <strong>Microsoft 365 Local &mdash; Medium-Scale</strong> reference architecture to the <em>Microsoft Sovereign Private Clouds</em> page (Knowledge tab), and groups co-located single-node clusters into shared rack cards.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Medium-Scale</strong>: 2 single-node Azure Local clusters hosting Exchange mailbox servers (one shared rack card) + 1 three-node cluster hosting Exchange Edge Transport, SharePoint, Skype for Business and SQL &mdash; 3 clusters / 5 servers, drawn as 2 cards.</li>
                        <li><strong>Large-Scale refinement</strong>: the 4 single-node Exchange mailbox clusters now share one card (Servers 1-4) and the 2 Edge Transport clusters share another (Servers 5-6); the 3-node cluster keeps its own card.</li>
                        <li>Inside each merged card, every server sits in its own dashed <em>Cluster N</em> sub-frame, making clear each is an independent single-node cluster (own quorum + S2D pool).</li>
                        <li>AD, Firewall, Load Balancer and the management-network router remain infrastructure components, not separate clusters. Storage fixed at <strong>S2D (local)</strong>.</li>
                        <li>The on-screen SVG and PowerPoint export pick up the variant automatically via <code>tpl.scaleVariants</code>. ESLint clean; HTML validation clean; full suite passes.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.21.13</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">May 12, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Cosmetic fix on the <strong>Microsoft Sovereign Private Clouds</strong> reference architectures page (Knowledge tab).</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li>The <em>Azure Local Cluster (up to 128 nodes)</em> title no longer shows a misleading <code>*</code> (Coming soon) suffix &mdash; 128 nodes is documented and supported.</li>
                        <li>Removed the stray <code>comingSoon: true</code> flag from the <code>cluster-128</code> entry in <code>cardForScale()</code>; both the SVG diagram and the PowerPoint export render the title cleanly.</li>
                        <li>The unrelated <em>logical-isolation</em> tenancy <em>Coming soon</em> badge was left untouched. ESLint clean; HTML validation clean; all <strong>1,246 / 1,246</strong> tests pass.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.21.12</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">May 12, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Two bug fixes plus a wizard quality-of-life feature &mdash; closes <a href="https://github.com/Azure/odinforazurelocal/issues/221" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">issue #221</a> and <a href="https://github.com/Azure/odinforazurelocal/issues/223" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">issue #223</a>.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Designer &middot; Step 15 "&#x1FA84; Auto-fill from Node IPs"</strong> &mdash; one click derives the Infrastructure CIDR, Default Gateway, and Infra IP Pool start/end from the Step 12 Node IPs; gateway prefers <code>.1</code>, the pool is 6 IPs placed past the highest node IP with headroom; manually edited fields are kept and reported in a toast.</li>
                        <li><strong>Designer &middot; Step 15 live "Infrastructure Subnet Utilisation" diagram</strong> &mdash; a horizontal bar (Default Gateway / Infra IP Pool / Node IPs / Unused) now renders inline as you type; the same SVG is added to the Configuration Report. Single source of truth in new <code>js/subnet-utilization.js</code>.</li>
                        <li><strong>Disaggregated rack diagram &mdash; single-rack overlap/clipping fixed</strong> in both the wizard preview (<code>js/disaggregated.js</code>) and the report (<code>report/rack-svg.js</code>): both now compute a content-aware width floor, centre the rack column, and span the SAN/iSCSI boxes full width.</li>
                        <li>ESLint clean; HTML validation clean; all <strong>1,246 / 1,246</strong> tests pass.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.21.11</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">May 12, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);"><strong>Sizer hardware-options alignment with the Azure Local Solutions Catalog</strong> (closes <a href="https://github.com/Azure/odinforazurelocal/issues/226" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">issue #226</a>).</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li>New build-time gap check (<code>scripts/catalog-gap-check.js</code>) compares every Sizer dropdown against a captured catalog snapshot and writes a gap report after the test suite.</li>
                        <li>Adds <strong>NVIDIA A100</strong> (80 GB / 300 W / MIG up to 7 slices &mdash; stops at <code>1/8</code>, no <code>1/16</code>) and <strong>NVIDIA A40</strong> (48 GB / 300 W / vGPU up to 16 partitions).</li>
                        <li><strong>xeon-5th</strong> extended to <strong>128 cores/socket</strong>; <strong>xeon-6</strong> adds <strong>36</strong> and <strong>80</strong> core options.</li>
                        <li><strong>40-drive capacity nodes</strong> (single- and two-tier); capacity sizes <strong>8 / 12 / 16 / 20 TB</strong>; cache size <strong>12.8 TB</strong>. Memory ceiling intentionally held at 4 TB/node.</li>
                        <li>ESLint clean; HTML validation clean; all <strong>1,171 / 1,171</strong> tests pass.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.21.10</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">May 12, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Polish release for the <strong>Microsoft Sovereign Private Clouds reference architectures</strong> page (Knowledge tab) and its PowerPoint export.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Tenant header alignment unified</strong> &mdash; strict and logical-isolation cards share the same label-above + dashed-border + chip layout so workload areas align across a row.</li>
                        <li><strong>SAN-using clusters grouped together</strong> &mdash; a stable sort moves SAN clusters to the left of each band so the SAN cylinder anchors only those cards.</li>
                        <li><strong>Microsoft 365 Local now uses the official M365 SVG logo</strong> (public-domain, Wikimedia Commons) on both the card and the PPT hero.</li>
                        <li><strong>PPT overview slide</strong> uses shorter scale labels in a wider auto-shrinking pill; <strong>PPT per-purpose slide</strong> gains compact TENANCY / STORAGE tiles + a wide SCALE panel. "RECOMMENDED" badge removed from the connectivity step.</li>
                        <li>ESLint clean; HTML validation clean; all 1,160 tests pass; PPTX smoke test valid.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.21.09</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">May 12, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);"><strong>Bug fix</strong> &mdash; resolves <a href="https://github.com/Azure/odinforazurelocal/issues/222" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">issue #222</a> on Designer Step 16 (<em>Storage Pool Configuration</em>).</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li>The <strong>SAN Volume LUN ID</strong> inputs were shown whenever <strong>InfraOnly</strong> was selected, regardless of architecture &mdash; but they only apply to the <strong>Disaggregated</strong> (<code>create-cluster-san</code>) template, so Hyperconverged users couldn't fill them in.</li>
                        <li>The visibility check in <code>syncStoragePoolUi()</code> is now gated on <code>state.architecture === 'disaggregated'</code> only; HCI users (Express / InfraOnly / KeepStorage) see only the storage-pool choice cards.</li>
                        <li>Purely a DOM-visibility fix &mdash; no state-machine, validation, or ARM-generation changes. New test covers all four (architecture &times; config) combinations. ESLint clean; all 1,160 tests pass.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.21.08</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">May 11, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);"><strong>Security maintenance release</strong> &mdash; no functional or user-facing changes.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li>Bumps the transitive <code>fast-uri</code> dependency to <code>&gt;= 3.1.2</code> via a <code>package.json</code> override, clearing two high-severity Dependabot alerts: <strong>CVE-2026-6321</strong> (path traversal) and <strong>CVE-2026-6322</strong> (host confusion).</li>
                        <li><code>fast-uri</code> is pulled in transitively (<code>html-validate &rarr; ajv</code>, <code>stylelint &rarr; table &rarr; ajv</code>) and used only by local lint tooling &mdash; never bundled into the published site.</li>
                        <li><code>npm audit</code> reports <strong>0 vulnerabilities</strong>; ESLint clean; all 1,156 tests still pass.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.21.07</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">May 6, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Polishes the <strong>Microsoft Sovereign Private Clouds reference architectures</strong> page (Knowledge tab) with targeted refinements.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>AVD &harr; Disconnected guard</strong>: choosing <em>Azure Virtual Desktop</em> disables the <em>Disconnected / Air-gapped</em> card (AVD needs the Azure control plane) and force-flips connectivity back to <em>Connected</em> if needed.</li>
                        <li><strong>Foundry Local cluster diagram</strong>: the AKS Cluster container nests an inner Foundry Local sub-container with Edge RAG / Video Indexer tiles; GPUs get a dedicated tile in the physical-hardware palette.</li>
                        <li><strong>AVD Session Host Cluster</strong>: workloads simplified to AVD session hosts, FSLogix profiles, and AVD VMs.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.21.06</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">May 6, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Restyles the <strong>Configuration Report PowerPoint export</strong> (Designer's <em>Download PowerPoint</em> button) to match the dark-mode identity of the reference-architectures PPTX export.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li>Both ODIN decks now share one look &mdash; dark <code>#0A0A0F</code> backgrounds, white titles with a blue accent underline, rounded content cards with shadows, ODIN logo top-right, and a centered cover with a large 2.2&Prime; logo.</li>
                        <li><strong>Bullet content and rasterized SVG diagrams are unchanged</strong> &mdash; only layout, palette, and chrome were rebuilt.</li>
                        <li>The deck is now assembled fully in the browser with no network round-trip to the old <code>.potx</code> template.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.21.05</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">May 6, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Adds an <strong>"About this architecture" slide</strong> to the PowerPoint export on the <em>Microsoft Sovereign Private Clouds reference architectures</em> page (Knowledge tab).</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li>Carries the same on-screen narrative (overview, control-plane explanation, per-purpose notes), so the deck reads <strong>Cover &rarr; About &rarr; Diagram &rarr; Control Plane &rarr; Summary &rarr; per-purpose</strong>.</li>
                        <li>Body font auto-shrinks (12 &rarr; 11 &rarr; 10 &rarr; 9 pt) as content grows, so multi-purpose architectures still fit one 16:9 slide.</li>
                        <li>Generated entirely client-side via the already-vendored JSZip 3.10.1.</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.21.04</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">May 6, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Adds three new top-level <strong>AI workload types</strong> to the Sizer &mdash; <strong>Foundry Local (Preview)</strong>, <strong>Edge RAG (Preview, enabled by Azure Arc)</strong>, and <strong>Azure AI Video Indexer enabled by Arc (Preview)</strong> &mdash; alongside Azure Local VMs, AKS Arc, and AVD.</p>
                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: var(--text-secondary);">
                        <li><strong>Foundry Local</strong> sizes per-replica model serving (Small SLM / Medium SLM / Large LLM / Custom + ONNX-GenAI or vLLM engine); examples lead with OpenAI gpt-oss-20b (Medium) and gpt-oss-120b (Large).</li>
                        <li><strong>Edge RAG</strong> sizes a turnkey 4-VM RAG pipeline (LLM + embeddings + vector DB) in GPU mode (4&nbsp;&times; NC8_A2 / NC8_A16) or CPU mode, with vector-DB storage scaling from your corpus size.</li>
                        <li><strong>AI Video Indexer</strong> sizes Microsoft's published Minimum / Recommended cluster-wide tiers on AKS Arc. All three round-trip through JSON, share URLs, the Designer hand-off, and Reports, with animated <em>Preview</em> banners and hover tooltips.</li>
                        <li><strong>UX polish</strong>: AUTO sizing enforces a 24-core/node minimum when GPUs are on multi-node clusters; fixed the misleading "based on undefined requirements" GPU message; mobile 3D rack no longer overlaps the brand badge.</li>
                        <li>Top navigation reordered to <strong>Knowledge | Sizer | Designer | ToR Switch</strong>; the reference-architectures page is now first in Knowledge and gains a <strong>"Share Architecture as URL"</strong> button (with property-key whitelisting to satisfy CodeQL <code>js/prototype-polluting-assignment</code>).</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.05); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.21.03</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">May 6, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">New <strong>Microsoft Sovereign Private Clouds reference architectures</strong> page in the Knowledge tab (Preview). A purpose-driven picker (Azure Local, M365 Local, GitHub Enterprise Local, AVD, Foundry Local) builds a live SVG diagram and exports a multi-slide editable PowerPoint generated entirely client-side via JSZip. No backend, no upload — diagram, icons, cover slide, control-plane slide, and per-purpose narrative are all assembled in the browser.</p>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🧭 New page — Microsoft Sovereign Private Clouds reference architectures (Preview)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Purpose picker</strong>: pick one or more business purposes — Azure Local (general-purpose VMs / AKS Arc), Microsoft 365 Local, GitHub Enterprise Local, Azure Virtual Desktop, Foundry Local — and choose connectivity (connected vs disconnected / air-gapped), tenancy (strict vs logical isolation), and topology (single node, up to 16 / 64 / 128 nodes).</li>
                        <li><strong>Live SVG diagram</strong>: renders an Azure cloud band, a Distributed location band, and one workload band per selected purpose with cluster cards, workload tiles, and real cluster icons. M365 Local renders Small-Scale (single 3-node cluster) and Large-Scale (7 single/three-node clusters) variants from the SPC L300 deck. Foundry Local shows the model-family logos (DeepSeek / Microsoft / OpenAI / Qwen / Mistral / BYO).</li>
                        <li><strong>Narrative description</strong> (instead of a flat bullet list): "About this architecture" prose explains the selected footprint, the consequence of the connectivity choice (Azure Arc for connected; on-prem Control Plane Appliance for disconnected), and a per-purpose paragraph for each selected workload.</li>
                        <li><strong>Editable PowerPoint export</strong>: generates a multi-slide deck client-side — Cover, Diagram, Control Plane (Connected or Disconnected), Summary, and one slide per purpose — with shadows, accent strips, pill chips, and crisp SVG-rendered icons. Output is a valid OOXML PPTX assembled in the browser via JSZip.</li>
                        <li><strong>Independent of the Designer</strong>: this page does not read or modify your Designer / Sizer / Switch Configuration state. Use it for first-conversation framing or quick stakeholder hand-offs.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🛠️ Behind the scenes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>JSZip 3.10.1 vendored locally</strong> (<code>vendor/jszip-3.10.1.min.js</code>, MIT) — used only by the new page. Designer, Sizer, Switch Configuration, and Configuration Report do not load it.</li>
                        <li><strong>No external runtime calls</strong>: all icons, the cover logo, and the deck assembly happen client-side. No upload, no telemetry beyond the existing Firebase counter.</li>
                        <li><strong>Defence-in-depth</strong>: <code>docs/Temp/</code> (local working folder for source decks / extracted PPTX content) added to <code>.gitignore</code> and <code>_config.yml</code> exclude list — never committed, never published.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.1); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.21.02</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">May 5, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Security- and code-quality-hardening release. Resolves all 12 open CodeQL code-scanning alerts (1 × <code>js/xss-through-dom</code>, 11 × <code>js/remote-property-injection</code>) and the 8 open AI-generated Code Quality findings. No user-visible behaviour changes; all 1,130 tests still pass.</p>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🛡️ Security — CodeQL alerts cleared</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong><code>js/xss-through-dom</code> (alert #15, <code>sizer/sizer.js</code>)</strong>: Sizer <em>Parse &amp; Preview</em> for an Azure Local machine JSON paste now coerces every JSON-derived numeric value (<code>coreCount</code>, <code>coresPerSocket</code>, <code>sockets</code>, <code>memoryGiB</code>) to <code>Number()</code> immediately before they are interpolated into the preview HTML — making the type-narrowing barrier explicit on the data-flow path from <code>&lt;textarea&gt;.value</code> → <code>JSON.parse(...)</code> → <code>previewDiv.innerHTML</code>. String values were already escaped via <code>escapeHtml()</code>.</li>
                        <li><strong><code>js/remote-property-injection</code> — 11 sites (alerts #16–#26)</strong> where the code wrote to a JS object using a key derived from user-supplied data have been hardened against prototype-chain pollution. Ten of the eleven dictionaries are now created via <code>Object.create(null)</code> (prototype-less, so keys like <code>__proto__</code> / <code>constructor</code> / <code>toString</code> can no longer reach <code>Object.prototype</code>): <code>bySpeed</code> / <code>bySpeed2</code> NIC-speed dictionaries in <code>report/pptx-export.js</code>; the <code>groupsByZone(D)</code>, <code>zoneLeafCounters(D)</code>, and <code>buckets</code> NIC-zone / intent grouping dictionaries in <code>report/report.js</code>.</li>
                        <li><strong>Disaggregated drag-and-drop port mapping (alert #18, <code>js/disaggregated.js</code>)</strong>: <code>state.disaggAdapterMapping[portId] = targetZone</code> in <code>moveDisaggAdapter()</code> is reached via a drag event whose <code>portId</code> comes from <code>e.dataTransfer.getData('text/plain')</code>. Because <code>state.disaggAdapterMapping</code> is a shared long-lived object, <code>portId</code> is now validated against the known port list (<code>getDisaggPortList()</code>) before being used as a property key — any unknown key is silently rejected.</li>
                        <li><strong>No functional changes</strong>; these are defence-in-depth hardenings.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">✨ Code Quality — AI findings cleared</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong><code>js/stats-bar.js</code></strong>: em-dash counter placeholder pulled out as a named <code>STAT_PLACEHOLDER</code> constant at the top of the IIFE so the intent ("empty / not-yet-loaded counter") is named.</li>
                        <li><strong><code>scripts/smoke-test-pptx.js</code></strong>: <em>PPTX size too small</em> error message now reads <code>expected &gt; 50 KB (template + cover + 11 sections + closing slide)</code>, matching the file header.</li>
                        <li><strong><code>switch-config/index.html</code></strong>: removed stray space before <code>&gt;</code> on the <em>Arizona (MST, no DST)</em> <code>&lt;option&gt;</code> tag.</li>
                        <li><strong><code>tools/demos/generate-disagg-fc-deck.spec.js</code></strong>: dialog auto-accept failure now logged via <code>console.warn</code> with a <code>[PPTX generation]</code> prefix instead of silently swallowed.</li>
                        <li><strong><code>tools/demos/odin-full-walkthrough.spec.js</code></strong>: <code>slowMo</code> is configurable via <code>ODIN_DEMO_SLOWMO</code> (default 120 ms); brittle <em>workload-type-btn</em> text selectors replaced with stable <code>[onclick*="'aks'"]</code> / <code>[onclick*="'vm'"]</code> attribute selectors — production HTML was deliberately not modified to add <code>data-testid</code> attributes (the existing <code>onclick</code> markup is already stable, and <code>tools/</code> is excluded from publication).</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.1); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.21.01</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">May 5, 2026</div>
                    <p style="margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary);">Minor release. Sizer mobile-layout fix on iPhone / narrow viewports (closes <a href="https://github.com/Azure/odinforazurelocal/issues/210" target="_blank" rel="noopener noreferrer">#210</a>); Rack-Unit and Network Infrastructure Power are now correctly calculated for every Sizer cluster type — Single-node, Hyperconverged, Rack-Aware, Disaggregated, <em>and</em> Low Capacity (now correctly reported as a tabletop / non-rack deployment); the Rack Units cell now has a clean label and an expandable chevron for the per-rack breakdown so the text no longer overlaps; the <em>Capacity Usage for Workload</em> bar matches Low Capacity's max-3 limit; and external SAN appliances are no longer counted toward Disaggregated Rack Units.</p>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📱 Sizer — Mobile layout fix (iOS / narrow viewports) — closes <a href="https://github.com/Azure/odinforazurelocal/issues/210" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue);">#210</a></h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Sizer no longer overflows horizontally on iPhone and other narrow screens.</strong> Reported on iPhone 16 Pro (390px) and reproduced in Edge DevTools at 390px: form panels rendered ~614px wide on a 390px viewport, forcing horizontal scroll and visually misaligning the disclaimer banner, page title, stats bar, and 3D Hardware Visualization section against the form columns.</li>
                        <li><strong>Root cause</strong>: the <code>.sizer-layout</code> CSS Grid (<code>1fr</code> = <code>minmax(auto, 1fr)</code>) was being held open by the CPU Generation <code>&lt;select&gt;</code>'s intrinsic min-content — browsers size <code>&lt;select&gt;</code> to fit its longest <code>&lt;option&gt;</code> text, and "Intel® 4th Gen Xeon® (Sapphire Rapids)" alone is ~353px wide. Compounded by flex rows that didn't wrap. Designer doesn't hit this because its mobile layout is a single flex column with no <code>&lt;select&gt;</code> inside a CSS Grid track.</li>
                        <li><strong>Fixes applied</strong> in <code>sizer/sizer.css</code>: <code>min-width: 0</code> on <code>.config-panel</code> / <code>.results-panel</code>; <code>max-width: 100%</code> on <code>.config-row select</code>; <code>flex-wrap: wrap</code> on <code>.section-header-row</code>, <code>.config-row</code>, <code>.export-actions</code>; removed the mobile-only <code>padding: 0 25px</code> overrides on <code>&lt;header&gt;</code> / <code>.disclaimer-wrapper</code> / <code>.sizer-footer</code> introduced in PR #170 — those indented those three elements by an extra 25px on mobile but didn't extend to the form panels or 3D visualization section, which is why the title/disclaimer/footer didn't line up with the rest of the page on iPhone.</li>
                        <li><strong>Verified</strong> at 390 / 768 / 1024 / 1400 px viewport widths: zero overflowing elements; <code>documentElement.scrollWidth === viewport.clientWidth</code> at every tested width. All 1130 tests still pass.</li>
                        <li><strong>Lightning-bolt icon next to <em>Estimated Power, Heat &amp; Rack Space per Instance</em></strong> is now filled in the existing <code>--warning</code> amber colour (<code>#f59e0b</code>) instead of an unfilled outline in the heading's text colour.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">⚡ Sizer — Rack U / Power: BMC switch now counted in non-disaggregated clusters</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Rack-Unit estimate and Network Infrastructure Power on the Sizer now correctly include 1 × 1U BMC switch per rack</strong> for Single-node, Standard Hyperconverged, and Rack-Aware Cluster deployments. The 3D rack visualization and 2D rack diagram have always rendered a BMC switch in every rack — including single-node — so the headline numbers now match what's drawn. Previously only Disaggregated counted the BMC; the others under-counted rack U by 1U per rack and infrastructure power by 150W per rack.</li>
                        <li><strong>Per-cluster-type behaviour:</strong> Single-node = 3U / 150W infra (was 2U / 0W); Standard Hyperconverged (1 rack) = <code>nodes × 2U + 3U switches</code> and 650W infra (was <code>+2U</code> / 500W); Rack-Aware (2 racks) = <code>nodes × 2U + 6U switches</code> and 1,300W infra (was <code>+2U</code> / 500W); Disaggregated unchanged. Rack-Aware also annotates its rack-U value with <code>(across 2 racks, incl. 4 × ToR, 2 × BMC switches)</code>.</li>
                        <li><strong>Power-detail expander</strong> now lists ToR and BMC as separate line items for non-disaggregated clusters, instead of a single misleading <em>"ToR switches: 2 × 250W"</em> line. Single-node shows just <em>"BMC switch: 1 × 150W"</em>.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🪶 Sizer — Low Capacity: Rack U / Power now reflect compact edge hardware</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Low Capacity rack-U and infrastructure power now match the 3D tabletop visualization.</strong> Low Capacity is an edge / compact form-factor deployment — not server-class 2U hardware — and per <a href="https://learn.microsoft.com/azure/azure-local/concepts/system-requirements-small-23h2#networking-requirements" target="_blank" rel="noopener noreferrer">Microsoft's networking requirements for low-capacity systems</a>, it does <strong>not</strong> require a separate BMC switch and uses at most <strong>1 small edge switch</strong> shared by management, compute, and storage traffic.</li>
                        <li><strong>Cell relabelled.</strong> Low Capacity is not a rack-mounted deployment, so the panel now shows <strong>"Hardware Footprint (est.)"</strong> with a value of <em>"Tabletop — N appliances + 1 switch"</em> (or <em>"Tabletop — standalone appliance"</em> for 1 node) instead of an inappropriate <code>U</code> figure.</li>
                        <li><strong>Infra power corrected.</strong> 0W for single-node, 50W for multi-node (1 small managed L2/L3 edge switch, e.g. Cisco CBS350 class). Previously the Sizer was applying the 2 × ToR + 1 × BMC server-class assumption (650W) to Low Capacity — roughly 13× too high.</li>
                        <li><strong>Edge-switch power assumption:</strong> ~50W. The <em>Power calculations, verbose information</em> expander now shows <code>Edge switch: 1 × 50W</code> for multi-node Low Capacity instead of the (incorrect) <em>"ToR switches: 2 × 250W"</em>.</li>
                        <li><strong>Note:</strong> Low Capacity per-node power was already accurate because the Sizer derives node power from the constrained CPU/cores/memory/disk profile — the bug was only in the rack-U total and the network-infrastructure power add-on.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔽 Sizer — Rack Units cell now uses an expandable breakdown (no more text overlap)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>The Rack Units cell in the Estimated Power, Heat &amp; Rack Space panel no longer overlaps text.</strong> The earlier label (<em>"Rack Units (est., incl. 2 × ToR + 1 × BMC switch)"</em>) and inline value caption (<em>"7U (across 2 racks, incl. 4 × ToR, 2 × BMC switches)"</em>) were running into each other inside the flex row on both desktop and iPhone.</li>
                        <li><strong>New layout:</strong> a clean label (<em>"Rack Units (est."</em>)) and a clean value (<em>"7U"</em>), with a small blue chevron <code>▸</code> next to the value that expands to show the breakdown beneath the value (e.g. <em>"1 rack: 4 × server node (2U each) + 2 × ToR (1U) + 1 × BMC (1U)."</em>).</li>
                        <li><strong>Keyboard-accessible</strong> (<code>&lt;button&gt;</code> with <code>aria-expanded</code> / <code>aria-controls</code>), rotates on expand, and is hidden entirely for Low Capacity where the breakdown isn't meaningful.</li>
                        <li><strong>Low Capacity Hardware Footprint cell now stacks vertically</strong> when the value is too long for one row (e.g. <em>"Tabletop — 3 appliances + 1 switch"</em>) — label and value no longer collide on either desktop or iPhone.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📊 Sizer — Capacity Usage for Workload now matches Low Capacity's 3-node limit</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Selecting <em>Low Capacity</em> now relabels the top progress bar to <em>"Azure Local low capacity instance size"</em></strong> and caps the machine count at <strong>3</strong> (e.g. <code>2 / 3</code>) instead of falling through to the Hyperconverged default of <code>/ 16</code>. Per <a href="https://learn.microsoft.com/azure/azure-local/concepts/system-requirements-small-23h2#networking-requirements" target="_blank" rel="noopener noreferrer">Microsoft's system requirements for low-capacity Azure Local</a>, Low Capacity supports 1, 2, or 3 nodes only.</li>
                        <li><strong>Other cluster types unchanged:</strong> Standard HCI = <code>/ 16</code>, Rack-Aware = <code>/ 8</code>, Single-node = <code>/ 1</code>, Disaggregated = <code>/ 64</code>.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🗄️ Sizer — Disaggregated Rack Units no longer counts the external SAN appliance</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>The Disaggregated Rack Units total no longer includes the external SAN storage appliance.</strong> SAN form factor varies wildly by vendor (Pure Storage, NetApp, Dell EMC PowerStore, etc.) and is the customer's choice — counting a fixed <code>5U per rack</code> was misleading. This now mirrors the existing treatment of SAN power, which has always been excluded from the headline Watts figure.</li>
                        <li><strong>Effect</strong> (4-node Disaggregated across 2 racks): iSCSI was <code>24U</code> → now <code>14U</code>; FC SAN was <code>28U</code> → now <code>18U</code>. Server nodes, ToR, BMC, and FC switches are still counted.</li>
                        <li><strong>The expandable breakdown</strong> now ends with: <em>"External SAN storage appliance(s) are not counted — consult your SAN vendor for actual rack-U."</em></li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(59, 130, 246, 0.1); border-left: 4px solid var(--accent-blue); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">Version 0.20.67</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">April 30, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Sizer — JSON Import fixes (#207)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>CPU socket and core counts are now reconciled correctly</strong> when importing an Azure Local Machine JSON. The 1 vs 2 socket value from <code>numberOfCpuSockets</code> / <code>processorCount</code> is no longer overridden by an internal heuristic, and a 2&times;10 = 20-core machine no longer shows up as <em>20 &times; 1 socket</em>.</li>
                        <li><strong>Setting machines = 1 in the import preview now forces Deployment Type to <em>Single Node</em></strong> (Hyperconverged is not a valid 1-node configuration).</li>
                        <li><strong>Storage Resiliency now matches the imported cluster size</strong>: 2 nodes → Two-way Mirror, 3+ nodes → Three-way Mirror. Previously it always defaulted to Two-way Mirror.</li>
                        <li><strong>Deployment-type prompt added to the Parse &amp; Preview screen</strong> — choose between Hyperconverged and Rack-Aware Cluster before applying. Single Node still auto-applies when machines = 1.</li>
                        <li><strong>Rack-Aware Cluster machine-count validation</strong>: Rack-Aware only supports 2, 4, 6, or 8 machines. The Load button is disabled with an inline error until the count is valid.</li>
                        <li><strong>"Apply Configuration" renamed to "Load Cluster Configuration"</strong> in the import modal.</li>
                        <li><strong>Memory dropdown now preserves non-standard DIMM totals</strong> via a custom option (mirrors how CPU cores work). An imported lab VM with 80 GB no longer silently rounds to 64 GB — the dropdown gains an <em>80 GB (imported)</em> entry and the value is honoured by the sizing math.</li>
                        <li><strong>S2D capacity-disk count and size are now captured directly in the import preview</strong>. Azure Local JSON does not expose S2D data disks, so the preview now offers Disk Count and Disk Size selects (default 4 &times; 3.84 TB) and applies them to both the single-tier and tiered capacity-disk selectors when the cluster is loaded.</li>
                        <li><strong>5.68 TB SSD added</strong> to all capacity-disk dropdowns to match a customer-reported drive size.</li>
                        <li><strong>Re-clicking <em>Parse &amp; Preview</em> no longer resets your in-preview selections</strong> (machine count, deployment type, S2D disk count / size). Accidental re-clicks now preserve any non-default values instead of snapping them back to defaults.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">�🛡️ Security &amp; Code-Quality Release</h4>
                    <p style="margin: 0 0 12px 0; color: var(--text-secondary); font-size: 13px;">No end-user feature changes. Tightens the build, dependency, and CI surface.</p>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>All third-party JS vendored locally</strong> (<code>html2canvas</code>, <code>jsPDF</code>, <code>three.js</code>, <code>OrbitControls</code>) — Designer, Sizer, and Configuration Report no longer fetch any runtime JavaScript from <code>cdn.jsdelivr.net</code>. Better for offline / air-gapped use.</li>
                        <li><strong>CSS lint added to CI</strong> (<code>stylelint</code>) — catches undefined CSS custom properties and invalid hex values.</li>
                        <li><strong>CodeQL security scanning</strong> enabled — runs on every PR and weekly.</li>
                        <li><strong>Anonymous usage counters added to the ToR Switch Configuration page</strong> — Firebase counters increment when <em>Generate Switch Configurations</em> or <em>Analyze QoS Configuration</em> complete successfully (and on page view). No switch-config content, IPs, hostnames, or pasted running-config text is transmitted.</li>
                        <li><strong>Two new stat tiles</strong> on the page-statistics bar (Designer, Sizer, and the new bar on the ToR Switch Configuration page) — <em>ToR Switch Configs</em> and <em>ToR Switch QoS Audits</em> — surface the new counters next to the existing Visitors / Designs / Sizes / ARM Deployments tiles. Six tiles are arranged 3+3 on desktop and 2×3 on mobile.</li>
                        <li><strong>Shared <code>js/stats-bar.js</code> component</strong> renders the six-tile counter strip from a single source on every page that needs it; replaces three drifted hand-maintained copies of the same markup.</li>
                        <li><strong>ToR Switch tab added to the shared top nav</strong> — the Designer, Sizer, and ToR Switch Configuration pages now show a consistent <code>Designer | Sizer | ToR Switch | Knowledge</code> tab bar (the three &quot;doing&quot; tabs sit together first, with the reference / docs tab last).</li>
                        <li><strong>ToR Switch Configuration page — header layout matches Designer and Sizer</strong> (ODIN logo, version, <em>What&apos;s New</em> link, disclaimer banner above the header).</li>
                        <li><strong>ToR Switch Configuration page — stat tiles now show real counts.</strong> The six-tile bar previously stayed at <code>&mdash;</code> because <code>js/utils.js</code> (which defines <code>formatNumber()</code>) wasn&apos;t loaded; <code>fetchAndDisplayStats()</code> threw a silent <code>ReferenceError</code> before populating any tile.</li>
                        <li><strong>First-visit walkthrough + Help button on the ToR Switch page</strong> — a 3-step <em>Welcome / Generator / QoS Validator</em> overlay appears once on first visit, gated by a <code>localStorage</code> key, and the shared nav-bar <strong>Help (?)</strong> button now re-launches the same overlay on demand. Mirrors the Sizer onboarding pattern.</li>
                        <li><strong>New “Workloads” slide in the PowerPoint export</strong> of the Configuration Report. When the report was started from the Sizer, the generated PPTX now includes a dedicated <em>Workloads</em> slide right after <em>Node Configuration</em>, with one bullet per VM / AKS Arc / AVD workload plus a <em>Subtotal</em> sub-bullet (vCPUs · memory · storage). The slide is automatically skipped for non-Sizer reports.</li>
                        <li><strong>PowerPoint slide “Rack Configuration” renamed to “Node Configuration”</strong> — the slide content is per-node hardware (CPU, memory, disks, resiliency, cluster type), so the new title describes what it actually shows.</li>
                        <li><strong>Designer “Start Over” now fully resets state.</strong> Previously the reset missed Sizer-imported workloads, the architecture choice, and the entire disaggregated config block, so they leaked across resets. Defaults are now driven from a single source-of-truth factory; theme and font-size preferences are still preserved.</li>
                        <li><strong>ToR Switch page now has a Quick Start picker.</strong> Opening the page without first using the Designer used to show only a "No Designer Data Found" stub. There's now a prominent <em>Deployment Type</em> dropdown (the same five canonical scenarios as the QoS Validator: HCI All-Traffic Converged, HCI Storage Switched, HCI Storage Switchless, Disaggregated FC SAN, Disaggregated iSCSI) plus a <em>Single Rack / Rack-Aware</em> toggle. Click <strong>Use These Defaults</strong> and the full generator opens with sensible illustrative VLAN IDs, IPs, and hostnames pre-filled — every field stays editable. A banner with a <em>Change Deployment Type</em> button lets you swap profiles at any time. When you arrive from the Designer instead, the dropdown auto-pre-selects to match.</li>
                        <li><strong>Sizer Power, Heat &amp; Rack-Space panel is now always visible</strong> — previously hidden until the first workload was added, even though the figures only depend on the selected hardware and node count. The 3D rack visualization renders with real values from the moment you open the Sizer.</li>
                        <li><strong>Sizer Power &amp; Heat estimates now appear in the Designer report and PowerPoint export.</strong> When you Configure in Designer from the Sizer, the computed per-node Watts, total Watts, BTU/hr, rack U, and component breakdown are carried through to a new “Power, Heat &amp; Rack Space (from Sizer)” section in <code>report.html</code> and to a dedicated PPT slide of the same name.</li>
                        <li><strong>Fixed: single-rack hyperconverged rack diagram in the report no longer renders gigantic.</strong> A tall+narrow rack (e.g. 1 rack × 16 nodes) was being stretched to fill the report card; the SVG now caps upward scaling at its natural intrinsic width.</li>
                        <li><strong><code>npm audit</code> CI gate</strong> — high-severity advisories now block merges. <code>basic-ftp</code> override bumped to <code>&gt;=5.3.1</code> (clears <code>GHSA-rp42-5vxx-qpwr</code>).</li>
                        <li><strong>PPTX export smoke test</strong> in CI — verifies the PowerPoint export produces a valid file end-to-end.</li>
                        <li><strong>Code-quality cleanup</strong>: silent <code>catch</code> blocks documented or replaced with <code>console.warn</code>; deprecated CSS keywords (<code>word-break: break-word</code>, <code>page-break-inside</code>) replaced with modern equivalents; unreferenced <code>styles_backup.css</code> removed.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.08); border-left: 4px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.20.09</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">April 30, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📊 Configuration Report — PowerPoint Export</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>New <em>📊 Download PowerPoint</em> button</strong> on the Configuration Report page generates a styled <code>.pptx</code> deck of the current design — template-driven via <code>report/template/OdinPPTTemplate.potx</code>.</li>
                        <li><strong>Slide coverage:</strong> hero cover, Deployment Scenario &amp; Scale, Physical Network (with rack diagram), Rack Configuration, Leaf &amp; Spine Architecture, AKS Reachability &amp; Routing Hops, Host Networking &amp; Intents, Outbound Connectivity, Proxy, Security, Private Endpoints, Infrastructure Network, and a closing slide with links.</li>
                        <li><strong>Microsoft Learn reference hyperlinks</strong> on each architecture slide — link target adapts to the configuration (FC no-backup / FC with backup / single-node / 2-node switchless / 3-node switchless dual-link / 4+ switchless / 2-node switched / 3+ switched). Dedicated links for Private Endpoints and Arc Gateway.</li>
                        <li><strong>Visual extras:</strong> ✓/✗ colored runs on the Security slide, red callout banner where Arc Private Link is unsupported on Azure Local, footer subnet-utilisation visual on the Infrastructure Network slide.</li>
                        <li><strong>Client-side only</strong> — generated in the browser via vendored JSZip. No telemetry, no backend, works offline.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.08); border-left: 4px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.20.08</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">April 27, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔌 Disaggregated — iSCSI 4-NIC physical paths</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>iSCSI 4-NIC now uses physical shared paths</strong>: NIC3 carries Cluster A + iSCSI Path A, and NIC4 carries Cluster B + iSCSI Path B. No <code>ClusterISCSISwitch</code>, no SET, and no host vNICs are rendered for this layout.</li>
                        <li><strong>6-NIC + Backup stays dedicated for iSCSI</strong>: <code>ClusterBackupSwitch</code> remains only for Cluster/Backup on NIC3/NIC4, while iSCSI remains on NIC5/NIC6.</li>
                        <li><strong>Shared vs dedicated iSCSI overrides</strong>: 4-NIC iSCSI derives from Cluster A/B VLAN/subnet values. Dedicated iSCSI A/B override cards appear only for <code>iscsi_6nic</code>.</li>
                        <li><strong>Dedicated iSCSI defaults</strong> updated to VLAN <code>300</code> / <code>400</code> and subnets <code>10.30.30.0/24</code> / <code>10.40.40.0/24</code>.</li>
                        <li><strong>vNIC label readability</strong> remains for layouts that genuinely render host vNICs, such as Management + Compute and 6-NIC + Backup Cluster vNICs.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.08); border-left: 4px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.20.07</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">April 23, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📘 Knowledge Tab — Context-Aware Help Button</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Help now matches the Knowledge page you're on:</strong> The nav-bar Help button on the Knowledge tab now shows a dedicated walkthrough for whichever sidebar topic is active — either the <strong>Outbound Connectivity Architecture Guide</strong> (same-origin written reference) or <strong>AzLoFlows</strong> (external interactive diagram builder). Previously it fell through to the Designer onboarding because the old flow-diagram pages were replaced by AzLoFlows and the same-origin <code>showFlowOnboarding()</code> hook was no longer reachable.</li>
                        <li><strong>New <code>showKnowledgeOnboarding()</code> in <code>js/script.js</code></strong> — branches on the active sidebar item's <code>data-src</code>; works with the cross-origin AzLoFlows iframe (no <code>contentWindow</code> probe needed).</li>
                        <li><strong>Removed orphan pages:</strong> <code>docs/outbound-connectivity/azure-local-public-path-dark-flows.html</code> and <code>azure-local-private-path-dark-flows.html</code> — no longer linked from anywhere after the AzLoFlows integration.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.08); border-left: 4px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.20.06</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">April 23, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🧩 Disaggregated ARM Parameters (create-cluster-san)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>New ARM branch:</strong> Generate ARM now emits an Azure-Local-SAN–shaped <code>deploymentParameters.json</code> when Designer is in the Disaggregated architecture — based on the upstream <code>microsoft.azurestackhci/create-cluster-san</code> quickstart. Emits <code>configurationMode: "InfraOnly"</code>, <code>infraVolLunId</code>, <code>infraPerfLunId</code>, <code>sanNetworkList</code>, and a single <code>MgmtCompute</code> intent; HCI-only params (<code>storageNetworkList</code>, <code>enableStorageAutoIp</code>) are suppressed.</li>
                        <li><strong>DA8 Step 16 — Storage Pool + LUN IDs:</strong> Auto-locked to <code>InfraOnly</code> for Disaggregated with required inputs for the two SAN LUN IDs the template needs (Infrastructure Volume + Cluster Performance History).</li>
                        <li><strong>DA4 — Cluster VLAN access/trunk toggle:</strong> Per-row mode toggle for cluster1/cluster2 on the VLAN grid. Access mode (default) emits <code>vlanId: 0</code> in ARM — host sends untagged, matching the reference template. Trunk mode passes the numeric VLAN through. cluster1 and cluster2 are paired (toggling one toggles the other). DA8 cluster inputs are now read-only and track the DA4 mode.</li>
                        <li><strong>Readiness gate:</strong> Generate ARM is blocked with a clear message when Disaggregated is selected but the LUN IDs are blank or Storage Pool Configuration is not <code>InfraOnly</code>.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔌 Disaggregated Prerequisites &amp; Leaf-Scope Banners</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>ARM Tools — SAN pre-deployment checklist:</strong> When the payload is Disaggregated, the ARM Tools page shows a purple pre-deployment checklist banner listing what must be staged before Validate: fabric zoning, array host registrations, LUN mapping, leaf VLAN config, and cluster-network reachability.</li>
                        <li><strong>Switch Config — leaf-only scope banner:</strong> Switch Config page shows a banner when the Designer is Disaggregated, calling out that it emits leaf-only configuration and that spine/EVPN fabric, SAN fibre-channel zoning, and array host registrations are out of scope.</li>
                        <li><strong>Switch Config — Per-Rack Leaf Switches (up to 8 racks / 16 ToRs):</strong> New "Per-Rack Leaf Switches" panel (SC1b) for disaggregated deployments covering <strong>every rack (Rack 1–N, 1–8 racks)</strong>. Each rack has its own collapsible card — grouped under Identity, Loopbacks &amp; BGP, Management SVI IPs, P2P Links to Spine, and iBGP Peering — with editable ToR-A/ToR-B/BMC hostnames, site, per-rack BGP ASN (auto-increments from 64789), loopback pair, Mgmt SVI IPs, per-rack P2P underlay links to Border1/Border2 (/30), and per-rack iBGP peering IPs. Legacy single-rack Rack 1 fields in SC1/SC3 are hidden for disaggregated; only the shared Border Router BGP ASN remains in SC3. Generator emits up to 16 ToR + 8 BMC configs per run; tabs scroll horizontally.</li>
                        <li><strong>DA4 — Editable Cluster Network names:</strong> Disaggregated DA4 Cluster A / Cluster B rows now have a Network Name input. Custom names flow to the DA8 Adapter Mapping intent-zone titles, the DA8 Overrides card headings, and ARM <code>sanNetworkList.clusterNetworkConfig.adapterIPConfig[*].name</code> (sanitized: spaces → hyphens).</li>
                        <li><strong>Report — Responsive rack layout:</strong> Rack Layout SVG now uses <code>viewBox</code> + <code>max-width: 100%</code> so 6-, 8-, and 16-rack disaggregated layouts scale to fit the report column instead of overflowing horizontally.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🏗️ Disaggregated Architecture Wizard</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>New disaggregated wizard:</strong> End-to-end wizard for disaggregated deployments with external SAN storage (Fibre Channel, iSCSI 4-NIC, iSCSI 6-NIC) and Clos leaf-spine fabric — up to 64 nodes across multiple racks.</li>
                        <li><strong>VLAN/VNI/VRF configuration:</strong> Full VLAN, VNI, and VRF setup for management, cluster, iSCSI, and backup networks with tenant network management.</li>
                        <li><strong>QoS policy &amp; IP planning:</strong> QoS policy configuration, Clos topology diagram, and per-network IP allocation with subnet planning.</li>
                        <li><strong>Drag-and-drop NIC mapping:</strong> Map physical NICs to intent zones (Compute+Mgmt, Cluster, Storage/Backup) with per-port speed configuration.</li>
                        <li><strong>Breadcrumb navigation:</strong> Step progress breadcrumb with auto-completion tracking across the DA wizard flow.</li>
                        <li><strong>Host networking preview:</strong> Interactive SVG diagrams for hyperconverged, switchless, FC SAN, and iSCSI topologies with light/dark SVG export.</li>
                        <li><strong>SVG rack topology:</strong> Interactive multi-rack topology diagram with leaf-spine interconnects and downloadable SVG.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔌 ToR Switch Config Generator &amp; QoS Validator</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>New Switch Config page:</strong> Full-featured ToR switch configuration generator for Cisco NX-OS and Dell OS10 platforms — generates ToR, BMC, and border switch configs from a structured JSON data model.</li>
                        <li><strong>Rack-aware 4-ToR support:</strong> TOR1–TOR4 configurations with correct iBGP peering, loopback IPs, storage VLAN assignment, and per-rack HSRP/VRRP priorities.</li>
                        <li><strong>BMC switch configs:</strong> BMC switch config with access VLANs, trunks to ToRs, and static default route.</li>
                        <li><strong>Infrastructure tokens:</strong> Timezone (with DST), NTP, syslog, TACACS+, SNMP, management VLAN, and management gateway — all replaceable placeholders in rendered configs.</li>
                        <li><strong>JSON export:</strong> Export structured JSON data model for each switch section (TOR1, TOR2, TOR3, TOR4, BMC).</li>
                        <li><strong>Designer integration:</strong> "Generate / Validate ToR Switch Configuration" button on the Designer summary page transfers deployment state to the switch config page (opens in new tab).</li>
                        <li><strong>QoS Configuration Validator:</strong> Paste a <code>show running-config</code> (Cisco) or <code>show running-configuration</code> (Dell OS10) to validate PFC, ETS bandwidth reservations, ECN, MTU 9216, system QoS policy, and interface-level PFC/trunking against Azure Local requirements — all processing is client-side.</li>
                        <li><strong>Validator — Deployment Type profiles:</strong> Dropdown to score the pasted config against the right rule set: <em>Auto-detect from Designer</em>, <em>Hyperconverged — Switched</em>, <em>Hyperconverged — Switchless</em>, <em>Disaggregated — Fibre Channel SAN</em>, and <em>Disaggregated — iSCSI (evolving guidance)</em>. HCI Switchless reports PFC/ECN/ETS-storage/ETS-cluster/system-qos/interface-PFC as <strong>N/A</strong> (storage &amp; cluster NICs are back-to-back, not on the ToR). Disaggregated FC SAN reports the Ethernet-side storage checks as N/A (storage is on the FC fabric) while Cluster CSV/LM QoS still applies. Disaggregated iSCSI demotes storage-side checks from <code>fail</code> to <code>warn</code> as a placeholder — authoritative guidance is tracked for a future release. Results include a grey <code>&#x2139;&#xFE0F; N not applicable</code> count alongside pass/warn/fail.</li>
                        <li><strong>Cisco 93108TC-FX3P as ToR:</strong> Added 10GBASE-T copper switch model as a ToR option (fully converged, switched, and switchless).</li>
                        <li><strong>Per-Rack Site / Location:</strong> Rack-aware deployments support separate Site / Location for Rack 1 and Rack 2 (SNMP location).</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📐 Report: 2D SVG Rack Diagram</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>SVG rack layout:</strong> Static 2D front-view SVG rack diagram in the Report page with 42U rack frames, server nodes (2U), ToR switches (1U), BMC switches (1U), and U-position markers.</li>
                        <li><strong>Core switch visualization:</strong> Core Switch / Router / Firewall box rendered above racks.</li>
                        <li><strong>Rack-aware layout:</strong> Multi-rack diagrams with contiguous node numbering across racks (Node 1–4 in Rack 1, Node 5–8 in Rack 2).</li>
                        <li><strong>Azure Local branding:</strong> Azure Local instance icon and "Azure Local" text in top-right corner.</li>
                        <li><strong>Download:</strong> "Download Rack Diagram SVG" button exports the diagram as a standalone SVG file.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🖥️ 3D Rack Visualization Improvements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Azure Local branding:</strong> Replaced Microsoft Azure logo with Azure Local instance icon + "Azure Local" purple text; replaced Azure "A" on server fronts with azurelocal-machine.svg.</li>
                        <li><strong>BMC switch:</strong> Added 1U BMC switch (white/light grey) below ToR switches in every rack, including single-node.</li>
                        <li><strong>ToR switch color:</strong> Changed from green to dark grey (#444444) for better visual contrast.</li>
                        <li><strong>Single-node topology:</strong> Single-node deployments now show 1 ToR switch and 1 BMC switch with ToR-to-router cabling.</li>
                        <li><strong>Label cleanup:</strong> Removed "(Front)" suffix from all devices; renamed "TOR" → "ToR"; contiguous node numbering across racks.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📝 Designer: Management VLAN Guidance</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Improved VLAN descriptions:</strong> Default VLAN card now reads "Untagged — management traffic uses the native VLAN (ID 0 on the host)"; Custom VLAN card updated to "Tag management traffic with a specific VLAN ID on the host NICs".</li>
                        <li><strong>Expanded info box:</strong> Explains that even with untagged host traffic (ID 0), the ToR switch assigns it to a VLAN internally, and the switch-side VLAN ID is configured separately in the Switch Config Generator.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">⚖️ Sizer: Low Capacity Cluster Type</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Low Capacity deployment type:</strong> New cluster type option enforcing Azure Local low capacity hardware limits — 1–3 nodes, single socket, max 14 physical cores, 32–128 GB memory per node, max 192 GB GPU VRAM.</li>
                        <li><strong>Auto-constrained hardware:</strong> Core dropdown, socket count, and memory slider automatically limited to deployment maximums. All-flash storage only (no cache tier).</li>
                        <li><strong>3D Visualization:</strong> Rack visualization renders correctly for 1–3 node low capacity configurations.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">⚖️ Sizer: Disaggregated Storage</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Disaggregated Storage deployment type:</strong> Rack count <strong>1–8</strong>, spine switch count (2/4), and storage connectivity (Fibre Channel / iSCSI) selectors — total cluster capped at 64 nodes with per-rack node maximum reduced (16/12/10/9/8 for 4/5/6/7/8 racks).</li>
                        <li><strong>Two-row 3D layout for 5+ racks:</strong> Disaggregated deployments with more than 4 racks render in two rows with a true hot-aisle / cold-aisle orientation — spine switches sit centered above the hot aisle, per-rack uplink cables exit the ToR rear, route above and beside the spine stack, and land on the spine rear face.</li>
                        <li><strong>3D Visualization:</strong> FC switches (purple) rendered per rack for Fibre Channel; per-rack blue uplink cables to spine switches; no SMB/LAG cables for disaggregated; explanatory note clarifying that the external SAN appliance is not rendered.</li>
                        <li><strong>Auto-scale beyond 16 nodes:</strong> Sizer auto-scaler can now grow node count beyond the single-site 16-node limit when workload demand requires it (up to 64 nodes for disaggregated).</li>
                        <li><strong>Designer → Sizer transfer:</strong> Rack count, spine count, and storage type transfer from Designer; <code>disaggSpineCount</code> is preserved in both directions; all buttons open in new tabs.</li>
                        <li><strong>Import/Export:</strong> Disaggregated state persisted in save, resume, and JSON import/export.</li>
                        <li><strong>QoS Validator:</strong> Smart PFC detection using QoS service-policy; dynamic CoS detection; actionable warnings listing specific interfaces.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-blue); margin: 0 0 12px 0;">🏢 Sizer: Enterprise Features</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Import from Azure Portal:</strong> Paste a machine JSON View to import exact CPU model, core count, sockets, and memory — non-catalog CPUs shown with "(imported)" label.</li>
                        <li><strong>Share Config as URL:</strong> Encode your full Sizer configuration in a shareable URL with optional name — recipients see a branded confirmation banner.</li>
                        <li><strong>CSV Export:</strong> Download hardware BOM as a CSV spreadsheet for procurement and planning.</li>
                        <li><strong>Save as PDF:</strong> New "Save as PDF" export on both the Designer and the Sizer — renders the current summary / sizing view as a multi-page PDF for sharing and archiving.</li>
                        <li><strong>Capacity Runway:</strong> 5-year growth projection table showing when vCPU, memory, or storage will exceed 90% capacity.</li>
                        <li><strong>Power Breakdown:</strong> Verbose per-component power calculations with PSU efficiency (Titanium 96%), network infrastructure, and full assumptions.</li>
                        <li><strong>VM Capacity Check:</strong> VMs exceeding per-machine capacity trigger errors, block Designer export, and show toast warnings.</li>
                        <li><strong>Pricing Link:</strong> Azure Local pricing calculator link with hardware cost caveat.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-blue); margin: 0 0 12px 0;">📄 Report & Site Structure</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Outbound / Arc / Proxy / Private Endpoints:</strong> Moved into the Configuration Summary immediately after Infrastructure Network for a more logical read-order, and a new direct link to the Interactive Outbound Connectivity Diagram Builder. The redundant higher-level Connectivity section has been removed.</li>
                        <li><strong>Leaf &amp; Spine fabric diagrams:</strong> Stacked full-width in the report for better readability on wide screens.</li>
                        <li><strong>Cleaner Switch Config URL:</strong> The Switch Config Generator now lives at <code>/switch-config/</code> (was <code>/switch-config.html</code>).</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--success); margin: 0 0 12px 0;">🔧 Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>SDN Feature Toggle:</strong> Generate buttons now update immediately when checking LNET/NSG features.</li>
                        <li><strong>Disaggregated Resume:</strong> DA wizard steps now fully restore card selections and slider values on session resume.</li>
                        <li><strong>Sizer Logo Toggle:</strong> ODIN logo correctly switches between dark/light variants in the Sizer.</li>
                        <li><strong>Leaf &amp; Spine heading:</strong> Fixed a double-escaped ampersand in the "Leaf &amp; Spine Fabric Requirements" heading.</li>
                        <li><strong>Rack Layout badge:</strong> Fixed a malformed step-number badge in the cluster report.</li>
                        <li><strong>Onboarding on touch:</strong> Hover transform restricted to hover-capable devices so touch users no longer see sticky hover states.</li>
                        <li><strong>969 Tests:</strong> Test suite grew to 969 tests covering disaggregated 1–8 racks, two-row 3D math, <code>disaggSpineCount</code> round-trip, PDF export, and all session-resume state keys.</li>
                    </ul>
                </div>

                <hr style="border: none; border-top: 2px solid var(--glass-border); margin: 24px 0;">
                <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 16px;">Previous: Version 0.18.04</div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--text-secondary); margin: 0 0 12px 0;">🖥️ Sizer: 3D Rack Visualization</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Interactive 3D rack preview:</strong> Renders 42U open-frame server cabinets with detailed 2U server nodes (disk bays, LEDs, Azure logo, dual PSUs, network ports) and 1U ToR switches (48-port ethernet, QSFP uplinks).</li>
                        <li><strong>Rack-aware support:</strong> Rack-aware deployments render two side-by-side cabinets with balanced node distribution and blue core switch/router.</li>
                        <li><strong>Network topology:</strong> Management/compute uplinks (blue), SMB storage trunks (pink) between cross-rack ToR pairs, and LAG inter-switch links (orange) between paired ToRs.</li>
                        <li><strong>Dynamic updates:</strong> Visualization re-renders in real-time as sizer inputs change (node count, cluster type, disk config).</li>
                        <li><strong>Interactive controls:</strong> Left-click and hold to rotate, scroll to zoom, right-click and hold to move. Touch-device friendly.</li>
                        <li><strong>Azure branding:</strong> Microsoft Azure logo overlay and Azure "A" logo on each server node.</li>
                    </ul>
                </div>

                <hr style="border: none; border-top: 2px solid var(--glass-border); margin: 24px 0;">
                <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 16px;">Previous: Version 0.18.03</div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--text-secondary); margin: 0 0 12px 0;">🔧 ARM Parameters: Fix Custom Location Name (fixes <a href="https://github.com/Azure/odinforazurelocal/issues/189" target="_blank">#189</a>)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Fix customLocation parameter key:</strong> Fixed a bug where the "Custom Location Name" input field on the ARM Parameters page was not updating the <code>customLocation</code> value in the generated parameter JSON — the update code referenced a mismatched key (<code>customLocationName</code> instead of <code>customLocation</code>).</li>
                        <li><strong>Pre-population fix:</strong> The custom location input field also now correctly pre-populates from the parameter JSON when loading a template.</li>
                    </ul>
                </div>

                <hr style="border: none; border-top: 2px solid var(--glass-border); margin: 24px 0;">
                <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 16px;">Previous: Version 0.18.02</div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--text-secondary); margin: 0 0 12px 0;">🔧 Designer: Fix NIC overrideAdapterProperty (fixes <a href="https://github.com/Azure/odinforazurelocal/issues/187" target="_blank">#187</a>)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Fix overrideAdapterProperty:</strong> Fixed a bug where disabling RDMA on NICs assigned to the Management+Compute intent (e.g., in a switchless 4+ NIC configuration) would generate <code>"overrideAdapterProperty": false</code> in the ARM parameter JSON instead of <code>true</code>.</li>
                        <li><strong>NIC-Level RDMA Detection:</strong> The ARM intent generator now detects NIC-level RDMA changes made at Step 07 (Port Configuration) and correctly sets the override flag.</li>
                        <li><strong>Auto-Disable Flag:</strong> When Step 08 auto-disables RDMA for an intent group because no NICs are RDMA-capable, the adapter property touched flag is now set.</li>
                    </ul>
                </div>

                <hr style="border: none; border-top: 2px solid var(--glass-border); margin: 24px 0;">
                <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 16px;">Previous: Version 0.18.01</div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--text-secondary); margin: 0 0 12px 0;">🎮 Sizer: GPU Capacity Planning (closes <a href="https://github.com/Azure/odinforazurelocal/issues/180" target="_blank">#180</a>)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>GPU Workload Requirements:</strong> All three workload types (Azure Local VMs, AKS Arc, AVD) now support GPU mode selection — DDA and GPU-P.</li>
                        <li><strong>GPU Model Selectors:</strong> DDA and GPU-P modes include GPU model dropdowns with homogeneous locking — once a GPU model is selected, it's enforced across all workloads and the hardware config (WORKLOAD badge).</li>
                        <li><strong>Per-Model GPU-P Partitions:</strong> Partition sizes filter based on selected GPU model, showing VRAM per partition (e.g., A2 up to 1:8, L40S up to 1:16).</li>
                        <li><strong>GPU Capacity Bar:</strong> New GPU capacity bar showing consumed vs available GPUs with N−1 node awareness.</li>
                        <li><strong>GPU Auto-Scaling:</strong> GPU demand drives node count and GPUs-per-node auto-scaling (AUTO badge) up to each model's physical maximum.</li>
                        <li><strong>GPU Models:</strong> Added NVIDIA T4, RTX Pro 6000, and H100 with correct maxPerNode limits (up to 2/node).</li>
                        <li><strong>AKS GPU VM Sizes:</strong> All supported GPU-enabled VM SKUs with fixed vCPU/memory — auto-sets hardware GPU type.</li>
                        <li><strong>GPU Badge:</strong> Workload cards show a yellow "GPU" badge when GPU-enabled.</li>
                        <li><strong>Threshold Warnings:</strong> GPU ≥90% triggers warnings and blocks Designer export.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--text-secondary); margin: 0 0 12px 0;">📊 Sizer: Total VM Requirements (closes <a href="https://github.com/Azure/odinforazurelocal/issues/181" target="_blank">#181</a>)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Total VM Input Mode:</strong> New "Total VM Requirements" option — enter aggregate vCPU, memory, storage, and GPU totals directly.</li>
                        <li><strong>Input Mode First:</strong> Input Mode selector is now the first field in the VM modal.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--text-secondary); margin: 0 0 12px 0;">⚙️ Sizer: 3:1 vCPU Overcommit Ratio</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>3:1 Option:</strong> Added the missing 3:1 vCPU overcommit ratio to the Advanced Settings dropdown.</li>
                    </ul>
                </div>

                <hr style="border: none; border-top: 2px solid var(--glass-border); margin: 24px 0;">
                <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 16px;">Previous: Version 0.17.61</div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--text-secondary); margin: 0 0 12px 0;">🔧 Sizer: Fix Resume Session Banner (fixes <a href="https://github.com/Azure/odinforazurelocal/issues/178" target="_blank">#178</a>)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Fix Resume Banner:</strong> Fixed the "Previous Sizer Session Found" banner appearing unconditionally on every page load, even when no workloads were added — the banner now only appears when there are actual workloads to resume.</li>
                        <li><strong>Fix Start Fresh Re-Save:</strong> Fixed "Start Fresh" immediately re-saving default state, causing the banner to reappear on the next page load.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">⚙️ Sizer: Intel® 6th Gen Xeon® (Granite Rapids / Sierra Forest)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Intel® 6th Gen Xeon® Expanded:</strong> Expanded the Intel® 6th Gen Xeon® CPU generation in the Sizer to cover the full 8–172 core range from the <a href="https://azurelocalsolutions.azure.microsoft.com" target="_blank">Azure Local hardware catalog</a> — includes both Granite Rapids (P-cores) and Sierra Forest (E-cores) codenames.</li>
                        <li><strong>Updated Intel Default:</strong> Intel CPU default changed from 5th Gen Xeon® (Emerald Rapids) to Intel® 6th Gen Xeon® (Granite Rapids / Sierra Forest).</li>
                    </ul>
                </div>

                <hr style="border: none; border-top: 2px solid var(--glass-border); margin: 24px 0;">
                <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 16px;">Previous: Version 0.17.58</div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🏷️ Sizer: Individual MANUAL Override Dismiss</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Per-Field Dismiss:</strong> Each MANUAL badge now includes a small × button to remove that individual override — no need to clear all overrides at once.</li>
                        <li><strong>Shared Flag Handling:</strong> CPU-related fields (cores, sockets, manufacturer, generation) share a single lock — dismissing any one clears all four CPU badges together.</li>
                        <li><strong>Remove All Button:</strong> The existing "Remove MANUAL overrides" button is renamed to "Remove all MANUAL overrides" for clarity.</li>
                        <li><strong>Auto-Scale on Dismiss:</strong> Dismissing a MANUAL override immediately triggers auto-scaling — the field reverts to an optimal value and receives the purple AUTO badge.</li>
                    </ul>
                </div>

                <hr style="border: none; border-top: 2px solid var(--glass-border); margin: 24px 0;">
                <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 16px;">Previous: Version 0.17.56</div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">⚖️ Designer-to-Sizer Transfer</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Add Workloads Button:</strong> New "⚖️ Sizer: Add Workloads to this Cluster" button at the bottom of the Designer — transfers deployment type and node count to the Sizer so you can add workloads to the cluster you have designed.</li>
                        <li><strong>Smart Mapping:</strong> Automatically maps Designer scenario and scale to the correct Sizer deployment type — Standard, Rack-Aware, Single Node, ALDO Management, and ALDO Workload clusters are all supported.</li>
                        <li><strong>Sizer Import:</strong> The Sizer now accepts configuration from the Designer — pre-populates cluster type and node count with a confirmation banner showing what was imported.</li>
                        <li><strong>MANUAL Node Lock:</strong> Node count transferred from the Designer is locked as MANUAL in the Sizer — prevents auto-scaling from overriding the cluster size you designed.</li>
                        <li><strong>Workload Persistence:</strong> Workloads from a prior Sizer session are automatically restored when returning from the Designer; the import banner shows how many workloads were restored.</li>
                    </ul>
                </div>

                <hr style="border: none; border-top: 2px solid var(--glass-border); margin: 24px 0;">
                <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 16px;">Previous: Version 0.17.55</div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🧭 Navigation: Tab-Based Routing & Consistency</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>URL Parameter Routing:</strong> All top navigation links (Designer, Knowledge, Sizer) now use <code>?tab=</code> URL parameters for consistent tab switching — parameters cleaned after processing.</li>
                        <li><strong>Designer Link Fix:</strong> Fixed intermittent bug where clicking Designer from the Sizer navigated to the Knowledge tab — stale sessionStorage combined with missing <code>?tab=designer</code> parameter.</li>
                        <li><strong>Session Popup Fix:</strong> Fixed "Previous Session Found" popup appearing incorrectly on the Knowledge tab.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🎨 Knowledge: Flow Diagram Improvements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Flat Background:</strong> Replaced animated stars/space WebGL effects with flat dark backgrounds (<code>#111111</code>) on Public and Private Path flow diagrams.</li>
                        <li><strong>Layout Fix:</strong> Shifted all Public Path Flow diagram elements down to prevent overlap with the Architecture navigation bar.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📐 Sizer: ALDO Workload Cluster</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>New Deployment Type:</strong> Added "ALDO Workload Cluster" — integrates disconnected scenario with workload cluster role in the Designer.</li>
                        <li><strong>FQDN Prompt:</strong> Prompts for Autonomous Cloud FQDN before transferring to Designer.</li>
                        <li><strong>Region Skip:</strong> Skips the region picker when transferring ALDO Workload Cluster to Designer.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🖌️ Sizer: Header Redesign & UI</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Header Layout:</strong> Restructured Sizer header to match the Designer layout — centered title, absolutely-positioned logo, and Firebase analytics stats bar.</li>
                        <li><strong>Disclaimer Banner:</strong> Added disclaimer banner matching the Designer's warning banner.</li>
                        <li><strong>Preview Badge Removed:</strong> Removed the purple "Preview" badge from the Sizer navigation link.</li>
                        <li><strong>Title Update:</strong> Changed page title to "ODIN Sizer for Azure Local" with updated description.</li>
                        <li><strong>Deployment Type:</strong> Renamed "Cluster Type" to "Deployment Type" throughout the Sizer.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Sizer: Analytics Fix</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Missing Dependency:</strong> Fixed page view statistics not loading on the Sizer — added missing <code>utils.js</code> dependency providing <code>formatNumber()</code>.</li>
                        <li><strong>Fallback Fetch:</strong> Added explicit <code>fetchAndDisplayStats()</code> call with 1-second delay as a fallback.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🛠️ Sizer: Configure in Designer Fix</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Navigation Fix:</strong> Fixed "Configure in Designer" navigating to the Knowledge tab instead of Designer — added <code>?tab=designer</code> to the Sizer navigation URL.</li>
                        <li><strong>Import Fix:</strong> Fixed Sizer hardware/workload auto-import not applying in Designer — <code>?from=sizer</code> URL param was being stripped by the tab routing cleanup; now only <code>?tab=</code> is removed.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📊 Analytics & UI</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Visitors Rename:</strong> Renamed "Page Views" to "Visitors" in the stats bar on both Designer and Sizer pages.</li>
                        <li><strong>Feedback Link:</strong> Feedback button now opens GitHub Issues in a full new browser tab instead of a popup window.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📤 Sizer: Export/Import JSON</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Export:</strong> Export complete Sizer configuration (hardware settings, workloads, MANUAL overrides) as a shareable JSON file.</li>
                        <li><strong>Import:</strong> Import previously exported JSON files to restore full Sizer configuration — validates file structure before applying.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔒 Sizer: MANUAL Node Count</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Persistent Lock:</strong> Number of Physical Nodes now supports persistent MANUAL override — selecting a node count locks it from auto-recommendation until cleared.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">💾 Sizer: Configurable S2D Repair Disks</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>New Dropdown:</strong> "Capacity Disks Reserved for Repair" dropdown (0–4) in the Disk Configuration section — defaults to AUTO (1 per node, max 4).</li>
                        <li><strong>MANUAL Override:</strong> Manually set the repair disk count with a persistent MANUAL badge.</li>
                        <li><strong>Warning Note:</strong> Sizing notes display a ⚠️ warning when the manual value is below the recommended reservation based on cluster size.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--text-secondary); margin: 0 0 8px 0;">Version 0.17.11</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 26, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📚 Knowledge Tab: Embedded Content & Interactive Diagrams</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Embedded Knowledge Tab:</strong> Knowledge tab now loads inline within the main page instead of navigating to a separate page — outbound connectivity architecture guide displayed in an embedded iframe.</li>
                        <li><strong>Interactive Diagrams:</strong> Added interactive WebGL flow diagrams for Public Path and Private Path outbound connectivity architectures, selectable via a left sidebar.</li>
                        <li><strong>Sidebar Navigation:</strong> Left sidebar with links to switch between the Architecture Guide, Public Path Flow diagram, and Private Path Flow diagram — all rendered in-page.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📐 Sizer: ALDO Management Cluster</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>New Cluster Type:</strong> Added "ALDO Management Cluster" to the Sizer — a fixed 3-node, all-flash configuration with three-way mirror resiliency.</li>
                        <li><strong>Fixed Infrastructure:</strong> Node count locked at 3, storage forced to all-flash, resiliency locked to three-way mirror only.</li>
                        <li><strong>Minimum Hardware:</strong> Automatically enforces ALDO minimums — 96 GB memory, 24 physical cores, and 2 TB SSD/NVMe storage per node.</li>
                        <li><strong>Appliance Overhead:</strong> Reserves 64 GB memory per node (192 GB total) for the disconnected operations appliance VM — deducted from available workload capacity.</li>
                        <li><strong>IRVM1 Auto-Workload:</strong> Fixed infrastructure workload (IRVM1 — 24 vCPUs, 78 GB memory, 2 TB storage) automatically added; Add Workload buttons disabled, workload locked from edit/clone/delete.</li>
                        <li><strong>Boot Disk:</strong> Sizing notes recommend 960 GB SSD/NVMe boot disk per node.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">⚙️ Sizer: ARB Overhead</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Cluster-Level Deduction:</strong> Azure Resource Bridge appliance VM (8 GB memory, 4 vCPUs) deducted from available cluster capacity in sizing and capacity bars.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">🏷️ Sizer: MANUAL Override Badges</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>MANUAL Badge:</strong> Green "MANUAL" badge appears on any hardware dropdown when a user manually edits the value — visually distinguishes user choices from auto-scaled values.</li>
                        <li><strong>Override Persistence:</strong> MANUAL overrides persist across workload add, edit, delete, and clone — only the explicit button or full reset clears them.</li>
                        <li><strong>Remove Overrides:</strong> "Remove MANUAL overrides" button appears when any override is active — clears all user locks and re-runs auto-scaling.</li>
                        <li><strong>Capacity Warning:</strong> Amber warning when capacity ≥90% while MANUAL overrides are active — identifies which overrides prevent auto-scaling.</li>
                        <li><strong>Independent Disk Locks:</strong> Disk size and disk count are independently lockable — manually setting one still allows auto-scaling on the other.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">🔒 Sizer: Three-Way Mirror for 3+ Nodes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Resiliency Lock:</strong> Standard clusters with 3 or more nodes are now locked to three-way mirror only — two-way mirror option removed for 3+ node configurations.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">📝 Sizer: Sizing Notes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Text:</strong> Replaced "RAM" with "memory", updated boot drive text, added spacing around × in storage layout notes.</li>
                        <li><strong>ALDO Link:</strong> Sizing notes include a link to the disconnected operations overview documentation.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">🌍 Sizer: Region Picker</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Region Selection Modal:</strong> Select your Azure region in the Sizer before navigating to Designer — prevents the cascade reset that wiped imported cluster configuration.</li>
                        <li><strong>Cloud Toggle:</strong> Radio toggle between Azure Commercial (8 regions) and Azure Government (1 region).</li>
                        <li><strong>Region in Banner:</strong> Import confirmation banner shows the selected region (e.g. "📍 Azure region: West Europe").</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">📋 Report: Sizer Hardware & Workloads</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Hardware in Report:</strong> Full "Hardware Configuration (from Sizer)" section now rendered in the HTML report — CPU, memory, GPU, disks, resiliency, growth, and workload totals.</li>
                        <li><strong>Individual Workloads:</strong> New "Workloads (from Sizer)" section shows per-workload details — VM count/specs, AKS cluster config, AVD users/profile — with subtotals.</li>
                        <li><strong>Transparent Pass-Through:</strong> Individual workload details are passed from Sizer → Designer → Report automatically (not visible in Designer UI).</li>
                        <li><strong>Disconnected Network Link:</strong> "Plan your network for disconnected operations" link in Connectivity for disconnected deployments.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">📋 Report: AKS Arc Network Requirements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Port/VLAN Table:</strong> When AKS workloads are configured, the report shows network port requirements (22, 6443, 55000, 65000) with cross-VLAN notes.</li>
                        <li><strong>Documentation Link:</strong> Links to AKS Arc network system requirements on MS Learn.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">📋 Report: Firewall Allow List</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Endpoint Requirements:</strong> Added Firewall Allow List Endpoint Requirements row to the report Connectivity section.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">🐛 Designer: Edge Gateway Fix</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Default Gateway:</strong> Fixed the Default Gateway field being empty and disabled on the Edge 2-Node Switchless template — changed IP assignment from DHCP to static with gateway <code>192.168.100.1</code>.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">🐛 Sizer: Tiered Storage Fix</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Disk Size Badge:</strong> Fixed MANUAL badge not appearing on disk size for all-flash configurations — replaced incorrect tiered detection with <code>_isTieredStorage()</code> helper.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">🐛 Sizer: ALDO Configure in Designer Fix</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Disconnected Scenario:</strong> "Configure in Designer" for ALDO Management Cluster now correctly selects the Disconnected scenario with Management Cluster role — previously defaulted to Hyperconverged.</li>
                        <li><strong>FQDN Prompt:</strong> ALDO users are prompted for their Autonomous Cloud FQDN before navigating to the Designer, ensuring the FQDN and cluster role are pre-populated.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">📊 Sizer: ALDO Analytics Tracking</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Usage Tracking:</strong> Selecting ALDO Management Cluster now increments the Sizer analytics counter, matching the tracking behavior of workload additions.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">🔧 CI: ESLint Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Global Declaration:</strong> Added <code>selectDisconnectedOption</code> to ESLint globals to resolve CI errors.</li>
                        <li><strong>Code Style:</strong> Fixed <code>loadTemplate()</code> try-block indentation and <code>var</code>→<code>const</code> declarations.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">🐛 Sizer: ALDO Cluster Type Switch-Back Fix</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Workload Buttons:</strong> Fixed bug where Add Workload buttons remained disabled after switching away from ALDO Management Cluster back to Standard or Rack-Aware.</li>
                        <li><strong>Node Dropdown:</strong> Fixed Number of Physical Nodes dropdown staying greyed out after switching away from ALDO Management Cluster.</li>
                        <li><strong>Root Cause:</strong> <code>renderWorkloads()</code> innerHTML replacement destroyed the <code>#empty-state</code> DOM element — re-rendering with no workloads caused a TypeError that halted the cluster-type change handler before re-enabling controls. Fixed by caching the element reference.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--text-secondary); margin: 0 0 8px 0;">Version 0.17.04</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 23, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Example Template Fix (#140)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Template Completeness:</strong> Fixed issue where loading an Example Configuration Template resulted in incomplete wizard progress (67–76%) instead of 100% — all five templates now load fully complete.</li>
                        <li><strong>Template Loading Race Condition:</strong> Suppressed <code>updateUI()</code> during template loading to prevent cascading auto-defaults and disabled card recalculation between <code>selectOption()</code> calls.</li>
                        <li><strong>Template Data Fixes:</strong> Corrected <code>ports</code>, <code>intent</code>, <code>arc</code>, <code>rackAwareTorsPerRoom</code>, <code>rackAwareTorArchitecture</code> values; added missing <code>privateEndpoints</code>, <code>adOuPath</code>, disconnected fields; removed invalid <code>switchlessLinkMode</code> from Edge template.</li>
                        <li><strong>Template DOM Restoration:</strong> Fixed AD domain/DNS/OU Path inputs, SDN feature checkboxes, and management card not populating after template load due to <code>selectOption()</code> cascade resets.</li>
                        <li><strong>Edge 2-Node Switchless:</strong> Fixed ports <code>'2'→'4'</code>, intent <code>'all_traffic'→'mgmt_compute'</code>, 4-entry portConfig (mandatory for low_capacity + switchless + 2-node topology).</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">🧪 Template Regression Tests</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>46 New CI Tests:</strong> Progress validation, check counts, rack-aware zones, disconnected constraints, data completeness, and updateUI() constraint validation tests to prevent future template/designer mismatches.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--text-secondary); margin: 0 0 8px 0;">Version 0.17.00</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 23, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔌 Disconnected Operations Wizard</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Cluster Role Selection:</strong> New D1 wizard step — choose Management Cluster (fixed 3 nodes, hosts the disconnected operations appliance VM) or Workload Cluster (1–16 nodes, connects via Autonomous Cloud FQDN).</li>
                        <li><strong>Autonomous Cloud FQDN Endpoint:</strong> New D2 step with real-time FQDN validation and confirm/edit gate — all subsequent wizard steps are hidden until the FQDN is confirmed.</li>
                        <li><strong>Context Banner:</strong> "Why Azure Cloud & Region are still required" info banner displayed for management clusters alongside the FQDN step.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">📊 Disconnected Network Diagrams</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>26 Network Topology Diagrams:</strong> Complete set covering all intent configurations (fully converged, disaggregated, mgmt+compute, compute+storage, 4-intent, 4-storage, switchless 2/3/4-node, single-node workload variants) × 2 outbound modes (Limited Connectivity + Air-Gapped).</li>
                        <li><strong>Intelligent Diagram Routing:</strong> Automatic diagram selection based on cluster role, node count, intent type, storage topology, port count, and custom NIC assignments.</li>
                        <li><strong>Single-Node Workload Variants:</strong> Dedicated diagrams for single-node workload clusters in fully converged (1 intent), mgmt+compute/storage (2 intent), and disaggregated (3 intent) configurations.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">⚙️ Improvements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>DNS Validation:</strong> DNS servers are now validated against node IPs and default gateway to prevent IP conflicts.</li>
                        <li><strong>Scenario Description:</strong> Updated disconnected mode description with accurate feature availability information.</li>
                        <li><strong>Outbound Comparison:</strong> Removed cons section from Air-Gapped and Limited Connectivity comparison cards for cleaner presentation.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--text-secondary); margin: 0 0 8px 0;">Version 0.16.04</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 20, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">✨ Sizer UI Layout Improvements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>ODIN Logo & What's New:</strong> Added the ODIN logo and version/What's New link to the Sizer header, matching the Designer page branding.</li>
                        <li><strong>Reset Button Repositioned:</strong> Moved Reset into the Workload Scenarios section with a confirmation prompt when workloads exist.</li>
                        <li><strong>Export Buttons Below Notes:</strong> Save as PDF and Download Word buttons relocated below the Sizing Notes section.</li>
                        <li><strong>Shared Changelog Module:</strong> Extracted What's New into a shared JavaScript module used by both Designer and Sizer.</li>
                        <li><strong>S2D Resiliency Repair Storage Reservation:</strong> 1 × capacity disk per node (up to 4 × max) of raw pool space is now reserved for S2D repair jobs, reducing reported usable storage.</li>
                        <li><strong>Workload Analytics Tracking:</strong> Each new workload added (VM, AKS, or AVD) is now tracked via Firebase analytics, displayed as "Sizes Calculated" on the main page stats bar.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">🎨 Mobile & UI Polish</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Designer: Mobile stats bar 2×2:</strong> Page analytics bar displays as a 2×2 grid on mobile devices instead of a single row of 4.</li>
                        <li><strong>Sizer: "Estimated Power, Heat & Rack Space":</strong> Updated heading to include "Heat" since BTU/hr values are displayed; power units expanded to "Watts"; BTU is now a Wikipedia hyperlink.</li>
                        <li><strong>Sizer: Mobile layout consistency:</strong> On mobile, the Sizer header now matches the Designer page — ODIN logo and What's New centered at top, title and subtitle below.</li>
                        <li><strong>Sizer: iOS Safari Mobile Centering:</strong> Fixed centering of logo, What's New, and title text on iOS Safari mobile devices.</li>
                        <li><strong>Sizer: Mobile Logo & Text Size:</strong> Increased logo and What's New text size on mobile for improved readability.</li>
                        <li><strong>Sizer: Default 2 Node cluster:</strong> Default cluster changed from 3 Node / Three-Way Mirror to 2 Node / Two-Way Mirror, reducing the starting hardware cost. Three-Way Mirror is auto-selected when 3+ nodes are configured.</li>
                        <li><strong>Security: Removed invalid meta tags:</strong> Removed X-Frame-Options and X-XSS-Protection meta tags (HTTP-header-only, caused console warnings).</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">⚙️ Sizer Scaling Improvements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Node Preference over Ratio/Memory:</strong> The sizer now prefers adding additional nodes before escalating the vCPU ratio above 4:1 or bumping memory above 2 TB — conservative auto-scaling caps memory at 2 TB and holds ratio at 4:1, with an aggressive pass only when needed.</li>
                        <li><strong>Auto-Down-Scaling after Aggressive Pass:</strong> After the aggressive pass bumps memory or ratio, a node-reduction loop steps the node count back down while keeping utilization under 90%, re-running conservative auto-scale at each step.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">🐛 Sizer Bug Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>vCPU Ratio AUTO Badge:</strong> Fixed AUTO badge not persisting on the vCPU Overcommit Ratio field after auto-scaling.</li>
                        <li><strong>vCPU Ratio Label:</strong> Corrected "pCPU to vCPU" to "vCPU to pCPU" overcommit ratio in sizing notes.</li>
                        <li><strong>Node Recommendation Memory Cap:</strong> Fixed node recommendation underestimating per-node capacity when memory exceeds 1 TB, preventing unnecessary node scaling.</li>
                        <li><strong>Stale Node Recommendation:</strong> Node recommendation message now recalculates when manually changing node count, showing accurate guidance.</li>
                        <li><strong>Manual Hardware Override:</strong> Memory, CPU cores, and CPU sockets manual changes are now respected by auto-scaling instead of being overridden.</li>
                        <li><strong>Node Count Manual Increase:</strong> Fixed node count resetting to the auto-recommended value when manually increased (e.g. 5 → 6).</li>
                        <li><strong>1.5 TB Memory Threshold:</strong> For small clusters (&lt; 10 nodes), per-node memory is capped at 1.5 TB in both node recommendations and memory headroom auto-scaling, preferring to add a node over jumping to expensive 2 TB+ DIMMs.</li>
                        <li><strong>Memory Headroom Threshold:</strong> Raised memory headroom from 80% to 85% to avoid unnecessary DIMM tier jumps when utilisation is within range.</li>
                        <li><strong>Bidirectional Memory &amp; CPU Auto-Scaling:</strong> Memory and CPU cores now scale down when more nodes reduce per-node requirements, keeping hardware at the smallest sufficient option.</li>
                        <li><strong>Sizing Notes Reorder:</strong> Cluster size + N+1 note is now the first item (e.g. "5 x Node Cluster - N+1 capacity"); hardware note updated to "Per node hardware configuration" format.</li>
                        <li><strong>Resiliency Sync:</strong> Fixed sizing notes showing "Two-way mirror" while the dropdown displayed "Three-Way" for large clusters — resiliency variables are now re-read after node recommendation changes the dropdown.</li>
                        <li><strong>Deterministic Node Estimation:</strong> Fixed adding future growth (e.g. 10%) reducing the recommended node count — node estimation now uses a fixed memory cap instead of reading stale DOM state.</li>
                        <li><strong>AMD Auto-Switch before 6:1 Ratio:</strong> Before escalating from 5:1 to 6:1 vCPU ratio, the sizer now tries switching to AMD CPUs with more physical cores (e.g. AMD Turin 192 cores/socket) to resolve compute pressure at 5:1, keeping the overcommit ratio lower.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">🧪 Tests: Large Cluster & Scaling</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>New Test Suites:</strong> Added tests for node-weight constants, deterministic memory cap, conservative/aggressive auto-scale modes, large cluster node recommendations, node preference verification, and AMD auto-switch before 6:1 ratio.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.16.03</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 19, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Custom Intent 8-Port Zone Restrictions (<a href='https://github.com/Azure/odinforazurelocal/issues/130'>#130</a> follow-up)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Restricted Zones:</strong> For 8-port custom intent, the wizard now only shows the 4 valid zones: Management + Compute (required), Compute 1 (optional), Compute 2 (optional), and Storage (required). Management, Compute + Storage, and Group All Traffic zones are hidden.</li>
                        <li><strong>Smart Defaults:</strong> The default adapter mapping pre-assigns the first 2 non-RDMA ports to Management + Compute and the last 2 RDMA ports to Storage.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.16.02</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 19, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Custom Intent 8-Port Compute Intent Fix (<a href='https://github.com/Azure/odinforazurelocal/issues/130'>#130</a>)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Separate Compute Intents:</strong> With 8 ports and custom intent, the wizard now offers two distinct compute zones (Compute 1 and Compute 2) instead of a single shared compute bucket. This allows users to create two independent compute intents as required by the Azure Local Network ATC specification.</li>
                        <li><strong>Report &amp; ARM Alignment:</strong> The Configuration Report diagram and ARM template output correctly reflect the user's custom intent assignment with separate compute intents.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.16.01</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 17, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🧮 Sizer: UX Improvements, Power Estimates, Auto-Scale Enhancements &amp; Storage Limit Enforcement</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Standardised Disk Size Dropdown:</strong> Disk size inputs replaced with a dropdown of standard NVMe/SSD capacities (0.96, 1.92, 3.84, 7.68, 15.36 TB), eliminating invalid free-text entries.</li>
                        <li><strong>Delete Confirmation Dialog:</strong> Deleting a workload now requires confirmation, preventing accidental removal.</li>
                        <li><strong>Clone Workload:</strong> New clone button on each workload card to duplicate a workload with all its settings.</li>
                        <li><strong>Estimated Power &amp; Rack Space:</strong> New section showing per-node power (W), total cluster power, BTU/hr, and rack units (including 2× ToR switches). Estimates based on CPU TDP, memory DIMMs, data disks, OS boot disks, GPUs, and system overhead. Consult your OEM hardware partner for accurate planning.</li>
                        <li><strong>AVD Custom Profile Validation:</strong> Custom AVD profiles now warn if RAM/vCPU or vCPUs/user values fall outside recommended ranges.</li>
                        <li><strong>Print Stylesheet:</strong> Improved print/PDF output — hides config panel and action buttons, results go full-width, page breaks avoided inside sections.</li>
                        <li><strong>Keyboard Accessibility:</strong> Escape closes the active modal; Tab/Shift+Tab focus is trapped inside open modals; first input auto-focused on open.</li>
                        <li><strong>vCPU Ratio Manual Override:</strong> Users can now manually set the vCPU Overcommit Ratio without auto-scaling overriding their selection. The lock resets when workloads are added or removed.</li>
                        <li><strong>AMD CPU Suggestion Tip:</strong> When Intel cores/sockets are maxed and compute ≥80% at baseline 4:1, a tip suggests AMD EPYC Turin with up to 192 cores per socket (384 dual socket).</li>
                        <li><strong>AMD EPYC Turin Core Options:</strong> Updated to include 144, 160, and 192 cores per socket, reflecting the full Turin product line.</li>
                        <li><strong>Auto-Scaled Field Indicators:</strong> Auto-scaled hardware fields now show a purple glow animation and "AUTO" badge for clear visual feedback.</li>
                        <li><strong>Capacity Label Clarity:</strong> "Capacity Breakdown" → "Capacity Usage for Workload"; sub-labels now include "- Consumed" suffix.</li>
                        <li><strong>Infrastructure_1 Volume:</strong> 256 GB usable capacity reserved by Storage Spaces Direct is now deducted from usable storage in all calculations.</li>
                        <li><strong>Disk Bay Consolidation:</strong> When ≥50% of disk bays would be filled, the sizer evaluates fewer larger disks to free bays for future expansion.</li>
                        <li><strong>Storage Limit Enforcement:</strong> Configurations exceeding 400 TB/machine or 4 PB/pool are flagged with 🚫 errors, a red banner, and export/Designer are blocked.</li>
                        <li><strong>Dead Code Cleanup:</strong> Removed unused dual parity option, dead functions, and consolidated resiliency constants.</li>
                        <li><strong>Power Estimate Core Scaling:</strong> CPU TDP now scales with selected core count (40% base + 60% proportional), so reducing cores visibly reduces estimated power.</li>
                        <li><strong>Single Node Default Resiliency:</strong> Single-node clusters now default to Two-Way Mirror instead of Simple (No Fault Tolerance).</li>
                        <li><strong>Sizing Notes Consistency:</strong> Fixed edit-vs-add inconsistencies in vCPU ratio warnings and memory calculations.</li>
                        <li><strong>Cluster Type &amp; Nodes Label Styling:</strong> Bolder weight, larger font, and primary text colour for the Cluster Type and Number of Physical Nodes labels.</li>
                        <li><strong>Disk Consolidation Count Fix:</strong> Fixed consolidation only increasing disk count — now bidirectional; stale counts no longer persist after page refresh/resume.</li>
                        <li><strong>Consolidation Note After Headroom:</strong> Fixed consolidation sizing note showing the wrong disk count when the storage headroom pass added extra disks.</li>
                        <li><strong>HTML Validation Fix:</strong> Encoded raw &amp; as &amp;amp; in the sizer heading to resolve validation errors.</li>
                        <li><strong>AUTO Badge Persistence Fix:</strong> Fixed AUTO badges disappearing from CPU Cores per Socket and Memory per Node when adding workloads that scale nodes without changing per-node hardware values.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.15.98</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 16, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Default Gateway Field Fix for Safari (<a href='https://github.com/Azure/odinforazurelocal/issues/98'>#98</a>)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Gateway Field Consistency:</strong> Default Gateway is now disabled with opacity when no IP type is selected, matching sibling inputs. Fixes an issue on Safari (macOS) where the field could become unclickable due to inconsistent compositing states.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.15.97</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 16, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔧 Dynamic Storage Networks for Switched Storage (<a href='https://github.com/Azure/odinforazurelocal/issues/113'>#113</a>)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Dynamic Storage Network Count:</strong> Switched storage now dynamically determines the number of storage networks based on NIC count, supporting up to 8 per Network ATC (previously hardcoded to 2).</li>
                        <li><strong>VLAN Override UI:</strong> Step 08 Intent Overrides renders the correct number of VLAN ID fields with defaults 711–718.</li>
                        <li><strong>ARM Template:</strong> The storageNetworkList array now includes all N storage network entries with correct adapter names and VLANs.</li>
                        <li><strong>All Traffic Intent:</strong> Fully converged (all_traffic) with 4+ ports correctly recognises all ports as carrying storage traffic.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.15.96</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 16, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 DCB QoS System/Cluster Priority Default Correction (<a href='https://github.com/Azure/odinforazurelocal/issues/117'>#117</a>)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Fixed Default Cluster Priority:</strong> Corrected the System/Cluster Priority dropdown default from "5" to "7" per <a href="https://learn.microsoft.com/en-us/windows-server/networking/network-atc/network-atc#default-data-center-bridging-dcb-configuration" target="_blank">Microsoft Network ATC documentation</a>.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.15.95</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 15, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🧮 Sizer: Free-Input Configuration, Hardware Validation &amp; Catalog Alignment (<a href='https://github.com/Azure/odinforazurelocal/issues/119'>#119</a>)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>DIMM-Symmetric Memory:</strong> Memory per Node uses server-realistic DIMM-symmetric values (64–4096 GB) matching symmetric DIMM populations across 24 DIMM slots.</li>
                        <li><strong>Expanded Disk Count Options:</strong> Capacity Disks per Node and Cache Disks per Node dropdowns now include every value from 2–24 (capacity, all-flash) / 2–16 (capacity, hybrid) and 2–8 (cache).</li>
                        <li><strong>Disk Size Auto-Scaling:</strong> When disk count reaches 24 and storage is still insufficient, auto-scale steps up disk size through standard capacities (0.96 → 1.92 → 3.84 → 7.68 → 15.36 TB).</li>
                        <li><strong>CPU Sockets Capped at 2:</strong> Removed 4-socket option — Azure Local certified hardware supports 1 or 2 sockets only.</li>
                        <li><strong>Configurable vCPU Ratio:</strong> New Advanced Settings with selectable vCPU-to-pCPU ratio (1:1, 2:1, 4:1, 5:1, 6:1) — replaces the hardcoded 4:1 assumption.</li>
                        <li><strong>GPU Model Granularity:</strong> GPU dropdown now lists individual NVIDIA models (A2, A16, L4, L40, L40S) with VRAM and TDP per model — select 0, 1, or 2 GPUs per node.</li>
                        <li><strong>Intel Xeon D 27xx (Edge):</strong> Added Intel Xeon D-2700 (Ice Lake-D) CPU generation for edge/rugged deployments.</li>
                        <li><strong>Min 2 Capacity &amp; Cache Disks:</strong> Disk count minimums raised from 1 to 2, matching Azure Local system requirements.</li>
                        <li><strong>Hybrid Disk Chassis Limit:</strong> Cache disks capped at 8, hybrid capacity at 16 (24 total drive bays per 2U chassis, 1:2 cache-to-capacity ratio).</li>
                        <li><strong>Mixed All-Flash Disk Limit:</strong> Same 24 drive bay constraint for mixed all-flash (NVMe cache + SSD capacity). All-flash single-type recommended for increased capacity.</li>
                        <li><strong>Single-Node All-Flash Only:</strong> Single-node clusters now block hybrid storage.</li>
                        <li><strong>Storage Warnings:</strong> New sizing notes for cache metadata overhead (4 GB/TB), 400 TB per-machine limit, and 4 PB cluster cap.</li>
                        <li><strong>Infrastructure Notes:</strong> New sizing notes for RDMA/25 GbE+ networking and boot/OS drive requirements.</li>
                        <li><strong>Updated Auto-Scale Logic:</strong> Hardware auto-scaling steps through DIMM-symmetric memory options and disk counts instead of arbitrary increments.</li>
                        <li><strong>Cluster Size Bar:</strong> New capacity bar showing physical node count with N+1 servicing and redundancy note.</li>
                        <li><strong>Rack-Aware Cluster Size:</strong> Cluster size bar adjusts maximum from 16 to 8 nodes for Rack-Aware clusters.</li>
                        <li><strong>vCPU Ratio Auto-Escalation:</strong> When compute ≥90% and cores/sockets are maxed, auto-escalates from 4:1 → 5:1 → 6:1 with a 🔴 warning in sizing notes.</li>
                        <li><strong>Sizer-to-Report Data Flow:</strong> vCPU ratio, GPU, future growth, and cluster type now carry through to Configuration Report.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.15.01</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 12, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🧮 ODIN Sizer (Preview)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Hardware Sizing Tool:</strong> New sizer calculates cluster requirements based on workload scenarios (VMs, AKS, AVD), storage resiliency, and capacity needs with an intelligent auto-sizing engine.</li>
                        <li><strong>Scale-Up Before Scale-Out:</strong> Auto-sizing favours increasing CPU cores, memory (up to 1 TB), and disks per node before recommending additional cluster nodes.</li>
                        <li><strong>Capacity Utilization Guard:</strong> Blocks configurations when Compute, Memory, or Storage utilization ≥ 90% — visual warning, red capacity bars, and disabled Designer button.</li>
                        <li><strong>Hybrid Cache Ratio:</strong> Hybrid storage enforces a 1:2 cache-to-capacity disk ratio (e.g., 6 cache + 12 HDD).</li>
                        <li><strong>Sizer-to-Designer Integration:</strong> "Configure in Designer" button transfers the full sizer configuration into the Designer, auto-populating steps 01–05 (Hyperconverged, Azure Commercial, East US, cluster type, and node count).</li>
                        <li><strong>"Unsure? Start with Sizer" Links:</strong> Steps 04 (Cluster Configuration) and 05 (Cluster Size) now include a navigation link to launch the Sizer for users who need guidance.</li>
                        <li><strong>Hardware in Configuration Report:</strong> When imported from Sizer, reports include CPU, memory, storage, resiliency, and workload summary details.</li>
                        <li><strong>Session Persistence:</strong> Sizer state auto-saves to localStorage with Resume / Start Fresh prompt on return.</li>
                        <li><strong>Export Options:</strong> Save as PDF and Word export for sizer results.</li>
                        <li><strong>Edit Workloads:</strong> Edit existing workloads via cog icon on workload cards.</li>
                        <li><strong>Official Azure Icons:</strong> VM, AKS Arc, and AVD workload types use official Azure service icons.</li>
                        <li><strong>ODIN Favicon:</strong> ODIN logo shown as browser favicon across all pages.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🖥️ AVD Workload Enhancements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Session Type:</strong> Multi-session (shared VMs) / single-session (dedicated VM per user) dropdown aligned to Microsoft session host sizing guidelines.</li>
                        <li><strong>Heavy Profile:</strong> New workload tier for engineers and content creators.</li>
                        <li><strong>Max Concurrency %:</strong> Default 90% reduces compute/memory sizing for realistic peak loads. Auto-hidden for single-session.</li>
                        <li><strong>FSLogix Profile Storage:</strong> Optional per-user profile container storage (default 30 GB).</li>
                        <li><strong>Knowledge Links:</strong> Links to AVD for Azure Local architecture guide and session host sizing guidelines.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🛡️ Resiliency &amp; Sizing Notes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>2-Way Mirror Warning:</strong> Recommendation banner when 2-way mirror is selected on a 3+ node cluster.</li>
                        <li><strong>80% Headroom Auto-Scale:</strong> Automatically bumps CPU cores/sockets and memory when capacity exceeds 80%.</li>
                        <li><strong>Improved Resiliency Notes:</strong> Clearer descriptions for 2-way, 3-way, and 4-way mirror efficiency and fault domain details.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.14.61</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 12, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Bug Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>2-Node Switchless Diagram Port Labels (<a href='https://github.com/Azure/odinforazurelocal/issues/93'>#93</a>):</strong> The Configuration Report diagram for 2-node switchless now correctly reflects the user's custom adapter mapping instead of always showing the default Port 1,2 / Port 3,4 split.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.14.59</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 12, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Bug Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Summary Blade NIC Mapping (<a href='https://github.com/Azure/odinforazurelocal/issues/88'>#88</a>):</strong> The right-side summary blade now updates to reflect custom adapter mapping after confirming, instead of always showing the default port assignments.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.14.58</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 12, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Bug Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Character Encoding Fix (<a href='https://github.com/Azure/odinforazurelocal/issues/103'>#103</a>):</strong> Fixed corrupted UTF-8 characters in Configuration Report diagram titles and legends (em dashes, arrows, emojis displaying as garbled text).</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.14.57</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 12, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Bug Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Storage Subnet CIDRs (<a href='https://github.com/Azure/odinforazurelocal/issues/99'>#99</a>):</strong> SVG diagram legends now show correct Network ATC default subnets (10.71.x.0/24) when Auto IP is enabled, instead of incorrect 10.0.x.0/24 addresses.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.14.56</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 11, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">✨ Improvements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>draw.io Orthogonal Routing (<a href='https://github.com/Azure/odinforazurelocal/issues/94'>#94</a>):</strong> Switchless storage connectors now use L-shaped orthogonal routing with dedicated lanes per subnet instead of straight overlapping lines.</li>
                        <li><strong>Canonical Switchless Port Layout:</strong> Switchless topologies force canonical port allocation ensuring correct mesh connectivity for all node counts.</li>
                        <li><strong>Report-Only Export:</strong> draw.io download is now available exclusively on the Configuration Report page.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.14.55</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 11, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Bug Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Diagram Export for draw.io (<a href='https://github.com/Azure/odinforazurelocal/issues/94'>#94</a>):</strong> Replaced Mermaid export with draw.io format for higher-quality, editable network topology diagrams.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.14.54</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 10, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Bug Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>NIC Mapping to Intent (#88):</strong> Fixed adapter-to-intent assignment ignoring RDMA status on Low Capacity scale. Non-RDMA ports are now correctly preferred for Management + Compute across all scales, keeping RDMA ports available for Storage.</li>
                        <li><strong>Safari Drag-and-Drop (#88):</strong> Fixed adapter mapping "flip-flop" on Safari where a click event fired after drag-and-drop, causing the click-to-swap fallback to unintentionally reverse the user's drag operation.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">✨ Improvements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Mobile-Responsive Navigation (#87):</strong> Nav bar collapses to icon-only on mobile portrait (≤768px). Onboarding card is now scrollable with the "Next" button always reachable on small screens.</li>
                        <li><strong>Mermaid Diagram Export (#86):</strong> Copy or download the network topology diagram as portable Mermaid markup with intent-grouped adapter subgraphs and switchless storage subnet connections with CIDR labels.</li>
                        <li><strong>Touch Device Support:</strong> Added tap-to-select fallback for adapter mapping on mobile Safari and other touch devices where HTML5 drag-and-drop is not supported.</li>
                        <li><strong>215 Unit Tests:</strong> Expanded test suite from 198 to 215 tests with regression coverage for NIC mapping fixes.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.14.53</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 9, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Bug Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>ARM Storage Adapter Naming (#74):</strong> Fixed ARM template where both StorageNetwork1 and StorageNetwork2 incorrectly used the same adapter name (SMB1). StorageNetwork2 now correctly references the second adapter.</li>
                        <li><strong>VLAN ID Defaults of Zero (#75):</strong> Fixed empty string and zero VLAN values being treated as valid, which produced invalid VLAN ID 0. Proper defaults (711/712) are now applied.</li>
                        <li><strong>NIC Speed Locked on Single-Node (#76):</strong> Removed forced 10 GbE speed override on single-node clusters, allowing users to retain their selected NIC speed.</li>
                        <li><strong>IP Address Validation (#78):</strong> Node IPs, DNS servers, and inline validators now reject network (.0) and broadcast (.255) addresses with clear error messages.</li>
                        <li><strong>Switchless Intent Adapters:</strong> Fixed ARM <code>intentList</code> where switchless storage adapters were named SMB1, SMB2 instead of using the wizard's port display names (Port 3, Port 4, etc.).</li>
                        <li><strong>Default Gateway Validation:</strong> Fixed "Complete These Sections: Default Gateway" warning appearing incorrectly after resuming a saved session or loading a template.</li>
                        <li><strong>Storage VLAN Placeholders:</strong> Fixed ARM output showing <code>REPLACE_WITH_STORAGE_VLAN</code> instead of actual VLAN IDs when using custom intent with adapter mapping confirmed.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">✨ Improvements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Port Name Consistency:</strong> ARM parameter file adapter names now match the wizard's port display names (e.g., Port 1, Port 2) instead of generic NIC1/SMB1 prefixes.</li>
                        <li><strong>Configuration Summary Labels:</strong> The sidebar Configuration Summary now shows custom port names instead of generic "NIC X" labels.</li>
                        <li><strong>DNS Validation Gating:</strong> DNS server validation now blocks report and ARM generation instead of only showing a warning.</li>
                        <li><strong>Shared Navigation Bar:</strong> Centralized nav bar into a shared <code>js/nav.js</code> component used by all pages, with a new 💡 Feedback link to GitHub Issues.</li>
                        <li><strong>Sizer Disclaimer:</strong> Added development status notice on the Sizer page.</li>
                        <li><strong>CI Pipeline Hardening:</strong> ESLint, unit tests, and HTML validation CI jobs now block pull request merges on failure.</li>
                        <li><strong>198 Unit Tests:</strong> Expanded test suite from 136 to 198 tests with regression coverage for all bug fixes.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.14.52</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 6, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔧 New Features & Improvements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Markdown Report Export:</strong> New "Download Markdown" button on the Configuration Report page — export your full report as a <code>.md</code> file with embedded network diagrams for documentation, wikis, or version control.</li>
                        <li><strong>Custom Intent Diagram Grouping:</strong> Fixed network diagram to properly group adapters by intent when using custom intent configurations.</li>
                        <li><strong>Non-Contiguous Port Support:</strong> When ports from different slots are assigned to the same intent, they are now displayed adjacent to each other in the diagram.</li>
                        <li><strong>Duplicate Adapter Name Validation:</strong> Prevents duplicate adapter names in port configuration with visual feedback (red border, warning label) and blocks report generation until resolved.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.14.51</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 5, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🚀 Automated Build Pipeline</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>GitHub Actions CI/CD:</strong> Automated build validation pipeline runs on every push and pull request.</li>
                        <li><strong>ESLint Integration:</strong> JavaScript code quality checks with comprehensive linting rules.</li>
                        <li><strong>HTML Validation:</strong> Automated HTML5 validation to catch markup errors early.</li>
                        <li><strong>136 Unit Tests:</strong> Automated test suite runs in headless Chromium browser.</li>
                        <li><strong>Code Quality Gates:</strong> Pull requests must pass all checks before merge.</li>
                        <li><strong>RFC 1918 DNS Validation:</strong> DNS servers must be private IPs when using Active Directory.</li>
                        <li><strong>Light Mode Input Fix:</strong> All input fields now display correctly in light theme.</li>
                        <li><strong>Keyboard Navigation:</strong> Option cards support Tab and Enter/Space selection.</li>
                        <li><strong>SDN Management Resume Fix:</strong> SDN Management selection now restores when resuming a session.</li>
                        <li><strong>Infrastructure Network Resume Fix:</strong> Infrastructure Network validation now works correctly when resuming a session.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.14.50</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 5, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🛠️ Codebase Optimization & Modularization</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Project Reorganized:</strong> Cleaner folder structure with dedicated directories for ARM, Report, CSS, Images, JS modules, Tests, and Scripts.</li>
                        <li><strong>Phase 2A Modularization:</strong> Extracted formatting, validation, and DNS functions into dedicated JavaScript modules for better maintainability.</li>
                        <li><strong>136 Unit Tests:</strong> Comprehensive test coverage expanded from 34 to 136 tests covering all utility modules.</li>
                        <li><strong>Preview Button Removed:</strong> Removed redundant "Preview Cluster Configuration" button - use the Configuration Summary panel instead.</li>
                        <li><strong>Documentation Refreshed:</strong> Updated Quick Start guide and archived outdated planning documents.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.14.2</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 5, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 ARM Template Import Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Adapter Names Preserved:</strong> Importing ARM templates now preserves adapter names (NIC1, NIC2, SMB1, SMB2, etc.) from the template.</li>
                        <li><strong>Single-Node Diagram:</strong> Fixed host networking diagram display for single-node deployments.</li>
                        <li><strong>Management + Compute Adapters:</strong> Fixed NIC adapter loading for Management + Compute intent during ARM import.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.13.30</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 5, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📥 ARM Import & Theme Improvements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Private Endpoints Import:</strong> ARM import dialog now asks about Private Endpoints usage - select Yes to specify which Azure services have Private Link configured.</li>
                        <li><strong>Rack-Aware Node Validation:</strong> Rack-Aware clusters now only allow 2, 4, 6, or 8 nodes (even numbers for balanced rack distribution).</li>
                        <li><strong>Sizer Section Reorder:</strong> Workload Scenario section now appears first, followed by Cluster Configuration.</li>
                        <li><strong>Progress Bar Theme:</strong> The designer wizard progress bar now properly responds to light/dark theme changes.</li>
                        <li><strong>Navigation Theme Support:</strong> Navigation bar and dropdowns now properly respond to light/dark theme changes.</li>
                        <li><strong>Disclaimer Banner Theme:</strong> The disclaimer banner now properly responds to light/dark theme changes.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.13.19</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 5, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🌙 Theme Toggle & Sizer Preview</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Sizer Preview Badge:</strong> "Preview" badge now appears on the Sizer tab button in the navigation bar.</li>
                        <li><strong>Theme Toggle in Nav:</strong> Light/Dark mode toggle added to the navigation bar for easy access on all pages.</li>
                        <li><strong>Cross-Page Theme Sync:</strong> Theme preference now syncs across Designer, Knowledge, and Sizer pages.</li>
                        <li><strong>Custom Network Adapter Names:</strong> Rename physical ports in Port Configuration - names propagate everywhere.</li>
                        <li><strong>ARM Import Enhancements:</strong> Importing ARM templates preserves custom adapter names and auto-confirms configurations.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.11.0</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 4, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🧭 Tab Navigation System</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Top Navigation Bar:</strong> New fixed navigation with ODIN branding and tabs for Designer, Knowledge, and Sizer sections.</li>
                        <li><strong>ODIN Designer:</strong> The existing wizard is now accessible via the Designer tab (default view).</li>
                        <li><strong>ODIN Knowledge:</strong> Quick access to documentation including the Outbound Connectivity Guide.</li>
                        <li><strong>ODIN Sizer:</strong> Placeholder for upcoming cluster sizing tool (Coming Soon).</li>
                        <li><strong>Consistent Navigation:</strong> Main site and docs pages share the same navigation pattern.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.10.12</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">February 3, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📡 Outbound Connectivity Guide</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Architecture Documentation:</strong> Comprehensive guide for Public Path vs Private Path (ExpressRoute) scenarios.</li>
                        <li><strong>Private Endpoints Selection:</strong> New wizard step for selecting Azure services that use Private Link.</li>
                        <li><strong>Dynamic Connectivity Diagrams:</strong> Report displays appropriate architecture diagram based on your selections.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.10.11</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 28, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔧 Switchless Storage IPs by Adapter</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>ARM Template Alignment:</strong> Switchless storage adapter IPs now display grouped by SMB adapter (SMB1, SMB2, etc.) matching the ARM template structure.</li>
                        <li><strong>Node-to-IP Mapping:</strong> Each adapter shows which node gets which IP, consistent with the generated ARM parameters.</li>
                        <li><strong>2/3/4-Node Support:</strong> Proper subnet-to-adapter mapping for all switchless node counts.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.10.10</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 28, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔧 Switchless Storage Adapter IPs</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Switchless Support:</strong> Configuration Report now displays storage adapter IPs for switchless storage when Auto IP is disabled.</li>
                        <li><strong>Subnet-Based Display:</strong> Shows each switchless subnet with its two assigned IPs (one per connected node pair).</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.10.9</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 28, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔧 Auto IP Storage Display Correction</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Auto IP Subnet Only:</strong> When Storage Auto IP is enabled, report now shows only the subnet (10.71.0.0/16) since IPs are assigned automatically by Network ATC.</li>
                        <li><strong>Custom Subnets Unchanged:</strong> Storage adapter IPs continue to display when Auto IP is disabled (user-defined subnets).</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.10.8</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 28, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔧 Storage Adapter IPs for Auto IP Enabled</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Auto IP Storage IPs:</strong> Configuration Report now shows default Network ATC storage adapter IPs (10.71.x.x) when Storage Auto IP is enabled.</li>
                        <li><strong>Both Scenarios Covered:</strong> Storage adapter IPs now display for both Auto IP enabled and disabled configurations.</li>
                        <li><strong>Improved Node IP Display:</strong> More robust node name fallback when displaying infrastructure IPs.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.10.7</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 28, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔧 IP Address Display in Report (Issue #11)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Node Infrastructure IPs:</strong> Configuration Report now shows each node's name and IP address in the Infrastructure Network section.</li>
                        <li><strong>Storage Adapter IPs:</strong> When Storage Auto IP is disabled, report displays calculated storage adapter IPs for each node per subnet.</li>
                        <li><strong>ARM Template Alignment:</strong> Report now shows the exact IP addresses that will be used in ARM template deployment.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.10.6</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 28, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔧 Storage Intent Subnet Display (Issue #9)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Storage Subnets in Report:</strong> Configuration Report now displays storage intent subnet information.</li>
                        <li><strong>Auto IP Enabled:</strong> Shows default Network ATC subnet (10.71.0.0/16) when Storage Auto IP is enabled.</li>
                        <li><strong>Custom Subnets:</strong> Displays user-defined storage subnets when Storage Auto IP is disabled.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.10.5</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 28, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔧 Configuration Report Security Details (Issue #7)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Security Details Display:</strong> Configuration Report now shows all security configuration details when using customized security settings.</li>
                        <li><strong>Fixed Property Names:</strong> Corrected property name mismatches between wizard state and report rendering.</li>
                        <li><strong>All Settings Visible:</strong> WDAC, Credential Guard, Drift Control, SMB Signing, SMB Encryption, and BitLocker settings now display correctly.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.10.4</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 22, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔧 Single-Node Storage Intent Support (Issue #100)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Storage Intent for Single-Node:</strong> Single-node (1-node) clusters can now configure storage intent with all options available.</li>
                        <li><strong>All Intents Available:</strong> All Traffic, Mgmt + Compute, Compute + Storage, and Custom intents now work for single-node.</li>
                        <li><strong>RDMA Requirements:</strong> Non-low-capacity requires 2 RDMA ports; Low Capacity keeps RDMA optional.</li>
                        <li><strong>Updated Defaults:</strong> Non-low-capacity single-node now defaults to 10GbE with RoCEv2 RDMA enabled.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.10.3</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 20, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📝 Auto-Populate Storage Subnets (Issue #95)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Storage Subnet Auto-Fill:</strong> Entering the first storage subnet automatically populates remaining fields by incrementing the 3rd octet.</li>
                        <li><strong>Smart Population:</strong> Only empty fields are auto-filled; existing values are preserved.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.10.2</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 20, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">⚙️ SDN Configuration Redesign (Step 18)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Enable/Disable Selection:</strong> Step 18 now starts with a clear Yes/No choice for enabling SDN.</li>
                        <li><strong>Conditional Features:</strong> SDN feature cards (LNET, NSG, VNET, SLB) only appear when SDN is enabled.</li>
                        <li><strong>Clearer Flow:</strong> Since SDN is optional and not reflected in ARM templates, this provides a clearer user experience.</li>
                        <li><strong>Import Support:</strong> ARM template imports with SDN settings now properly restore the enabled state and features.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.10.1</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 19, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📥 ARM Template Import Options (Issue #90)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Import Options Dialog:</strong> When importing ARM templates, a dialog now prompts for settings not included in ARM templates.</li>
                        <li><strong>Arc Gateway:</strong> Specify if the deployment uses Arc Gateway for secure connectivity.</li>
                        <li><strong>Enterprise Proxy:</strong> Specify if the deployment routes through an enterprise proxy.</li>
                        <li><strong>SDN Configuration:</strong> Choose SDN mode: None, Arc-managed (LNets/NSGs or full), or Legacy (WAC-managed).</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.10.0</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 19, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 ARM Parameters Pre-Population (Issue #85, #86)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>OU Path Auto-Population:</strong> The OU Path field is now pre-filled with the value from the wizard. If already provided, the input field is hidden.</li>
                        <li><strong>Cluster Name Loading:</strong> The Cluster Name field is now properly loaded when navigating to the ARM Parameters page.</li>
                        <li><strong>HCI Resource Provider Object ID:</strong> This field is now pre-populated from the parameters payload when present.</li>
                        <li><strong>Additional Fields:</strong> Extended pre-population to Tenant ID, Key Vault, Storage Accounts, and Custom Location.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.9.9</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 14, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">✨ ARM Placeholder Input Enhancement</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Complete Placeholder Form:</strong> Users can now input all ARM template placeholder values directly on the ARM page.</li>
                        <li><strong>Organized Sections:</strong> Inputs grouped into Azure Context, Cluster Configuration, Azure Resources, and Arc Node Resource IDs.</li>
                        <li><strong>Dynamic Arc Node Inputs:</strong> Arc node resource ID fields automatically generated based on cluster node count.</li>
                        <li><strong>Real-time Updates:</strong> Parameters JSON updates instantly as values are entered.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.9.8</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 14, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Required Badge Styling (Issue #76)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Badge-Style Labels:</strong> "Required" indicators for Cloud Witness and Storage Switched now use the same badge styling as "Recommended" badges.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.9.7</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 14, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">✨ Deploy to Azure UX Enhancement</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Step-by-Step Instructions:</strong> Added detailed guide on how to copy parameters to Azure Portal.</li>
                        <li><strong>Copy Parameters Button:</strong> New button copies JSON and scrolls to the parameters section with visual feedback.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.9.5</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 14, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">✨ Enhancements (Issues #69, #70, #71)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Alphabetized Azure Regions:</strong> Commercial regions now displayed in alphabetical order for easier navigation.</li>
                        <li><strong>Low Capacity & Rack Aware Links:</strong> Added "Learn more" documentation links to cluster configuration options.</li>
                        <li><strong>Knowledge Links:</strong> Added info icons (ℹ️) to Cloud Witness and Network Traffic Intents steps linking to Microsoft documentation.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.9.4</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 14, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Bug Fix (Issue #67)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Custom Adapter Mapping Fixed:</strong> ARM output and diagrams now correctly reflect user's custom adapter port assignments (e.g., Ports 2 & 4 for Storage instead of defaulting to Ports 3 & 4).</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.9.3</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 13, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Bug Fixes (Issues #64, #65)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>DNS Server Display Fixed:</strong> DNS servers now properly display after ARM template import or session resume.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.9.2</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 13, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Bug Fixes (Issue #59)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Template Loading Fixed:</strong> Example configurations now load all fields correctly (Ports, Traffic Intent, Outbound).</li>
                        <li><strong>Missing Sections Navigation:</strong> Clicking on missing section links now scrolls to the correct step.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.9.1</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 13, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🎨 UI Improvements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Page Statistics Repositioned:</strong> Moved Page Stats below header description for better visual flow.</li>
                        <li><strong>Renamed Label:</strong> Changed "Documents Generated" to "Designs Generated" for clarity.</li>
                        <li><strong>Compact Layout:</strong> Reduced spacing below header for tighter design.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.9.0</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">January 13, 2026</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">✨ New Features (Issues #55, #56)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Missing Sections Display:</strong> Dynamic red-bordered container shows incomplete sections with clickable navigation links.</li>
                        <li><strong>Complete Example Templates:</strong> All 5 templates now include full configurations (network, DNS, nodes, ports).</li>
                        <li><strong>ARM Template Import:</strong> Import Azure ARM templates directly from Azure Portal exports with automatic parameter mapping.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.8.2</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 19, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Bug Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Custom Storage Subnets (Issue #50):</strong> Switchless diagram legends now display custom subnet CIDRs when Storage Auto IP is disabled.</li>
                        <li><strong>RDMA Tooltip:</strong> Clarified hardware requirement applies to multi-node clusters only.</li>
                        <li><strong>Code Cleanup:</strong> Simplified redundant null checks per Copilot review.</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">✨ Improvements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>MLAG Peer Links:</strong> Added visual MLAG links between ToR switches in Storage Switched diagram.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.8.1</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 19, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Bug Fixes (Issue #48)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Compare Options Popup:</strong> Fixed styling - added max-height with scrolling, visible close button with hover effect, and sticky header.</li>
                        <li><strong>ToR Switch Logic:</strong> Fixed conditional logic so 1-3 node Hyperconverged clusters can choose Single or Dual ToR, while 4+ nodes correctly restrict to Dual only.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.8.0</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 19, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">✨ New Features (Issue #47)</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>ToR Switch Options:</strong> Added Single/Dual ToR Switch selection for Storage Switched scenarios with Hyperconverged or Low Capacity clusters. Dual is required for 4+ node Hyperconverged clusters.</li>
                        <li><strong>Improved Storage Switched Diagram:</strong> Completely redesigned network diagram showing ToR switches at top, horizontal adapter layout, and uplink connections from adapters to switches.</li>
                        <li><strong>Storage Connectivity Labels:</strong> Renamed options to "Storage Switched" and "Storage Switchless" for clarity.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.7.0</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 19, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">✨ Features</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Deploy to Azure Button:</strong> One-click deployment to Azure Portal with correct ARM template pre-loaded.</li>
                        <li><strong>Node Name Auto-Population:</strong> Auto-fill sequential node names from Node 1 pattern.</li>
                        <li><strong>DCB QoS Overrides:</strong> Customize Storage Priority, System/Cluster Priority, and Bandwidth Reservation.</li>
                        <li><strong>Proxy Bypass String:</strong> Auto-generated bypass string when proxy is enabled.</li>
                        <li><strong>Custom Storage Subnets:</strong> Specify custom storage subnet CIDRs when Auto IP is disabled.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.6.2</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 18, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 iOS Mobile Layout Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Summary Panel Fixed:</strong> Configuration Summary no longer blocks the page on iOS - now properly stacks below wizard steps.</li>
                        <li><strong>Header Layout Fixed:</strong> Logo no longer overlaps title on mobile - displays above with proper sizing.</li>
                        <li><strong>Improved Reliability:</strong> Stronger CSS rules ensure proper mobile layout on iOS Safari.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.6.1</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 18, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📱 Mobile Browser Support</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Responsive Design:</strong> Full mobile and tablet support with optimized layouts for all screen sizes.</li>
                        <li><strong>Touch-Friendly:</strong> Larger touch targets, removed hover effects on touch devices, and added active states.</li>
                        <li><strong>Mobile Modals:</strong> Preview and onboarding modals now display full-screen on mobile for better usability.</li>
                        <li><strong>iOS Support:</strong> Input fields use 16px font to prevent auto-zoom on focus.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.6.0</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 18, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">✨ New Features</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Selected Option Checkmarks:</strong> Option cards now display a blue checkmark when selected for clear visual feedback.</li>
                        <li><strong>Renamed Action Buttons:</strong> "Generate Report" → "📋 Generate Cluster Design Document", "Generate ARM" → "🚀 Generate Cluster ARM Deployment Files".</li>
                    </ul>
                    <h4 style="color: var(--accent-purple); margin: 16px 0 12px 0;">🐛 Bug Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Step Indicators:</strong> Fixed all 19 step indicators to correctly show completion status.</li>
                        <li><strong>Validation Fixes:</strong> Improved validation for Network Traffic Intents, Management Connectivity, Infrastructure Network, and Active Directory steps.</li>
                        <li><strong>Import Stability:</strong> Fixed browser crash when importing configuration files.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.5.3</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 18, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Bug Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Multi-Rack Message Visibility:</strong> Fixed issue where Multi-Rack option note remained visible after changing scenarios.</li>
                        <li><strong>RDMA Dropdown Auto-Disable:</strong> RDMA dropdown now auto-disables when NICs don't have RDMA enabled in Port Configuration.</li>
                        <li><strong>Low Capacity RDMA Enforcement:</strong> Low Capacity scenarios with Switched storage no longer enforce RDMA for storage intent.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.5.2</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 18, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🎨 Logo and Header Improvements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Updated Logo:</strong> New Odin logo with improved design and proper aspect ratio.</li>
                        <li><strong>Theme-Aware Logo:</strong> Logo automatically switches between dark and light variants when toggling theme.</li>
                        <li><strong>Improved Header Layout:</strong> Title centered independently, logo on the right with version info below.</li>
                        <li><strong>Updated Disclaimer:</strong> Revised disclaimer text for clarity.</li>
                        <li><strong>Centered Disclaimer Box:</strong> Disclaimer now centered with fit-content width.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.5.0</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 17, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">✨ Professional UX Enhancements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Configuration Preview:</strong> New preview button shows complete configuration summary before generating outputs.</li>
                        <li><strong>Breadcrumb Navigation:</strong> Clickable step indicators at the top for quick navigation between sections.</li>
                        <li><strong>Keyboard Shortcuts:</strong> Press Alt+? to see all shortcuts (Alt+P preview, Alt+R report, Alt+E export, etc.).</li>
                        <li><strong>PDF Export:</strong> Export your configuration summary as a printable PDF document.</li>
                        <li><strong>Onboarding Tutorial:</strong> First-time users see a helpful 3-step introduction to the wizard.</li>
                        <li><strong>Animated Transitions:</strong> Smooth fade-in animations for steps and modals.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.4.3</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 17, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🐛 Bug Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Scale Option Names:</strong> Renamed Step 04 options for clarity: "Low Capacity" → "Hyperconverged Low Capacity", "Standard" → "Hyperconverged", "Rack Aware" → "Hyperconverged Rack Aware".</li>
                        <li><strong>AD-Less Initial State:</strong> Fixed AD-Less option showing enabled on page load before infra IP is configured.</li>
                        <li><strong>M365 Local Warning:</strong> Fixed warning message persisting after selecting another deployment type.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.4.2</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 17, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📋 Example Configuration Templates</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Renamed Button & Modal:</strong> "Load Configuration Template" → "Load Example Configuration Template" for clarity.</li>
                        <li><strong>Complete Templates:</strong> All 5 templates now include ALL required wizard settings (witnessType, proxy, securityConfiguration, activeDirectory).</li>
                        <li><strong>Fixed Disconnected Template:</strong> Now correctly uses local_identity and NoWitness for air-gapped scenarios.</li>
                        <li><strong>Improved Descriptions:</strong> Updated template descriptions to be more informative about use cases.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.4.1</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 17, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📋 Updates & Fixes</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Disclaimer Notice:</strong> Added disclaimer informing users this tool is provided as-is without Microsoft support.</li>
                        <li><strong>Updated Description:</strong> Streamlined the main description text.</li>
                        <li><strong>Report Page Title:</strong> Fixed title to use "Odin for Azure Local" branding.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.4.0</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 16, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🚀 ARM Parameters - Deployment Automation</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Deployment Script Generation:</strong> Generate PowerShell and Azure CLI deployment scripts with one click.</li>
                        <li><strong>Parameter Input Fields:</strong> Editable fields for Subscription ID, Resource Group, and Deployment Name.</li>
                        <li><strong>Auto-Update Parameters:</strong> Parameters JSON updates in real-time as you fill in the fields.</li>
                        <li><strong>Bicep/Terraform Guidance:</strong> Modal showing IaC alternatives with conversion instructions.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.05); border-left: 3px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.3.0</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 16, 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🎨 User Experience Enhancements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Font Size Controls:</strong> Adjust text size with A+ and A- buttons (4 size options: small, medium, large, x-large).</li>
                        <li><strong>Dark/Light Theme Toggle:</strong> Switch between dark and light themes instantly.</li>
                        <li><strong>Step Progress Indicators:</strong> Green checkmarks (✓) show completed configuration steps.</li>
                        <li><strong>Configuration Templates:</strong> 5 pre-built templates for common deployment scenarios.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">📚 Documentation & Branding</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Tool Rebranding:</strong> Now called "Odin for Azure Local" (Optimal Deployment and Infrastructure Navigator).</li>
                        <li><strong>Firewall Requirements Link:</strong> Direct access to firewall and endpoint documentation in Outbound Connectivity step.</li>
                        <li><strong>Microsoft 365 Local Guidance:</strong> Selecting Microsoft 365 Local deployment type shows documentation link.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--success); margin: 0 0 12px 0;">🔧 Fixes & Improvements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Rack Aware Restriction:</strong> Local Identity option is now properly disabled for Rack Aware deployments.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-blue); margin: 0 0 12px 0;">📋 Configuration Templates Included</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li>2-Node Standard Cluster (small production with cloud witness)</li>
                        <li>4-Node High Performance (medium cluster with dedicated storage)</li>
                        <li>8-Node Rack Aware (large rack-aware production cluster)</li>
                        <li>Disconnected - Management Cluster 3-Node (air-gapped with Autonomous Cloud endpoint)</li>
                        <li>Edge 2-Node Switchless (cost-optimized edge deployment)</li>
                    </ul>
                </div>
                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Documentation Links:</strong> Direct links to Microsoft Learn for security features and best practices.</li>
                        <li><strong>Enhanced Validation:</strong> All new configuration options included in readiness checks.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding: 16px; background: rgba(139, 92, 246, 0.1); border-left: 4px solid var(--accent-purple); border-radius: 4px;">
                    <h4 style="margin: 0 0 8px 0; color: var(--accent-purple);">Version 0.1.0</h4>
                    <div style="font-size: 13px; color: var(--text-secondary);">December 2025</div>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🎉 Major Enhancements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Auto-Save & Resume:</strong> Your progress is automatically saved. Return anytime and pick up where you left off.</li>
                        <li><strong>Export/Import Configuration:</strong> Save your configuration as JSON and share it with your team or restore it later.</li>
                        <li><strong>CIDR Calculator:</strong> Built-in subnet calculator to help with IP address planning.</li>
                    </ul>
                </div>

                <div style="margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--glass-border);">
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">✨ User Experience</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Real-time Validation:</strong> Instant feedback on input fields with helpful error messages.</li>
                        <li><strong>Contextual Help:</strong> Click help icons throughout for detailed explanations.</li>
                        <li><strong>Toast Notifications:</strong> Clear feedback for actions like copy, export, and import.</li>
                        <li><strong>Improved Accessibility:</strong> Enhanced keyboard navigation and screen reader support.</li>
                    </ul>
                </div>

                <div>
                    <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">🔧 Technical Improvements</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        <li><strong>Enhanced Input Sanitization:</strong> Improved security for all user inputs.</li>
                        <li><strong>Version Tracking:</strong> All exports and saves include version information.</li>
                        <li><strong>Change Detection:</strong> See what changed when importing configurations.</li>
                        <li><strong>Better Error Handling:</strong> More informative error messages throughout.</li>
                    </ul>
                </div>
            </div>

            <div style="margin-top: 24px; padding: 16px; background: rgba(59, 130, 246, 0.1); border: 1px solid rgba(59, 130, 246, 0.3); border-radius: 8px; text-align: center;">
                <div style="font-size: 14px; color: var(--accent-blue); margin-bottom: 8px;">Need Help?</div>
                <a href="https://github.com/Azure/AzureLocal-Supportability" target="_blank" style="color: var(--accent-blue); text-decoration: none; font-weight: 600;">View Documentation →</a>
            </div>
        </div>
    `;

    overlay.addEventListener('click', onOverlayClick);

    document.body.appendChild(overlay);
    // Allow closing the modal with the Escape key for accessibility.
    document.addEventListener('keydown', onKeyDown);
    overlay.querySelector('button').focus();
}
