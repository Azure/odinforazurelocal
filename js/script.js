/* global getDnsValidationError */
// Odin for Azure Local - version for tracking changes
const WIZARD_VERSION = globalThis.ODIN_VERSION;
const WIZARD_STATE_KEY = 'azureLocalWizardState';
const WIZARD_TIMESTAMP_KEY = 'azureLocalWizardTimestamp';
const MAX_DESIGNER_IMPORT_FILE_BYTES = 5 * 1024 * 1024;

// ============================================================================
// TAB NAVIGATION MODULE
// ============================================================================
// Handles switching between different ODIN tabs (Designer, Knowledge, Sizer)
// ============================================================================

/**
 * Switch between ODIN tabs
 * @param {string} tabId - The tab identifier ('designer', 'knowledge', 'sizer')
 */
function switchOdinTab(tabId) {
    // Update tab buttons
    const tabButtons = document.querySelectorAll('.odin-tab-btn');
    tabButtons.forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.tab === tabId) {
            btn.classList.add('active');
        }
    });

    // Update tab content
    const tabContents = document.querySelectorAll('.odin-tab-content');
    tabContents.forEach(content => {
        content.classList.remove('active');
    });

    const targetContent = document.getElementById(`tab-${tabId}`);
    if (targetContent) {
        targetContent.classList.add('active');
    }

    // Save current tab to session storage for persistence during page session
    sessionStorage.setItem('odinActiveTab', tabId);

    // Reflect the current tab in the address bar so the page is shareable.
    // Designer (the default) stays on a clean root URL; Knowledge carries
    // ?tab=knowledge&topic=<slug>.
    updateOdinTabUrl(tabId);
}

/**
 * Returns the slug (data-topic) of the currently active Knowledge sub-page,
 * or '' if none is marked active.
 */
function getActiveKnowledgeTopic() {
    const item = document.querySelector('#tab-knowledge .knowledge-nav-item.active');
    return item ? (item.getAttribute('data-topic') || '') : '';
}

/**
 * Rewrites the URL (via history.replaceState) to reflect the active ODIN tab so
 * the link can be copied and shared. Designer => clean root URL; Knowledge =>
 * ?tab=knowledge&topic=<slug>. Other query params (e.g. ?from=sizer) are preserved.
 * @param {string} tabId - 'designer' | 'knowledge'
 */
function updateOdinTabUrl(tabId) {
    if (!(window.history && window.history.replaceState)) return;
    const params = new URLSearchParams(window.location.search);
    params.delete('tab');
    params.delete('topic');
    if (tabId === 'knowledge') {
        params.set('tab', 'knowledge');
        const topic = getActiveKnowledgeTopic();
        if (topic) params.set('topic', topic);
    }
    const qs = params.toString();
    const cleanUrl = window.location.pathname + (qs ? '?' + qs : '') + window.location.hash;
    window.history.replaceState(null, '', cleanUrl);
}

/**
 * Activates a Knowledge sub-page by its data-topic slug (used when restoring a
 * shared ?topic= deep link). Returns true if a matching sub-page was found.
 * @param {string} slug - data-topic value, e.g. 'outbound-connectivity'
 */
function selectKnowledgeTopic(slug) {
    // Allow-list the known topic slugs so a crafted ?topic= value from the URL
    // can neither inject into the CSS selector below nor steer the iframe to an
    // arbitrary src — we only ever activate one of the three built-in nav items
    // (which carry safe, hard-coded data-src values).
    const VALID_TOPICS = ['reference-architectures', 'outbound-connectivity', 'azloflows'];
    if (!slug || VALID_TOPICS.indexOf(slug) === -1) return false;
    const item = document.querySelector('#tab-knowledge .knowledge-nav-item[data-topic="' + slug + '"]');
    if (!item) return false;
    // Trigger the nav item's own click handler, which calls switchKnowledgePage
    // with its hard-coded literal src — avoids flowing DOM-read text into iframe.src.
    item.click();
    return true;
}

/**
 * Switch between Knowledge sub-pages (guide, public flow, private flow)
 * @param {HTMLElement} linkEl - The clicked nav link element
 * @param {string} src - iframe src URL
 */
function switchKnowledgePage(linkEl, src) {
    // Update active state in sidebar
    const links = document.querySelectorAll('.knowledge-nav-item');
    links.forEach(function(l) { l.classList.remove('active'); });
    if (linkEl) linkEl.classList.add('active');
    // Update iframe
    const iframe = document.getElementById('knowledge-iframe');
    if (iframe) iframe.src = src;
    // Keep the address bar in sync so the sub-page is shareable.
    updateOdinTabUrl('knowledge');
}

/**
 * Context-aware Help overlay for the Knowledge tab.
 * Branches on which sidebar item is active:
 *   - Architecture Guide (same-origin docs/outbound-connectivity/)
 *   - AzLoFlows (cross-origin interactive diagram builder)
 * Called by showNavHelp() in js/nav.js when the Knowledge tab is active.
 */
let designerOnboardingPreviousFocus = null;

function mountDesignerOnboarding(overlay, dismiss) {
    const card = overlay.querySelector('.onboarding-card');
    const title = overlay.querySelector('.onboarding-title');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    title.id = 'designer-onboarding-title';
    title.tabIndex = -1;
    card.setAttribute('aria-labelledby', title.id);
    overlay.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            dismiss();
        } else if (event.key === 'Tab') {
            const focusable = Array.from(overlay.querySelectorAll('a[href], button:not([disabled])'));
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && (document.activeElement === first || document.activeElement === title)) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
    });
    document.body.appendChild(overlay);
    title.focus({ preventScroll: true });
}

function dismissDesignerOnboarding() {
    document.getElementById('designer-onboarding-overlay')?.remove();
    if (designerOnboardingPreviousFocus && designerOnboardingPreviousFocus.isConnected) {
        designerOnboardingPreviousFocus.focus();
    }
    designerOnboardingPreviousFocus = null;
}

function showKnowledgeOnboarding() {
    if (!document.getElementById('designer-onboarding-overlay')) {
        designerOnboardingPreviousFocus = document.activeElement;
    }
    const activeItem = document.querySelector('#tab-knowledge .knowledge-nav-item.active');
    const src = activeItem ? (activeItem.getAttribute('data-src') || '') : '';
    const isAzLoFlows = src.indexOf('AzLoFlows') !== -1;
    const isReferenceArchitectures = src.indexOf('reference-architectures') !== -1;

    const referenceArchSteps = [
        {
            icon: '🧭',
            title: 'Microsoft Sovereign Private Clouds (Preview)',
            description: 'A guided picker that maps a business purpose to a starter Microsoft Sovereign Private Cloud reference architecture and lets you download an editable PowerPoint to share with stakeholders.',
            features: [
                { icon: '🎯', title: 'Six business purposes', text: 'AI Workloads, Productivity & Collaboration (M365 Local), DevSecOps, General-purpose VMs/AKS, Sovereign HCI, and Sovereign Disaggregated SAN.' },
                { icon: '🔌', title: 'Connectivity & scale', text: 'Pick connected vs disconnected and single-rack vs multi-rack vs disaggregated. The recommended option for your purpose is highlighted.' },
                { icon: '🧩', title: 'Independent of the Designer', text: 'This page does not read or modify your current Designer state. Use it for first-conversation framing or quick stakeholder hand-offs.' }
            ]
        },
        {
            icon: '🖼️',
            title: 'Live preview & PowerPoint',
            description: 'Once you pick a purpose the preview updates live, then you can download a 2-slide editable PowerPoint that uses the same shapes and icons as the Microsoft reference content.',
            features: [
                { icon: '👀', title: 'In-page diagram', text: 'A live SVG preview shows the Azure cloud band, the Distributed location band, and one or more cluster cards with workload tiles.' },
                { icon: '⬇', title: 'Download PowerPoint', text: 'Generates a 2-slide deck (cover + diagram) that you can edit further in PowerPoint. Output is fully client-side — no upload.' }
            ]
        }
    ];

    const steps = isReferenceArchitectures ? referenceArchSteps : isAzLoFlows ? [
        {
            icon: '🔀',
            title: 'Interactive Traffic Flow Diagrams',
            description: 'AzLoFlows is an external interactive diagram tool (by Cristian Edwards) embedded here to visualise how traffic flows from Azure Local resources through your network to Azure services for both Public Path and Private Path architectures.',
            features: [
                { icon: '🧭', title: 'Built into the AzLoFlows iframe', text: 'All controls — scenario picker, architecture selector, source and traffic-type toggles — live inside the embedded page. This ODIN Help button covers orientation only; use the AzLoFlows in-page controls for the actual walkthrough.' },
                { icon: '🌐', title: 'Loaded scenario', text: 'ODIN loads the <strong>Azure Local — Public Path</strong> scenario with proxy + Arc Gateway and all traffic sources and types pre-selected. You can switch to Private Path or other scenarios from the AzLoFlows sidebar at any time.' }
            ]
        },
        {
            icon: '🎛️',
            title: 'Using the AzLoFlows Controls',
            description: 'Interact with the embedded diagram to isolate specific traffic flows.',
            features: [
                { icon: '1', title: 'Architecture bar (top)', text: 'Switch between proxy, Arc Gateway, and combined configurations — the diagram redraws to show the chosen topology.' },
                { icon: '2', title: 'Resources bar (bottom)', text: 'Click a source such as Azure Local Nodes, ARB, AKS, or VMs to focus the diagram on traffic originating from that resource.' },
                { icon: '3', title: 'Traffic Types', text: 'When a resource is selected, traffic-type pills appear — toggle HTTPS Allowed, Azure Public Endpoint, Private Endpoint, or Bypass to highlight only those paths. Use <strong>Show All</strong> to see every flow at once.' }
            ]
        },
        {
            icon: '📘',
            title: 'Need the Written Reference?',
            description: 'The Architecture Guide (first item in the left sidebar) is the authoritative written reference — firewall endpoint tables, Arc Gateway requirements, and Public vs Private Path design decisions all live there.',
            features: [
                { icon: '📚', title: 'Switch topics any time', text: 'Use the <strong>Topic</strong> sidebar on the left to jump between the Architecture Guide and AzLoFlows without leaving the Knowledge tab.' }
            ]
        }
    ] : [
        {
            icon: '📘',
            title: 'Outbound Connectivity Architecture Guide',
            description: 'The written reference for how Azure Local communicates with Azure — covering required endpoints, proxy and firewall considerations, Azure Arc Gateway, and both Public Path and Private Path (ExpressRoute) designs.',
            features: [
                { icon: '🌐', title: 'Public Path', text: 'Four configurations (direct internet, proxy, Arc Gateway, proxy + Arc Gateway) with the firewall endpoints and proxy rules each one requires.' },
                { icon: '🔐', title: 'Private Path (ExpressRoute)', text: 'Zero-public-internet design using Azure Firewall Explicit Proxy and Arc Gateway over ExpressRoute or Site-to-Site VPN — recommended for regulated industries.' }
            ]
        },
        {
            icon: '🧭',
            title: 'Navigating the Guide',
            description: 'The Architecture Guide is a single scrollable page with architecture diagrams, decision tables, and endpoint lists.',
            features: [
                { icon: '1', title: 'Scroll through architectures', text: 'Each architecture section shows the topology diagram, when to choose it, and the firewall/proxy rules it needs.' },
                { icon: '2', title: 'Endpoint tables', text: 'Required URL and IP endpoints are listed per service (Azure Arc, Azure Monitor, AKS on Azure Local, update channels, etc.) — use your browser\'s Find (Ctrl/Cmd + F) to jump to a specific service.' }
            ]
        },
        {
            icon: '🔀',
            title: 'Explore the Interactive Diagrams',
            description: 'For a visual, clickable walkthrough of the same traffic flows, switch to <strong>AzLoFlows</strong> in the <strong>Topic</strong> sidebar on the left.',
            features: [
                { icon: '🗺️', title: 'AzLoFlows', text: 'External interactive diagram builder (by Cristian Edwards) — pick a scenario, toggle traffic sources and types, and see the matching flows animated on the diagram.' }
            ]
        }
    ];

    let stepIndex = 0;
    const render = function() {
        const step = steps[stepIndex];
        document.getElementById('designer-onboarding-overlay')?.remove();

        const overlay = document.createElement('div');
        overlay.id = 'designer-onboarding-overlay';
        overlay.className = 'onboarding-overlay';
        overlay.innerHTML = '<div class="onboarding-card">' +
            '<div class="onboarding-icon">' + step.icon + '</div>' +
            '<h2 class="onboarding-title">' + escapeHtml(step.title) + '</h2>' +
            '<p class="onboarding-description">' + step.description + '</p>' +
            '<div class="onboarding-features">' +
                step.features.map(function(f) {
                    return '<div class="onboarding-feature">' +
                        '<span class="onboarding-feature-icon">' + f.icon + '</span>' +
                        '<div class="onboarding-feature-text">' +
                            '<strong>' + escapeHtml(f.title) + '</strong>' + f.text +
                        '</div></div>';
                }).join('') +
            '</div>' +
            '<div class="onboarding-progress">' +
                steps.map(function(_, i) { return '<div class="onboarding-dot' + (i === stepIndex ? ' active' : '') + '"></div>'; }).join('') +
            '</div>' +
            '<div class="onboarding-buttons">' +
                '<button class="onboarding-btn onboarding-btn-secondary" data-action="skip">Skip</button>' +
                '<button class="onboarding-btn onboarding-btn-primary" data-action="next">' +
                    (stepIndex === steps.length - 1 ? 'Close' : 'Next') +
                '</button>' +
            '</div></div>';

        const dismiss = function() {
            dismissDesignerOnboarding();
        };
        overlay.querySelector('[data-action="skip"]').addEventListener('click', dismiss);
        overlay.querySelector('[data-action="next"]').addEventListener('click', function() {
            if (stepIndex === steps.length - 1) {
                dismiss();
            } else {
                stepIndex++;
                render();
            }
        });

        mountDesignerOnboarding(overlay, dismiss);
    };

    render();
}

// Restore active tab on page load (if navigating back, or via ?tab= URL param)
document.addEventListener('DOMContentLoaded', function() {
    // URL parameter takes priority (e.g. ?tab=knowledge from Sizer link)
    const urlParams = new URLSearchParams(window.location.search);
    const urlTab = urlParams.get('tab');
    const urlTopic = urlParams.get('topic');
    if (urlTab === 'knowledge') {
        switchOdinTab('knowledge');
        // Restore the shared sub-page if a valid ?topic= slug was supplied;
        // switchKnowledgePage/switchOdinTab keep the URL canonical & shareable.
        selectKnowledgeTopic(urlTopic);
    } else if (urlTab === 'designer') {
        // switchOdinTab cleans the ?tab=/?topic= params, preserving others (e.g. ?from=sizer).
        switchOdinTab('designer');
    } else {
        const savedTab = sessionStorage.getItem('odinActiveTab');
        if (savedTab && (savedTab === 'designer' || savedTab === 'knowledge')) {
            switchOdinTab(savedTab);
        }
    }

    const syncOptionCardState = card => {
        const disabled = card.classList.contains('disabled');
        card.setAttribute('aria-pressed', card.classList.contains('selected') ? 'true' : 'false');
        card.setAttribute('aria-disabled', disabled ? 'true' : 'false');
        card.setAttribute('tabindex', disabled ? '-1' : '0');
    };

    const initializeOptionCard = card => {
        const isNativeButton = card.tagName === 'BUTTON';
        if (!isNativeButton) card.setAttribute('role', 'button');
        syncOptionCardState(card);
        card.addEventListener('click', (e) => {
            if (!card.classList.contains('disabled')) return;
            e.preventDefault();
            e.stopImmediatePropagation();
        }, true);
        if (isNativeButton) return;
        card.addEventListener('keydown', (e) => {
            if (e.target !== card) return;
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (card.classList.contains('disabled')) return;
                card.click();
            }
        });
    };

    // Make existing and dynamically-rendered option cards keyboard accessible.
    document.querySelectorAll('.option-card').forEach(initializeOptionCard);

    const optionCardObserver = new MutationObserver(mutations => {
        mutations.forEach(mutation => {
            if (mutation.type === 'attributes' && mutation.target.matches('.option-card')) {
                syncOptionCardState(mutation.target);
            }
            mutation.addedNodes.forEach(node => {
                if (node.nodeType !== Node.ELEMENT_NODE) return;
                if (node.matches('.option-card')) initializeOptionCard(node);
                node.querySelectorAll('.option-card').forEach(initializeOptionCard);
            });
        });
    });
    optionCardObserver.observe(document.body, {
        attributes: true,
        attributeFilter: ['class'],
        childList: true,
        subtree: true
    });
});

// ============================================================================
// NOTE: Firebase Analytics Module has been moved to js/analytics.js
// ============================================================================

// Returns a fresh defaults object for the entire Designer wizard. Used both
// to seed `state` on page load and to fully reset state in `resetAll()` —
// keep this as the SINGLE source of truth for default values so adding a
// new state field doesn't silently bypass Start Over (the previous bug:
// sizerHardware / sizerWorkloads / architecture / all disagg* fields were
// missing from resetAll's hand-maintained property list and survived a
// "Start Over" click).
function getInitialWizardState() {
    return {
        scenario: null,
        architecture: null, // 'hyperconverged' | 'disaggregated' — selected in Step 1b
        region: null,
        localInstanceRegion: null,
        scale: null,
        nodes: null,
        witnessType: null,
        diskWitnessLunId: null,
        daRackAware: false,
        daIscsiAuth: null,
        daIscsiNodes: [],
        theme: 'dark',
        fontSize: 'medium',
        ports: null,
        portConfig: null,
        portConfigConfirmed: false,
        storage: null,
        torSwitchCount: null, // 'single' or 'dual' - only for Storage Switched + Hyperconverged
        switchlessLinkMode: null,
        storagePoolConfiguration: null,
        // SAN LUN IDs — only populated when storagePoolConfiguration === 'InfraOnly'
        // (auto-locked to 'InfraOnly' when architecture === 'disaggregated'). Emitted
        // to the create-cluster-san ARM template as parameters.infraVolLunId /
        // parameters.infraPerfLunId.
        infraVolLunId: null,
        infraPerfLunId: null,
        rackAwareZones: null,
        rackAwareZonesConfirmed: false,
        rackAwareZoneSwapSelection: null,
        rackAwareTorsPerRoom: null,
        rackAwareTorArchitecture: null,
        intent: null,
        customIntentConfirmed: false,
        fqdnConfirmed: false,
        outbound: null,
        arc: null,
        proxy: null,
        // Proxy server IPv4 address, entered on Step 15 when proxy is enabled
        // (the Azure Firewall private IP for Private Path).
        proxyServerIp: null,
        ip: null,
        infra: null,
        infraCidr: null,
        infraCidrAuto: true,
        infraGateway: null,
        infraGatewayManual: false,
        infraPoolManual: false,
        infraPoolEndAuto: false,
        // Step 15 deployment choice when infrastructure IPs fall inside 10.96.0.0/12
        // outside ARB's 10.96.0.0/24: null (not chosen), 'new_2610_no_aks' (allowed)
        // or 'pre_2610_or_aks' (blocked).
        arbReservedRangeMode: null,
        nodeSettings: [],
        infraVlan: null,
        infraVlanId: null,
        storageAutoIp: null,
        customStorageSubnets: [], // User-defined storage subnets when Storage Auto IP is disabled
        customStorageSubnetsConfirmed: false, // Confirmation state for custom storage subnets
        activeDirectory: null,
        adDomain: null,
        adOuPath: null,
        adfsServerName: null,
        dnsServers: [],
        localDnsZone: null,
        dnsServiceExisting: null,
        sdnEnabled: null,
        sdnFeatures: [],
        sdnManagement: null,
        intentOverrides: {},
        customIntents: {},
        adapterMapping: {},
        adapterMappingConfirmed: false,
        adapterMappingSelection: null,
        overridesConfirmed: false,
        securityConfiguration: null, // 'recommended' or 'customized'
        securitySettings: {
            driftControlEnforced: true,
            bitlockerBootVolume: true,
            bitlockerDataVolumes: true,
            wdacEnforced: true,
            credentialGuardEnforced: true,
            smbSigningEnforced: true,
            smbClusterEncryption: true
        },
        rdmaGuardMessage: null,
        privateEndpoints: null, // 'pe_enabled' or 'pe_disabled'
        privateEndpointsList: [], // Array of selected PE services: 'keyvault', 'storage', 'acr', 'asr', 'backup', 'sql', 'defender'
        sizerHardware: null, // Hidden: hardware config imported from Sizer (CPU, memory, disks, workload summary)
        sizerWorkloads: null, // Hidden: individual workload details imported from Sizer (VM, AKS, AVD)
        // Disconnected (ALDO) deployment role + paired Autonomous-Cloud FQDN.
        // clusterRole: 'management' | 'workload' | null — selected on the Disconnected
        // Operations step when scenario === 'disconnected'.
        // autonomousCloudFqdn: string | null — the air-gapped cloud FQDN entered on
        // the same step (and pre-populated from a Sizer ALDO handoff).
        clusterRole: null,
        autonomousCloudFqdn: null,
        // Disaggregated architecture state
        disaggStorageType: null, // 'fc_san' | 'iscsi_4nic' | 'iscsi_6nic'
        disaggBackupEnabled: false,
        disaggPortCount: null,
        disaggRackCount: null,
        disaggNodesPerRack: null,
        disaggSpineCount: null,
        disaggVlans: { mgmt: 7, cluster1: 711, cluster2: 712, iscsiA: 300, iscsiB: 400, backup: 800 },
        disaggVnis: { mgmt: 10007, cluster1: 10711, cluster2: 10712, iscsiA: 10300, iscsiB: 10400, backup: 10800 },
        disaggMgmtVlanMode: 'access',
        // Per MS Disaggregated-storage docs, cluster VLANs (1711/1712) are configured
        // in access mode on leaf ports by default — the leaf tags/strips and the host
        // NIC sees untagged frames. When toggled to trunk on DA4, the host NIC must
        // tag and the ARM `sanNetworkList.clusterNetworkConfig.adapterIPConfig[*].vlanId`
        // is emitted as the VLAN value (rather than 0). Cluster A and B modes are
        // always paired (UI enforces: toggling one toggles the other).
        disaggClusterVlanMode: { cluster1: 'access', cluster2: 'access' },
        // Display names for the two disaggregated cluster networks. Editable on DA4.
        // Flow to the Adapter-Mapping zone titles (DA8) and to ARM
        // `sanNetworkList.clusterNetworkConfig.adapterIPConfig[*].name` (sanitized:
        // spaces → hyphens, alphanumeric + hyphen only).
        disaggClusterNetworkNames: { cluster1: 'Cluster Network 1', cluster2: 'Cluster Network 2' },
        disaggVrfName: 'AZLOCALINFRA',
        disaggVrfMode: 'single',
        disaggSubnets: { cluster1: '10.71.1.0/24', cluster2: '10.71.2.0/24', iscsiA: '10.30.30.0/24', iscsiB: '10.40.40.0/24' },
        disaggIscsiTargets: [],
        disaggQosCustomized: false,
        // DA9: Node configuration

        // DA8: NIC / Adapter configuration
        disaggPortSpeeds: {  // Speed per NIC slot
            ocp: '25GbE', pcie1: '25GbE', pcie2: '25GbE', backup: '25GbE', bmc: '1GbE'
        },
        disaggIntentMapping: { // Port-to-intent mapping (SET team)
            mgmt_compute: ['ocp_p1', 'ocp_p2']  // Default: OCP ports form Mgmt+Compute SET
        },
        disaggClusterPortMapping: { // Standalone port-to-VLAN mapping
            pcie1_p1: '711', pcie1_p2: '712',   // Cluster NICs
            pcie2_p1: '500', pcie2_p2: '600'    // iSCSI NICs (6-NIC only)
        },
        disaggNicNames: {
            ocp1: 'OCP-NIC1', ocp2: 'OCP-NIC2',           // Compute+Mgmt SET team
            cluster1: 'PCIe1-NIC3', cluster2: 'PCIe1-NIC4', // Cluster standalone
            iscsi1: 'PCIe2-NIC5', iscsi2: 'PCIe2-NIC6',     // iSCSI standalone (6-NIC only)
            backup1: 'Backup-NIC7', backup2: 'Backup-NIC8',  // Backup standalone (optional)
            bmc: 'BMC'
        },
        disaggNicNamesConfirmed: false,
        disaggNicConfigConfirmed: false,
        // Per-port config (mirrors HCI portConfig)
        disaggPortConfig: {},
        disaggPortConfigConfirmed: false,
        // Adapter mapping (mirrors HCI adapterMapping)
        disaggAdapterMapping: {},
        disaggAdapterMappingConfirmed: false,
        // Intent overrides (RDMA, Jumbo, SR-IOV for Mgmt+Compute and Backup intents)
        disaggIntentOverrides: {},
        // Overrides confirmed
        disaggOverridesConfirmed: false,
        // Standalone NIC subnets (not managed by intents)
        disaggClusterSubnet1: null, // Cluster NIC1 subnet (VLAN 711)
        disaggClusterSubnet2: null, // Cluster NIC2 subnet (VLAN 712)
        disaggIscsiSubnet1: null,   // iSCSI NIC1 subnet (VLAN 500)
        disaggIscsiSubnet2: null,   // iSCSI NIC2 subnet (VLAN 600)
        disaggBackupSubnet: null    // Backup subnet (VLAN 800)
    };
}

const state = getInitialWizardState();

function isPrivatePathAvailableForRegion(region) {
    return region !== 'azure_government' && region !== 'azure_china';
}

function clearUnsupportedPrivatePath(target) {
    if (!target || target.outbound !== 'private' || isPrivatePathAvailableForRegion(target.region)) return false;
    target.outbound = null;
    target.arc = null;
    target.proxy = null;
    target.privateEndpoints = null;
    target.privateEndpointsList = [];
    return true;
}

// Auto-save state to localStorage
function saveStateToLocalStorage() {
    try {
        const stateWithMeta = {
            version: WIZARD_VERSION,
            timestamp: new Date().toISOString(),
            data: state
        };
        localStorage.setItem(WIZARD_STATE_KEY, JSON.stringify(stateWithMeta));
        localStorage.setItem(WIZARD_TIMESTAMP_KEY, stateWithMeta.timestamp);
    } catch (e) {
        console.warn('Failed to save state to localStorage:', e);
    }
}

// Load state from localStorage
function loadStateFromLocalStorage() {
    try {
        const saved = localStorage.getItem(WIZARD_STATE_KEY);
        if (!saved) return null;

        const parsed = JSON.parse(saved);
        if (parsed.version && parsed.data) {
            // iSCSI 4-NIC was retired in v0.22.70 (build 2607 ships 6-NIC iSCSI
            // only). Remap any resumed session to the supported 6-NIC layout.
            if (parsed.data.disaggStorageType === 'iscsi_4nic') parsed.data.disaggStorageType = 'iscsi_6nic';
            clearUnsupportedPrivatePath(parsed.data);
            return parsed;
        }
        return null;
    } catch (e) {
        console.warn('Failed to load state from localStorage:', e);
        return null;
    }
}

// Clear saved state
function clearSavedState() {
    try {
        localStorage.removeItem(WIZARD_STATE_KEY);
        localStorage.removeItem(WIZARD_TIMESTAMP_KEY);
    } catch (e) {
        console.warn('Failed to clear saved state:', e);
    }
}

// ============================================================================
// NOTE: The following functions have been moved to modular files:
// - escapeHtml, sanitizeInput, formatNumber, capitalize → js/utils.js
// - isValidNetbiosName, isValidIpv4Cidr, isValidCidrFormat → js/utils.js
// - extractIpFromCidr, extractPrefixFromCidr → js/utils.js
// - ipv4ToInt, intToIpv4, prefixToMask, ipToLong, longToIp → js/utils.js
// - incrementCidrThirdOctet → js/utils.js
// - showToast, reportUiError, showNotification → js/notifications.js
// - copyToClipboard, fallbackCopyToClipboard → js/notifications.js
// - FIREBASE_CONFIG, analytics, initializeAnalytics → js/analytics.js
// - trackPageView, trackFormCompletion, fetchAndDisplayStats → js/analytics.js
// - increaseFontSize, decreaseFontSize, applyFontSize → js/theme.js
// - toggleTheme, applyTheme → js/theme.js
// ============================================================================

function computeWizardProgress() {
    // Progress is based on concrete, user-facing completion checkpoints.
    // Some checkpoints are conditional (e.g., default gateway only for static IP).
    const checks = [];
    const add = (label, done) => checks.push({ label, done: Boolean(done) });

    add('Deployment Type', ['connected', 'disconnected', 'rackscale', 'm365local'].includes(state.scenario));
    add('Azure Cloud', Boolean(state.region));
    add('Azure Local Instance Region', Boolean(state.localInstanceRegion));

    if (state.architecture !== 'disaggregated') {
        add('Cluster Scale', Boolean(state.scale));
        add('Nodes', Boolean(state.nodes));
    }

    if (state.scale === 'rack_aware' && state.nodes) {
        const z = state.rackAwareZones;
        add('Local availability zones', Boolean(z && z.zone1Name && z.zone2Name && z.assignments && state.rackAwareZonesConfirmed));
        add('TOR switch architecture', Boolean(state.rackAwareTorsPerRoom && state.rackAwareTorArchitecture));
    }

    if (state.architecture === 'disaggregated') {
        add('Storage Type', Boolean(state.disaggStorageType));
        add('Port Count', Boolean(state.disaggPortCount));
        if (state.disaggRackCount) {
            add('Multi-Rack', Boolean(state.disaggRackCount && state.disaggNodesPerRack) && !isUnsupportedDisconnectedDisaggTotal());
        }
        add('Cloud Witness Type', Boolean(state.witnessType) && !(state.scenario === 'disconnected' && state.witnessType === 'Cloud'));
        if (state.witnessType === 'Disk') add('Disk witness LUN ID', !diskWitnessError());
        if (state.daIscsiAuth) add('iSCSI source addresses', !iscsiPlanError());
        // Storage Pool Configuration is auto-locked to InfraOnly for Disaggregated,
        // but the two SAN LUN IDs (infraVolLunId / infraPerfLunId) must be
        // entered by the user before ARM parameters can be generated.
        add('Storage Pool Configuration', Boolean(state.storagePoolConfiguration));
        add('Infrastructure Volume SAN LUN ID',
            Boolean(state.infraVolLunId && String(state.infraVolLunId).trim()));
        add('Cluster Performance History Volume SAN LUN ID',
            Boolean(state.infraPerfLunId && String(state.infraPerfLunId).trim()));
    } else {
        add('Ports', Boolean(state.ports));
        add('Storage Connectivity', Boolean(state.storage));
        add('Storage Pool Configuration', Boolean(state.storagePoolConfiguration));
        add('Traffic Intent', Boolean(state.intent));
        if (state.storageAutoIp === 'disabled') {
            add('Storage Subnets', state.customStorageSubnetsConfirmed && getCustomStorageSubnetValidation().ready);
        }
    }
    add('Outbound Connectivity', Boolean(state.outbound));
    add('Arc Gateway', Boolean(state.arc));
    add('Proxy', Boolean(state.proxy));
    add('Private Endpoints', Boolean(state.privateEndpoints));
    add('IP Assignment', Boolean(state.ip));

    // Node settings appear after nodes + IP selection.
    if (state.nodes && state.nodes !== '16+' && state.ip) {
        const readiness = getNodeSettingsReadiness();
        add('Node Names/IPs', readiness.ready);
    }

    add('Infrastructure VLAN', Boolean(state.infraVlan));

    // Infrastructure network inputs
    add('Infrastructure CIDR', Boolean(state.infraCidr));
    add('Infrastructure IP Pool', Boolean(state.infra && state.infra.start && state.infra.end && isInfraReservedRangeEligible()));

    if (state.ip === 'static') {
        add('Default Gateway', Boolean(state.infraGateway));
    }
    if (isProxyServerIpRequired(state)) {
        add('Proxy Server IP', !getProxyServerIpError(state));
    }

    // Identity + DNS
    add('Identity Selection', Boolean(state.activeDirectory));
    if (state.activeDirectory === 'azure_ad') {
        add('AD Domain', Boolean(state.adDomain));
    }
    add('DNS Servers', Array.isArray(state.dnsServers) && state.dnsServers.filter(s => s && String(s).trim()).length > 0
        && !getDnsValidationError());
    if (state.activeDirectory === 'local_identity') {
        add('Local DNS Zone', Boolean(state.localDnsZone));
    }

    // Security Configuration
    add('Security Configuration', Boolean(state.securityConfiguration));

    // SDN: features are the only user choice; management is auto-set to Arc
    if (state.sdnFeatures && state.sdnFeatures.length > 0) {
        add('SDN Features', true);
    }

    const total = checks.length;
    const completed = checks.filter(c => c.done).length;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
    return { total, completed, percent, checks };
}

function updateProgressUi() {
    const root = document.getElementById('wizard-progress');
    const text = document.getElementById('wizard-progress-text');
    const fill = document.getElementById('wizard-progress-fill');
    if (!root || !text || !fill) return;

    const p = computeWizardProgress();
    text.textContent = `${p.percent}% • ${p.completed}/${p.total}`;
    fill.style.width = `${p.percent}%`;
    root.setAttribute('aria-valuenow', String(p.percent));

    const bar = root.querySelector('[role="progressbar"]');
    if (bar) bar.setAttribute('aria-valuenow', String(p.percent));

    // Update missing sections display
    updateMissingSectionsDisplay();
}

// NOTE: getPortDisplayName() moved to js/formatting.js

// Mapping of missing item labels to step IDs for navigation
const missingSectionToStep = {
    'Deployment Type': 'step-1',
    'Scenario must not be Multi-Rack (report is not available for Multi-Rack flow)': 'step-1',
    'Azure Cloud': 'step-cloud',
    'Azure Local Instance Region': 'step-local-region',
    'Scale': 'step-2',
    'Cluster Scale': 'step-2',
    'Nodes': 'step-3',
    'Cloud Witness Type': 'step-3-5',
    'Local availability zones': 'step-3-5',
    'ToR switches per room': 'step-3-5',
    'ToR switch architecture': 'step-3-5',
    'TOR switch architecture': 'step-3-5',
    'Storage Connectivity': 'step-4',
    'Storage Type': 'step-da1',
    'Port Count': 'step-da8',
    'Multi-Rack': 'step-da3',
    'Disconnected operations does not support two-machine deployments (DA3)': 'step-da3',
    'Ports': 'step-5',
    'Storage Pool Configuration': 'step-5-5',
    'Infrastructure Volume SAN LUN ID': 'step-5-5',
    'Cluster Performance History Volume SAN LUN ID': 'step-5-5',
    'Traffic Intent': 'step-6',
    'Outbound Connectivity': 'step-7',
    'Azure Arc Gateway': 'step-8',
    'Arc Gateway': 'step-8',
    'Proxy': 'step-9',
    'Private Endpoints': 'step-9b',
    'IP Assignment': 'step-10',
    'Default Gateway': 'step-12',
    'Proxy Server IP': 'step-12',
    'Node Names/IPs': 'step-10',
    'Infrastructure VLAN': 'step-11',
    'Infrastructure VLAN ID': 'step-11',
    'Infrastructure CIDR': 'step-12',
    'Infrastructure IP Pool': 'step-12',
    'Identity (Active Directory / Local Identity)': 'step-13',
    'Identity Selection': 'step-13',
    'Active Directory Domain Name': 'step-13',
    'AD Domain': 'step-13',
    'DNS Servers': 'step-13',
    'DNS Servers must be private IPs (RFC 1918) for Active Directory': 'step-13',
    'Local DNS Zone': 'step-13',
    'Local DNS Zone Name': 'step-13',
    'Security Configuration': 'step-13-5',
    'SDN Enabled/Disabled': 'step-14',
    'SDN Features': 'step-14',
    'Confirm Autonomous Cloud FQDN': 'step-fqdn',
    'Confirm adapter mapping for Custom intent': 'step-6',
    'RDMA: At least': 'step-5',
    'Duplicate adapter names': 'step-5',
    'RDMA mapping': 'step-6',
    'Custom mapping': 'step-6',
    'Mgmt + Compute mapping': 'step-6'
};

function updateMissingSectionsDisplay() {
    const container = document.getElementById('missing-sections-container');
    const list = document.getElementById('missing-sections-list');
    if (!container || !list) return;

    const readiness = getReportReadiness();

    if (readiness.ready) {
        container.style.display = 'none';
        return;
    }

    // Show container and populate list
    container.style.display = 'block';
    list.innerHTML = '';

    readiness.missing.forEach((item, index) => {
        const stepId = findStepForMissingItem(item);
        const link = document.createElement('a');
        link.href = '#' + stepId;
        link.style.cssText = 'display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem 0.75rem; background: rgba(255, 255, 255, 0.05); border-radius: 6px; color: var(--text-primary); text-decoration: none; font-size: 0.85rem; transition: all 0.2s;';
        link.innerHTML = `
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="9 18 15 12 9 6"/>
            </svg>
            <span>${escapeHtml(item)}</span>
        `;
        link.onclick = (e) => {
            e.preventDefault();
            scrollToStep(stepId);
        };
        link.onmouseover = () => {
            link.style.background = 'rgba(59, 130, 246, 0.2)';
            link.style.color = 'var(--accent-blue)';
        };
        link.onmouseout = () => {
            link.style.background = 'rgba(255, 255, 255, 0.05)';
            link.style.color = 'var(--text-primary)';
        };
        list.appendChild(link);
    });
}

function findStepForMissingItem(item) {
    if (item.startsWith('Disk witness')) return 'step-5-5';
    if (item.startsWith('iSCSI')) return 'step-da8';
    // Exact match first
    if (missingSectionToStep[item]) {
        return missingSectionToStep[item];
    }
    // Pattern match for Node X Name and Node X IP (CIDR)
    if (/^Node \d+ Name$/i.test(item) || /^Node \d+ IP/i.test(item) || item === 'Node names must be unique' || item === 'Node IPs must be unique') {
        return 'step-10';
    }
    // Pattern match for DNS server validation messages
    if (/^DNS server/i.test(item)) {
        return 'step-13';
    }
    // Partial match for RDMA messages and others
    for (const key in missingSectionToStep) {
        if (item.includes(key) || key.includes(item)) {
            return missingSectionToStep[key];
        }
    }
    // Default to step-1 if no match found
    return 'step-1';
}

function scrollToStep(stepId) {
    const step = document.getElementById(stepId);
    if (step) {
        step.scrollIntoView({ behavior: 'smooth', block: 'start' });
        // Flash highlight the step
        step.style.transition = 'box-shadow 0.3s ease';
        step.style.boxShadow = '0 0 0 3px rgba(59, 130, 246, 0.5)';
        setTimeout(() => {
            step.style.boxShadow = '';
        }, 2000);
    }
}

window.addEventListener('error', (e) => {
    reportUiError(e && e.error ? e.error : (e && e.message ? new Error(e.message) : e), 'window.error');
});
window.addEventListener('unhandledrejection', (e) => {
    reportUiError(e && e.reason ? e.reason : e, 'unhandledrejection');
});

function getReportReadiness() {
    const missing = [];

    // If Multi-Rack, wizard intentionally stops early.
    if (state.scenario === 'rackscale') {
        missing.push('Scenario must not be Multi-Rack (report is not available for Multi-Rack flow)');
        return { ready: false, missing };
    }

    if (!state.scenario) missing.push('Deployment Type');
    if (!state.architecture) missing.push('Architecture');
    if (!state.infraCidr) missing.push('Infrastructure Network (CIDR)');
    if (!state.infra || !state.infra.start || !state.infra.end || !isInfraReservedRangeEligible()) missing.push('Infrastructure IP Pool (Start/End)');
    if (getProxyServerIpError(state)) missing.push('Proxy Server IP');
    const dnsError = getDnsValidationError();
    if (dnsError) missing.push(dnsError);
    const nodeReadiness = getNodeSettingsReadiness();
    if (!nodeReadiness.ready) missing.push(...nodeReadiness.missing);

    // Disconnected: require confirmed Autonomous Cloud FQDN
    if (state.scenario === 'disconnected' && state.clusterRole && !state.fqdnConfirmed) {
        missing.push('Confirm Autonomous Cloud FQDN');
    }
    if (state.scenario === 'disconnected' && state.witnessType === 'Cloud') {
        missing.push('Cloud Witness Type');
    }

    // Disaggregated architecture has its own readiness checks
    if (state.architecture === 'disaggregated') {
        // DA1-DA3: Core disaggregated config
        if (!state.disaggStorageType) missing.push('Storage Type (DA1)');
        if (!state.disaggRackCount) missing.push('Rack Count (DA3)');
        if (!state.disaggNodesPerRack) missing.push('Nodes Per Rack (DA3)');
        if (isUnsupportedDisconnectedDisaggTotal()) missing.push('Disconnected operations does not support two-machine deployments (DA3)');
        if (!state.witnessType) missing.push('Cloud Witness Type');
        missing.push(...[diskWitnessError(), iscsiPlanError()].filter(Boolean));
        // DA8: Port count + NIC configuration
        if (!state.disaggPortCount) missing.push('Network Port Count (DA8)');
        if (!state.disaggNicConfigConfirmed) missing.push('Network Adapter Configuration (DA8)');
        // Shared steps — same as HCI
        if (!state.region) missing.push('Azure Cloud');
        if (!state.localInstanceRegion) missing.push('Azure Local Instance Region');
        if (!state.outbound) missing.push('Outbound Connectivity');
        if (!state.arc) missing.push('Azure Arc Gateway');
        if (!state.proxy) missing.push('Proxy');
        if (!state.privateEndpoints) missing.push('Private Endpoints');
        if (!state.ip) missing.push('IP Assignment');
        if (state.ip === 'static' && !state.infraGateway) missing.push('Default Gateway');
        if (!state.infraVlan) missing.push('Infrastructure VLAN');
        if (!state.activeDirectory) {
            missing.push('Identity (Active Directory / Local Identity)');
        } else {
            if (state.activeDirectory === 'azure_ad' && !state.adDomain) missing.push('Active Directory Domain Name');
            if (!state.dnsServers || !state.dnsServers.some(s => s && String(s).trim())) missing.push('DNS Servers');
            if (state.activeDirectory === 'local_identity' && !state.localDnsZone) missing.push('Local DNS Zone Name');
        }
        if (!state.securityConfiguration) missing.push('Security Configuration');
        return { ready: missing.length === 0, missing };
    }

    // HCI-specific readiness checks below
    if (!state.region) missing.push('Azure Cloud');
    if (!state.localInstanceRegion) missing.push('Azure Local Instance Region');
    if (!state.scale) missing.push('Scale');
    // Note: 'Nodes' check is handled by getNodeSettingsReadiness() to avoid duplication
    if (!state.witnessType) missing.push('Cloud Witness Type');

    if (state.scale === 'rack_aware') {
        const z = state.rackAwareZones;
        if (!(z && z.zone1Name && z.zone2Name && z.assignments && state.rackAwareZonesConfirmed)) {
            missing.push('Local availability zones');
        }
        if (!state.rackAwareTorsPerRoom) missing.push('ToR switches per room');
        if (!state.rackAwareTorArchitecture) missing.push('ToR switch architecture');
    }
    // Storage connectivity type selection (switched vs switchless) - single-node always uses switched (implicit)
    if (!state.storage && state.nodes !== '1') missing.push('Storage Connectivity');
    if (!state.ports) missing.push('Ports');
    if (!state.storagePoolConfiguration) missing.push('Storage Pool Configuration');
    if (!state.intent) missing.push('Traffic Intent');
    if (state.storageAutoIp === 'disabled') {
        const subnetValidation = getCustomStorageSubnetValidation();
        subnetValidation.errors.forEach((error, index) => {
            if (error) missing.push('Storage Subnet ' + (index + 1) + ': ' + error);
        });
        if (!subnetValidation.requiredCount) missing.push('Storage Subnets');
        if (!state.customStorageSubnetsConfirmed) missing.push('Confirm Storage Subnets');
    }
    if (!state.outbound) missing.push('Outbound Connectivity');
    if (!state.arc) missing.push('Azure Arc Gateway');
    if (!state.proxy) missing.push('Proxy');
    if (!state.privateEndpoints) missing.push('Private Endpoints');
    if (!state.ip) missing.push('IP Assignment');

    if (state.ip === 'static' && !state.infraGateway) missing.push('Default Gateway');

    // Infra VLAN defaults are applied in flow, but still treat as required.
    if (!state.infraVlan) missing.push('Infrastructure VLAN');
    if (state.infraVlan === 'custom' && !state.infraVlanId) missing.push('Infrastructure VLAN ID');

    if (!state.activeDirectory) {
        missing.push('Identity (Active Directory / Local Identity)');
    } else {
        if (state.activeDirectory === 'azure_ad' && !state.adDomain) missing.push('Active Directory Domain Name');
        // DNS required for both identity options in this wizard.
        if (!state.dnsServers || !state.dnsServers.some(s => s && String(s).trim())) {
            missing.push('DNS Servers');
        }
        if (state.activeDirectory === 'local_identity' && !state.localDnsZone) missing.push('Local DNS Zone Name');
    }

    // Security Configuration
    if (!state.securityConfiguration) {
        missing.push('Security Configuration');
    }

    // SDN: user must select enabled or disabled; if enabled, at least one feature required
    if (!state.sdnEnabled) {
        missing.push('SDN Enabled/Disabled');
    } else if (state.sdnEnabled === 'yes') {
        if (!state.sdnFeatures || state.sdnFeatures.length === 0) {
            missing.push('SDN Features');
        }
    }

    // Custom intent: require confirm.
    if (state.intent === 'custom' && !state.customIntentConfirmed) {
        missing.push('Confirm adapter mapping for Custom intent');
    }

    // Step 07: Port Configuration validation
    // Require a minimum number of RDMA-capable ports (varies by topology).
    try {
        const requiredRdma = getRequiredRdmaPortCount();
        const cfg = Array.isArray(state.portConfig) ? state.portConfig : null;
        if (requiredRdma > 0 && cfg && cfg.length > 0) {
            const rdmaEnabled = cfg.filter(p => p && p.rdma === true).length;
            if (rdmaEnabled < requiredRdma) {
                missing.push('RDMA: At least ' + String(requiredRdma) + ' port(s) must be RDMA-capable (Step 07)');
            }
        }
    } catch (e) {
        // ignore
    }

    // Step 07: Validate no duplicate adapter names
    try {
        const duplicates = getDuplicateAdapterNameIndices();
        if (duplicates.size > 0) {
            missing.push('Duplicate adapter names: Each port must have a unique name (Step 07)');
        }
    } catch (e) {
        // ignore
    }

    // Step 08: Ensure RDMA-enabled ports map to Storage traffic NICs.
    try {
        const cfg = Array.isArray(state.portConfig) ? state.portConfig : null;
        const p = state.ports ? parseInt(state.ports, 10) : NaN;
        const portCount = Number.isFinite(p) ? p : 0;
        if (cfg && portCount > 0 && state.intent) {
            const storageIndices = getStorageNicIndicesForIntent(state.intent, portCount);

            const storageSet = new Set(storageIndices);
            const rdmaEnabledIndices = [];
            for (let i = 1; i <= portCount; i++) {
                const pc = cfg[i - 1];
                if (pc && pc.rdma === true) rdmaEnabledIndices.push(i);
            }

            const isStandard = state.scale === 'medium';
            const allRdma = rdmaEnabledIndices.length === portCount && portCount > 0;

            if (state.intent === 'mgmt_compute' && isStandard && portCount > 2 && !allRdma) {
                const assignment = getMgmtComputeNicAssignment(portCount);
                if (!assignment.valid) {
                    missing.push('Mgmt + Compute mapping: requires at least 2 non-RDMA ports unless all ports are RDMA-capable (Step 08)');
                }
            }

            // When all ports are RDMA-capable, allow Mgmt+Compute to share RDMA ports (standard scenarios only).
            // For rack_aware scenarios with mgmt_compute intent, RDMA is allowed (but not required) on Mgmt & Compute ports.
            const isRackAware = state.scale === 'rack_aware';
            const allowMgmtComputeOnRdmaPorts =
                (isStandard && state.intent === 'mgmt_compute' && allRdma) ||
                (isRackAware && state.intent === 'mgmt_compute');
            // Custom intent: RDMA can be enabled on non-Storage adapters (e.g., Compute).
            const nonStorageRdma = (state.intent === 'custom')
                ? []
                : (allowMgmtComputeOnRdmaPorts ? [] : rdmaEnabledIndices.filter(i => !storageSet.has(i)));
            const requiredRdma = getRequiredRdmaPortCount();
            const rdmaOnStorage = rdmaEnabledIndices.filter(i => storageSet.has(i)).length;

            // Custom intent helper: do not allow assigning Storage traffic to non-RDMA adapters.
            if (state.intent === 'custom' && requiredRdma > 0) {
                const storageOnNonRdma = storageIndices.filter(i => {
                    const pc = cfg[i - 1];
                    return !(pc && pc.rdma === true);
                });
                if (storageOnNonRdma.length > 0) {
                    missing.push('Custom mapping: Storage traffic must be assigned only to RDMA-capable adapters (Step 08)');
                }
            }

            if (nonStorageRdma.length > 0 || (requiredRdma > 0 && rdmaOnStorage < requiredRdma)) {
                missing.push('RDMA mapping: RDMA-enabled ports must be assigned to Storage traffic (Step 08)');
            }
        }
    } catch (e) {
        // ignore
    }

    return { ready: missing.length === 0, missing };
}

function getNumericNodeCount() {
    const raw = state.nodes;
    if (!raw) return null;
    if (raw === '16+') return null;
    const n = parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : null;
}

function getRdmaEnabledNicIndices(portCount) {
    const p = parseInt(portCount, 10) || 0;
    const out = [];
    const cfg = Array.isArray(state.portConfig) ? state.portConfig : null;
    if (!cfg || p <= 0) return out;
    for (let i = 1; i <= p; i++) {
        const pc = cfg[i - 1];
        if (pc && pc.rdma === true) out.push(i);
    }
    return out;
}

function getMgmtComputeNicAssignment(portCount) {
    const p = parseInt(portCount, 10) || 0;
    const indices = Array.from({ length: Math.max(0, p) }, (_, i) => i + 1);
    const rdmaEnabled = getRdmaEnabledNicIndices(p);
    const allRdma = rdmaEnabled.length === p && p > 0;
    const nonRdma = indices.filter(i => !rdmaEnabled.includes(i));

    // Preserve existing 2-port behavior used elsewhere in the wizard.
    if (p === 2) {
        return {
            mgmtCompute: [1],
            storage: [2],
            allRdma,
            valid: true,
            reason: ''
        };
    }

    // Exception: when all ports are RDMA-capable, keep NICs 1-2 as Mgmt+Compute.
    if (allRdma) {
        const mgmtCompute = [1, 2].filter(n => n <= p);
        const mgmtComputeSet = new Set(mgmtCompute);
        return {
            mgmtCompute,
            storage: indices.filter(n => !mgmtComputeSet.has(n)),
            allRdma: true,
            valid: true,
            reason: ''
        };
    }

    // Prefer Mgmt+Compute on non-RDMA ports.
    // If there are at least 2 non-RDMA ports, assign them to Mgmt+Compute so RDMA
    // ports stay available for Storage traffic.
    if (nonRdma.length >= 2) {
        const mgmtCompute = nonRdma.slice(0, 2);
        const mgmtComputeSet = new Set(mgmtCompute);
        const storage = indices.filter(n => !mgmtComputeSet.has(n));
        return {
            mgmtCompute,
            storage,
            allRdma: false,
            valid: true,
            reason: ''
        };
    }

    // Fewer than 2 non-RDMA ports — fall back to fixed Pair 1 / Pair 2+ model.
    const mgmtCompute = [1, 2].filter(n => n <= p);
    const mgmtComputeSet = new Set(mgmtCompute);
    return {
        mgmtCompute,
        storage: indices.filter(n => !mgmtComputeSet.has(n)),
        allRdma,
        valid: true,
        reason: ''
    };
}

function getStorageNicIndicesForIntent(intent, portCount) {
    const p = parseInt(portCount, 10) || 0;
    if (p <= 0) return [];

    // If adapter mapping is confirmed, use it to determine storage NICs
    if (state.adapterMappingConfirmed && state.adapterMapping && Object.keys(state.adapterMapping).length > 0) {
        const out = [];
        for (let i = 1; i <= p; i++) {
            const assignment = state.adapterMapping[i] || 'pool';
            const carriesStorage = (assignment === 'storage' || assignment === 'compute_storage' || assignment === 'all');
            if (carriesStorage) out.push(i);
        }
        return out;
    }

    if (intent === 'all_traffic') return Array.from({ length: p }, (_, i) => i + 1);
    if (intent === 'mgmt_compute') return getMgmtComputeNicAssignment(p).storage;
    if (intent === 'compute_storage') return Array.from({ length: Math.max(0, p - 2) }, (_, i) => i + 3);
    if (intent === 'custom') {
        const out = [];
        for (let i = 1; i <= p; i++) {
            const assignment = (state.customIntents && state.customIntents[i]) || 'unused';
            const carriesStorage = (assignment === 'storage' || assignment === 'compute_storage' || assignment === 'all');
            if (carriesStorage) out.push(i);
        }
        return out;
    }
    return [];
}

// ============================================================================
// NOTE: IP/CIDR utility functions have been moved to js/utils.js
// - isValidNetbiosName, isValidIpv4Cidr, isValidCidrFormat
// - extractIpFromCidr, extractPrefixFromCidr
// - ipv4ToInt, intToIpv4, prefixToMask
// ============================================================================

// Maximum SAM Account name length for computer accounts in Active Directory is 15 characters.
const MAX_NODE_NAME_LENGTH = 15;

/**
 * Parse a node name into base prefix and numeric suffix.
 * E.g., "customname01" → { base: "customname", num: 1, padding: 2 }
 *       "node5"        → { base: "node", num: 5, padding: 1 }
 *       "myserver"     → { base: "myserver", num: null, padding: 0 }
 */
function parseNodeNamePattern(name) {
    const trimmed = String(name || '').trim();
    if (!trimmed) return { base: '', num: null, padding: 0 };

    // Match trailing digits.
    const match = trimmed.match(/^(.*?)(\d+)$/);
    if (!match) {
        return { base: trimmed, num: null, padding: 0 };
    }

    const base = match[1];
    const numStr = match[2];
    const num = parseInt(numStr, 10);
    const padding = numStr.length;

    return { base, num, padding };
}

/**
 * Generate a node name from base, number, and padding.
 * Respects the MAX_NODE_NAME_LENGTH limit.
 */
function generateNodeName(base, num, padding) {
    const numStr = String(num).padStart(padding, '0');
    let name = base + numStr;

    // Truncate if necessary to fit within MAX_NODE_NAME_LENGTH.
    if (name.length > MAX_NODE_NAME_LENGTH) {
        // Try to truncate the base to fit.
        const maxBaseLen = MAX_NODE_NAME_LENGTH - numStr.length;
        if (maxBaseLen > 0) {
            name = base.substring(0, maxBaseLen) + numStr;
        } else {
            // Number alone exceeds limit; just truncate the whole thing.
            name = name.substring(0, MAX_NODE_NAME_LENGTH);
        }
    }

    return name;
}

/**
 * Auto-fill Node 2..N names based on Node 1's naming pattern.
 * If Node 1 is "customname01", fills Node 2 as "customname02", Node 3 as "customname03", etc.
 * Updates generated names and empty/default fields; preserves manual overrides.
 */
function tryAutoFillSequentialNodeNamesFromFirst() {
    const count = getNumericNodeCount();
    if (!count || count < 2) return;
    if (!Array.isArray(state.nodeSettings) || state.nodeSettings.length < 2) return;

    const first = state.nodeSettings[0] || {};
    const firstName = String(first.name || '').trim();
    if (!firstName) return;

    const { base, num, padding } = parseNodeNamePattern(firstName);

    // Determine padding: use existing padding, or if no number was present, use minimal padding.
    const effectivePadding = num !== null ? padding : 1;

    for (let i = 1; i < count; i++) {
        const cur = state.nodeSettings[i] || {};
        const curVal = String(cur.name || '').trim();

        const defaultName = `node${i + 1}`;
        const isDefault = !curVal || curVal === defaultName || curVal.toLowerCase() === defaultName.toLowerCase();
        if (cur.nameAuto === false || (cur.nameAuto !== true && !isDefault)) continue;

        const newNum = (num !== null) ? (num + i) : (i + 1);
        const newName = generateNodeName(base, newNum, effectivePadding);

        // Validate the generated name.
        if (newName && newName.length <= MAX_NODE_NAME_LENGTH && isValidNetbiosName(newName)) {
            state.nodeSettings[i].name = newName;
            state.nodeSettings[i].nameAuto = true;
        }
    }
}

function tryAutoFillSequentialNodeIpsFromFirst() {
    // Fill Node 2..N using Node 1's IP as the base, incrementing by 1.
    // Only fills empty node IP fields; never overwrites user-provided values.
    const count = getNumericNodeCount();
    if (!count || count < 2) return;
    if (!Array.isArray(state.nodeSettings) || state.nodeSettings.length < 2) return;

    const first = state.nodeSettings[0] || {};
    const firstCidr = String(first.ipCidr || '').trim();
    if (!isValidIpv4Cidr(firstCidr)) return;

    const baseIp = extractIpFromCidr(firstCidr);
    const prefix = extractPrefixFromCidr(firstCidr);
    if (!baseIp || prefix === null) return;

    const baseInt = ipv4ToInt(baseIp);
    const mask = prefixToMask(prefix);
    if (baseInt === null || mask === null) return;

    // /32 cannot be incremented meaningfully.
    if (prefix === 32) return;

    const net = (baseInt & mask) >>> 0;
    const broadcast = (net | (~mask >>> 0)) >>> 0;
    const traditionalHostRange = prefix <= 30;

    for (let i = 1; i < count; i++) {
        const cur = state.nodeSettings[i] || {};
        const curVal = String(cur.ipCidr || '').trim();
        if (curVal) continue;

        const candidateInt = (baseInt + i) >>> 0;
        // Stay within the same subnet.
        if (((candidateInt & mask) >>> 0) !== net) break;

        // Avoid network/broadcast in traditional subnets.
        if (traditionalHostRange) {
            if (candidateInt === net) continue;
            if (candidateInt === broadcast) break;
        }

        state.nodeSettings[i].ipCidr = intToIpv4(candidateInt) + '/' + prefix;
    }
}

function ensureNodeSettingsInitialized() {
    // For disaggregated, ensure state.nodes is synced from DA3 before computing count
    if (state.architecture === 'disaggregated') {
        const total = (state.disaggRackCount || 0) * (state.disaggNodesPerRack || 0);
        if (total > 0 && state.nodes !== String(total)) state.nodes = String(total);
    }
    const count = getNumericNodeCount();
    if (!count) return;

    if (!Array.isArray(state.nodeSettings)) state.nodeSettings = [];

    // Preserve existing entries where possible.
    const next = [];
    for (let i = 0; i < count; i++) {
        const existing = state.nodeSettings[i] || {};
        const defaultName = `node${i + 1}`;
        const node = {
            name: existing.name || defaultName,
            ipCidr: existing.ipCidr || ''
        };
        if (typeof existing.nameAuto === 'boolean') node.nameAuto = existing.nameAuto;
        next.push(node);
    }
    state.nodeSettings = next;
}

function updateNodeName(index, value) {
    ensureNodeSettingsInitialized();
    if (!state.nodeSettings[index]) return;
    state.nodeSettings[index].name = String(value || '').trim();
    state.nodeSettings[index].nameAuto = !state.nodeSettings[index].name;

    if (index === 0) {
        tryAutoFillSequentialNodeNamesFromFirst();
    }

    validateNodeSettings();
    updateSummary();
    updateUI();
    saveStateToLocalStorage();
}

function updateNodeIpCidr(index, value) {
    ensureNodeSettingsInitialized();
    if (!state.nodeSettings[index]) return;
    state.nodeSettings[index].ipCidr = String(value || '').trim();

    // Convenience: if the user sets Node 1 IP, auto-fill remaining empty node IPs sequentially.
    if (index === 0) {
        tryAutoFillSequentialNodeIpsFromFirst();
    }

    validateNodeSettings();
    updateSummary();
    updateUI();
}

function deriveInfraCidrFromNodeIps() {
    try {
        if (!Array.isArray(state.nodeSettings) || state.nodeSettings.length === 0) return null;

        // Prefer Node 1 if valid; otherwise first valid CIDR.
        let candidate = state.nodeSettings[0] && state.nodeSettings[0].ipCidr ? String(state.nodeSettings[0].ipCidr).trim() : '';
        if (!isValidIpv4Cidr(candidate)) {
            candidate = '';
            for (let i = 0; i < state.nodeSettings.length; i++) {
                const v = state.nodeSettings[i] && state.nodeSettings[i].ipCidr ? String(state.nodeSettings[i].ipCidr).trim() : '';
                if (isValidIpv4Cidr(v)) { candidate = v; break; }
            }
        }
        if (!candidate) return null;

        const ip = extractIpFromCidr(candidate);
        const prefix = extractPrefixFromCidr(candidate);
        if (!ip || prefix === null) return null;

        const ipL = ipv4ToInt(ip);
        const mask = prefixToMask(prefix);
        if (ipL === null || mask === null) return null;

        const net = (ipL & mask) >>> 0;
        return intToIpv4(net) + '/' + prefix;
    } catch (e) {
        return null;
    }
}

function autoFillInfraCidrFromNodes() {
    try {
        // Only when the infra step is relevant (IP assignment chosen) and the user hasn't overridden.
        if (!state.ip) return;
        if (state.infraCidrAuto === false) return;

        const cidrInput = document.getElementById('infra-cidr');
        if (!cidrInput || cidrInput.disabled) return;
        if (document.activeElement === cidrInput) return;

        const derived = deriveInfraCidrFromNodeIps();
        if (!derived) return;

        if (String(cidrInput.value || '').trim() !== derived) {
            cidrInput.value = derived;
        }
        state.infraCidr = derived;
        state.infraCidrAuto = true;
        // Refresh the live subnet utilisation bar so it tracks node-IP edits
        // made before the user lands on Step 15.
        if (typeof renderInfraSubnetBar === 'function') {
            renderInfraSubnetBar();
        }
    } catch (e) {
        // ignore
    }
}

function renderNodeSettings() {
    const section = document.getElementById('node-config-section');
    const container = document.getElementById('node-config-container');
    if (!section || !container) return;

    // For disaggregated, re-sync node count from DA3 (racks × nodesPerRack)
    // in case a downstream reset handler cleared state.nodes
    if (state.architecture === 'disaggregated') {
        const total = (state.disaggRackCount || 0) * (state.disaggNodesPerRack || 0);
        if (total > 0) state.nodes = String(total);
    }

    // Only show after node count and IP assignment selection are known.
    const count = getNumericNodeCount();
    if (!count || !state.ip) {
        section.classList.add('hidden');
        return;
    }

    section.classList.remove('hidden');

    ensureNodeSettingsInitialized();
    container.innerHTML = '';

    // Determine rack grouping
    let rackGroups = null;

    if (state.architecture === 'disaggregated' && state.disaggRackCount > 1) {
        // Disaggregated multi-rack: sequential groups of nodesPerRack
        const npr = state.disaggNodesPerRack || 1;
        const racks = state.disaggRackCount || 1;
        rackGroups = [];
        for (let r = 0; r < racks; r++) {
            const nodes = [];
            for (let n = 0; n < npr && (r * npr + n) < count; n++) {
                nodes.push(r * npr + n);
            }
            const zone = state.daRackAware ? (r === 0 ? 'Zone A / ' : 'Zone B / ') : '';
            rackGroups.push({ label: zone + 'Rack ' + (r + 1), nodeIndices: nodes });
        }
    } else if (state.scale === 'rack_aware' && state.rackAwareZones && state.rackAwareZones.assignments) {
        // Rack-aware HCI: group by zone assignment
        const assignments = state.rackAwareZones.assignments;
        const z1Name = (state.rackAwareZones.zone1Name || 'Zone 1').trim();
        const z2Name = (state.rackAwareZones.zone2Name || 'Zone 2').trim();
        const zone1Nodes = [], zone2Nodes = [];
        for (let i = 0; i < count; i++) {
            const zoneNum = Number(assignments[String(i + 1)]);
            if (zoneNum === 2) {
                zone2Nodes.push(i);
            } else {
                zone1Nodes.push(i);
            }
        }
        rackGroups = [
            { label: z1Name + ' (' + zone1Nodes.length + ' nodes)', nodeIndices: zone1Nodes },
            { label: z2Name + ' (' + zone2Nodes.length + ' nodes)', nodeIndices: zone2Nodes }
        ];
    }

    function renderNodeRow(nodeIndex) {
        const node = state.nodeSettings[nodeIndex] || { name: '', ipCidr: '' };
        const row = document.createElement('div');
        row.style.cssText = 'display:flex; gap:1rem; flex-wrap:wrap; margin-top:0.75rem;';

        row.innerHTML = `
            <div style="flex:1; min-width:220px;">
                <label style="display:block; margin-bottom:0.5rem; font-size:0.9rem;">Node ${nodeIndex + 1} Name</label>
                <input type="text" value="${escapeHtml(node.name)}" maxlength="15" placeholder="e.g. node${nodeIndex + 1}"
                    title="SAM Account name (max 15 chars). Enter Node 1 name with a number suffix (e.g. server01) to auto-fill other nodes."
                    style="width:100%; padding:0.75rem; background:var(--subtle-bg); border:1px solid var(--glass-border); color:var(--text-primary); border-radius:4px;"
                    onchange="updateNodeName(${nodeIndex}, this.value)">
            </div>
            <div style="flex:1; min-width:220px;">
                <label style="display:block; margin-bottom:0.5rem; font-size:0.9rem;">Node ${nodeIndex + 1} IP (CIDR)</label>
                <input type="text" value="${escapeHtml(node.ipCidr)}" placeholder="e.g. 192.168.1.${10 + nodeIndex}/24"
                    title="IPv4 CIDR (e.g. 192.168.1.10/24). Must be unique across nodes."
                    style="width:100%; padding:0.75rem; background:var(--subtle-bg); border:1px solid var(--glass-border); color:var(--text-primary); border-radius:4px;"
                    onchange="updateNodeIpCidr(${nodeIndex}, this.value)">
            </div>
        `;
        return row;
    }

    if (rackGroups) {
        // Render nodes grouped by rack/zone
        for (let g = 0; g < rackGroups.length; g++) {
            const group = rackGroups[g];
            const header = document.createElement('div');
            header.style.cssText = 'margin-top: ' + (g === 0 ? '0.5rem' : '1.5rem') + '; padding: 0.5rem 0.75rem; background: rgba(0,120,212,0.08); border: 1px solid rgba(0,120,212,0.25); border-radius: 6px; display: flex; align-items: center; gap: 0.5rem;';
            header.innerHTML = '<span style="font-size: 1rem; color: var(--accent-primary); font-weight: 600;">' + escapeHtml(group.label) + '</span>'
                + '<span style="font-size: 0.8rem; color: var(--text-secondary);">' + group.nodeIndices.length + ' node' + (group.nodeIndices.length !== 1 ? 's' : '') + '</span>';
            container.appendChild(header);

            for (let ni = 0; ni < group.nodeIndices.length; ni++) {
                container.appendChild(renderNodeRow(group.nodeIndices[ni]));
            }
        }
    } else {
        // Single rack / no grouping
        for (let i = 0; i < count; i++) {
            container.appendChild(renderNodeRow(i));
        }
    }

    validateNodeSettings();
}

function getNodeSettingsReadiness() {
    const missing = [];

    if (!state.nodes) {
        missing.push('Instance Size');
        return { ready: false, missing };
    }

    if (state.nodes === '16+') {
        missing.push('Node Names/IPs (16+ nodes requires manual input outside this wizard)');
        return { ready: false, missing };
    }

    const count = getNumericNodeCount();
    if (!count) {
        missing.push('Node Names/IPs');
        return { ready: false, missing };
    }

    ensureNodeSettingsInitialized();

    // Require IP assignment to be chosen before validating node settings.
    if (!state.ip) {
        missing.push('IP Assignment');
        return { ready: false, missing };
    }

    const names = new Set();
    const ips = new Set();

    for (let i = 0; i < count; i++) {
        const node = state.nodeSettings[i] || {};
        const name = String(node.name || '').trim();
        const ipCidr = String(node.ipCidr || '').trim();

        if (!isValidNetbiosName(name)) {
            missing.push(`Node ${i + 1} Name`);
        } else {
            const key = name.toUpperCase();
            if (names.has(key)) missing.push('Node names must be unique');
            names.add(key);
        }

        if (!isValidIpv4Cidr(ipCidr)) {
            missing.push(`Node ${i + 1} IP (CIDR)`);
        } else {
            const ip = extractIpFromCidr(ipCidr);
            const prefix = extractPrefixFromCidr(ipCidr);
            const addrType = isNetworkOrBroadcastAddress(ip, prefix);
            if (addrType === 'network') {
                missing.push(`Node ${i + 1} IP is a network address (host portion cannot be all zeros)`);
            } else if (addrType === 'broadcast') {
                missing.push(`Node ${i + 1} IP is a broadcast address (host portion cannot be all ones)`);
            } else if (ips.has(ip)) {
                missing.push('Node IPs must be unique');
            }
            ips.add(ip);
        }
    }

    return { ready: missing.length === 0, missing: Array.from(new Set(missing)) };
}

function validateNodeSettings() {
    const err = document.getElementById('node-config-error');
    const succ = document.getElementById('node-config-success');

    if (err) err.classList.add('hidden');
    if (succ) succ.classList.add('hidden');

    // If not shown yet, don't show errors.
    const section = document.getElementById('node-config-section');
    if (section && section.classList.contains('hidden')) return;

    const readiness = getNodeSettingsReadiness();
    if (!readiness.ready) {
        if (err) {
            err.innerText = 'Please correct:\n- ' + readiness.missing.join('\n- ');
            err.classList.remove('hidden');
        }
        return;
    }

    if (succ) {
        succ.classList.remove('hidden');
    }
}

function getArmReadiness() {
    // Base readiness: reuse report readiness so we only generate from a coherent, supported wizard path.
    const base = getReportReadiness();

    // Disaggregated (create-cluster-san) requires SAN LUN IDs + InfraOnly. These
    // are independent of base/report readiness (they're ARM-generation specific),
    // so we collect them separately and merge them into the blocking list when
    // either base OR SAN items are missing.
    const sanMissing = [];
    if (state.architecture === 'disaggregated') {
        if (state.witnessType === 'Disk' || state.daIscsiAuth) {
            sanMissing.push('Use the Azure portal: ODIN create-cluster-san cannot express Disk witness or per-node iSCSI configuration');
        }
        const vol = state.infraVolLunId && String(state.infraVolLunId).trim();
        const perf = state.infraPerfLunId && String(state.infraPerfLunId).trim();
        if (!vol) sanMissing.push('Infrastructure Volume SAN LUN ID (Step 16)');
        if (!perf) sanMissing.push('Cluster Performance History Volume SAN LUN ID (Step 16)');
        if (vol && perf && vol.toLowerCase() === perf.toLowerCase()) {
            sanMissing.push('Infrastructure_1 and Cluster Performance History SAN LUN IDs must be unique (Step 16)');
        }
        if (state.storagePoolConfiguration !== 'InfraOnly') {
            sanMissing.push('Storage Pool Configuration must be InfraOnly for Disaggregated (Step 16)');
        }
    }

    if (!base.ready || sanMissing.length > 0) {
        return { ready: false, missing: sanMissing.concat(base.missing || []), placeholders: [] };
    }

    const placeholders = [];
    // The wizard does not collect these; warn that placeholders will be used.
    const isAdlessExternalDns = state.activeDirectory === 'local_identity';

    placeholders.push('Cluster Name');
    placeholders.push('Key Vault name');
    placeholders.push('Diagnostic storage account name');
    placeholders.push('Local admin credentials');
    if (!isAdlessExternalDns) {
        // The create-cluster quickstart templates require separate LCM credentials.
        placeholders.push('Deployment (LCM) credentials');
    }
    placeholders.push('HCI resource provider object ID');
    placeholders.push('Arc node resource IDs');

    // Physical nodes settings: the wizard collects these (names + node IP CIDRs).
    // Only warn when they aren't ready (so we'd fall back to REPLACE_WITH_* values).
    try {
        const nodeReadiness = (typeof getNodeSettingsReadiness === 'function') ? getNodeSettingsReadiness() : { ready: false };
        if (!nodeReadiness || !nodeReadiness.ready) {
            placeholders.push('Physical node names + IPs');
        }
    } catch (e) {
        placeholders.push('Physical node names + IPs');
    }
    if (state.witnessType === 'Cloud') placeholders.push('Cloud witness storage account name');
    // Default gateway is only required/used for Static IP deployments.
    if (state.ip === 'static' && !state.infraGateway) {
        placeholders.push('Default gateway');
    }
    if (!isAdlessExternalDns) {
        placeholders.push('OU path (optional)');
    }
    // If we have enough info, we can fill intent adapters + storage VLANs.
    const hasPortCount = Boolean(state.ports && parseInt(state.ports, 10) > 0);
    const hasIntent = Boolean(state.intent);
    const needsCustomConfirm = (state.intent === 'custom' && !state.customIntentConfirmed);
    if (!hasPortCount || !hasIntent || needsCustomConfirm) {
        placeholders.push('Intent adapters/VLANs (intentList/storageNetworkList)');
    }
    placeholders.push('Custom location name (optional)');

    return { ready: true, missing: [], placeholders };
}

function toAzureLocationFromLocalInstanceRegion(value) {
    const map = {
        east_us: 'eastus',
        west_europe: 'westeurope',
        australia_east: 'australiaeast',
        southeast_asia: 'southeastasia',
        india_central: 'centralindia',
        canada_central: 'canadacentral',
        japan_east: 'japaneast',
        south_central_us: 'southcentralus',
        us_gov_arizona: 'usgovarizona',
        us_gov_virginia: 'usgovvirginia'
    };
    return map[value] || '';
}

function cidrToSubnetMask(cidr) {
    if (!cidr || typeof cidr !== 'string' || !cidr.includes('/')) return '';
    const parts = cidr.split('/');
    const prefix = parseInt(parts[1], 10);
    if (!Number.isFinite(prefix) || prefix < 0 || prefix > 32) return '';

    const mask = prefix === 0 ? 0 : ((0xFFFFFFFF << (32 - prefix)) >>> 0);
    const octets = [
        (mask >>> 24) & 0xFF,
        (mask >>> 16) & 0xFF,
        (mask >>> 8) & 0xFF,
        mask & 0xFF
    ];
    return octets.join('.');
}

function downloadJson(filename, obj) {
    const json = JSON.stringify(obj, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function generateArmParameters() {
    try {
        const readiness = getArmReadiness();
        if (!readiness.ready) {
            const msg = 'Complete these items before generating the ARM parameters file:\n\n- ' + readiness.missing.join('\n- ');
            alert(msg);
            return;
        }

        const isUsGovCloud = state.region === 'azure_government';
        const isRackAware = state.scale === 'rack_aware';
        const isAdlessExternalDns = state.activeDirectory === 'local_identity';
        // Disaggregated architecture → create-cluster-san quickstart. Rack-Aware ×
        // Disaggregated is blocked upstream at Scale, so the two branches never
        // overlap. Precedence: ADLess > USGov > Disaggregated > RackAware > Default.
        const isDisaggregated = state.architecture === 'disaggregated';

        // Choose the ARM template reference based on wizard selections.
        // Priority: ADLess > US Gov > Disaggregated (SAN) > Rack-Aware > Commercial default.
        const referenceTemplate = isAdlessExternalDns
            ? {
                name: 'Azure Stack HCI ADLess cluster (external DNS) — Public Preview',
                url: 'https://github.com/Azure/azure-quickstart-templates/blob/master/quickstarts/microsoft.azurestackhci/create-adless-cluster-external-dns-public-preview/azuredeploy.json'
            }
            : isUsGovCloud
                ? {
                    name: 'Azure Stack HCI create-cluster (US Gov)',
                    url: 'https://github.com/Azure/azure-quickstart-templates/blob/master/quickstarts/microsoft.azurestackhci/create-cluster-for-usgov/azuredeploy.json'
                }
                : isDisaggregated
                    ? {
                        name: 'Azure Local create-cluster-san (Disaggregated storage)',
                        url: 'https://github.com/Azure/azure-quickstart-templates/blob/master/quickstarts/microsoft.azurestackhci/create-cluster-san/azuredeploy.json'
                    }
                    : isRackAware
                        ? {
                            name: 'Azure Stack HCI create-cluster (Rack-Aware)',
                            url: 'https://github.com/Azure/azure-quickstart-templates/blob/master/quickstarts/microsoft.azurestackhci/create-cluster-rac-enabled/azuredeploy.json'
                        }
                        : {
                            name: 'Azure Stack HCI create-cluster',
                            url: 'https://github.com/Azure/azure-quickstart-templates/blob/master/quickstarts/microsoft.azurestackhci/create-cluster/azuredeploy.json'
                        };

        const isLikelyGovLocation = (loc) => {
            const s = String(loc || '').trim().toLowerCase();
            return s.startsWith('usgov');
        };

        let location = toAzureLocationFromLocalInstanceRegion(state.localInstanceRegion) || 'REPLACE_WITH_LOCATION';
        if (isUsGovCloud && !isLikelyGovLocation(location)) {
            location = 'REPLACE_WITH_USGOV_LOCATION';
        }
        const useDhcp = state.ip === 'dhcp';
        const startIp = state.infra && state.infra.start ? state.infra.start : 'REPLACE_WITH_STARTING_IP';
        const endIp = state.infra && state.infra.end ? state.infra.end : 'REPLACE_WITH_ENDING_IP';
        const subnetMask = cidrToSubnetMask(state.infraCidr) || 'REPLACE_WITH_SUBNET_MASK';

        const dnsServers = (Array.isArray(state.dnsServers) && state.dnsServers.length > 0)
            ? state.dnsServers
            : ['REPLACE_WITH_DNS_SERVER_1', 'REPLACE_WITH_DNS_SERVER_2'];

        const nodeCountRaw = parseInt(state.nodes, 10);
        const nodeCount = Number.isFinite(nodeCountRaw) && nodeCountRaw > 0 ? nodeCountRaw : 2;
        // Quickstart templates only allow 'Cloud' or 'No Witness'; state keeps the 'NoWitness' token.
        const witnessType = state.witnessType === 'Cloud' ? 'Cloud' : 'No Witness';

        // Helper to get node name from wizard settings
        const getNodeNameForArm = (index0Based) => {
            const fromWizard = (Array.isArray(state.nodeSettings) && state.nodeSettings[index0Based]) ? state.nodeSettings[index0Based] : null;
            const name = fromWizard && fromWizard.name ? String(fromWizard.name).trim() : '';
            return name || `node${index0Based + 1}`;
        };

        // Generate arcNodeResourceIds - uses actual node names from wizard when available
        const generateArcNodeResourceIds = (count) => {
            return Array.from({ length: count }, (_, i) => {
                const nodeName = getNodeNameForArm(i);
                // Use placeholders for subscription/resource group but actual node names
                return `/subscriptions/<SubscriptionId>/resourceGroups/<ResourceGroup>/providers/Microsoft.HybridCompute/machines/${nodeName}`;
            });
        };
        const arcNodeResourceIds = generateArcNodeResourceIds(nodeCount);

        const intentToNetworkingPattern = {
            all_traffic: 'hyperConverged',
            mgmt_compute: 'convergedManagementCompute',
            compute_storage: 'convergedComputeStorage',
            custom: 'custom'
        };

        const networkingType = state.storage === 'switchless'
            ? 'switchlessMultiServerDeployment'
            : 'switchedMultiServerDeployment';

        const trafficTypeForIntent = {
            all_traffic: ['Management', 'Compute', 'Storage'],
            mgmt_compute: ['Management', 'Compute'],
            compute_storage: ['Compute', 'Storage'],
            custom: ['Management', 'Compute', 'Storage']
        };

        const portCount = parseInt(state.ports, 10) || 0;

        const armAdapterNameForNic = (nicIdx1Based) => {
            // Use custom port name if provided, otherwise use the wizard's default display name (Port 1, Port 2, ...)
            const cfg = Array.isArray(state.portConfig) ? state.portConfig : [];
            const pc = cfg[nicIdx1Based - 1];
            if (pc && pc.customName && pc.customName.trim()) {
                return pc.customName.trim();
            }
            return (typeof getPortDisplayName === 'function') ? getPortDisplayName(nicIdx1Based) : `Port ${nicIdx1Based}`;
        };

        const sanitizeIntentName = (raw) => {
            const s = String(raw || '').trim();
            if (!s) return 'Intent';
            // Keep ARM-friendly names: letters/numbers/underscore/hyphen.
            const cleaned = s.replace(/\s+/g, '_').replace(/[^A-Za-z0-9_-]/g, '');
            return cleaned || 'Intent';
        };

        const baseKeyForGroupKey = (k) => {
            const key = String(k || '');
            return key.startsWith('custom_') ? key.substring('custom_'.length) : key;
        };

        const trafficTypeForGroupBaseKey = (baseKey) => {
            if (baseKey === 'mgmt') return ['Management'];
            if (baseKey === 'compute' || baseKey === 'compute_1' || baseKey === 'compute_2') return ['Compute'];
            if (baseKey === 'storage') return ['Storage'];
            if (baseKey === 'mgmt_compute') return ['Management', 'Compute'];
            if (baseKey === 'compute_storage') return ['Compute', 'Storage'];
            if (baseKey === 'all') return ['Management', 'Compute', 'Storage'];
            return ['Management', 'Compute', 'Storage'];
        };

        const ensureIntentOverrideDefaults = () => {
            // Ensure defaults exist for storage VLANs even if the user never opened the overrides UI.
            try {
                const groups = getIntentNicGroups(state.intent, portCount);
                if (groups && groups.length) ensureDefaultOverridesForGroups(groups);
            } catch (e) {
                // ignore
            }
        };

        const getStorageOverrideKey = () => {
            // Keys used by getIntentNicGroups + ensureDefaultOverridesForGroups.
            // When adapter mapping is confirmed, getIntentNicGroups uses unprefixed
            // keys (e.g. 'storage') for all intent types including custom.
            if (state.adapterMappingConfirmed && state.adapterMapping && Object.keys(state.adapterMapping).length > 0) {
                // Check if there's an 'all' bucket (all traffic)
                for (const k of Object.values(state.adapterMapping)) {
                    if (k === 'all') return 'all';
                }
                return 'storage';
            }
            if (state.intent === 'custom') return 'custom_storage';
            if (state.intent === 'all_traffic') return 'all';
            return 'storage';
        };

        const getStorageVlans = () => {
            ensureIntentOverrideDefaults();
            const key = getStorageOverrideKey();
            let ov = (state.intentOverrides && state.intentOverrides[key]) ? state.intentOverrides[key] : null;

            // Fallback: for custom intents, VLANs may be stored under either
            // 'custom_storage' or 'storage' depending on whether adapter mapping
            // was confirmed before or after the overrides were edited.
            if (!ov && state.intent === 'custom') {
                const alt = (key === 'custom_storage') ? 'storage' : 'custom_storage';
                ov = (state.intentOverrides && state.intentOverrides[alt]) ? state.intentOverrides[alt] : null;
            }

            // Return an array of N VLAN values (one per storage network).
            // Back-compat: legacy keys storageVlanNic1/storageVlanNic2 for networks 1-2.
            const vlans = [];
            for (let n = 1; n <= storageNetworkCount; n++) {
                const legacyKey = n === 1 ? 'storageVlanNic1' : (n === 2 ? 'storageVlanNic2' : undefined);
                const raw = ov && (ov[`storageNetwork${n}VlanId`] ?? (legacyKey ? ov[legacyKey] : undefined));
                // Guard against empty strings: Number('') === 0 which is an invalid VLAN and would slip through
                const val = (raw !== '' && raw !== null && raw !== undefined && Number.isInteger(Number(raw)) && Number(raw) >= 1) ? Number(raw) : null;
                vlans.push(val);
            }
            return vlans;
        };

        const getStorageNicCandidates = () => {
            if (portCount <= 0) return [];

            // If adapter mapping is confirmed, use it to determine storage NICs
            if (state.adapterMappingConfirmed && state.adapterMapping && Object.keys(state.adapterMapping).length > 0) {
                const out = [];
                for (let i = 1; i <= portCount; i++) {
                    const assignment = state.adapterMapping[i] || 'pool';
                    if (assignment === 'storage' || assignment === 'compute_storage' || assignment === 'all') {
                        out.push(i);
                    }
                }
                return out;
            }

            // Determine NICs used for storage traffic based on the wizard mapping.
            if (state.intent === 'custom') {
                const out = [];
                for (let i = 1; i <= portCount; i++) {
                    const assignment = (state.customIntents && state.customIntents[i]) || 'unused';
                    if (assignment === 'storage' || assignment === 'compute_storage' || assignment === 'all') {
                        out.push(i);
                    }
                }
                return out;
            }

            if (state.intent === 'mgmt_compute') {
                return getStorageNicIndicesForIntent('mgmt_compute', portCount);
            }

            if (state.intent === 'compute_storage') {
                return Array.from({ length: Math.max(0, portCount - 2) }, (_, i) => i + 3);
            }

            // all_traffic (fully converged): all NICs carry storage traffic.
            return Array.from({ length: portCount }, (_, i) => i + 1);
        };

        const storageNetworkCount = getStorageVlanOverrideNetworkCount();
        const storageCandidates = getStorageNicCandidates();
        const storageNicsForNetworks = storageCandidates.slice(0, Math.max(0, storageNetworkCount));
        const storageVlans = getStorageVlans();

        // Helper to get custom subnet or fall back to default
        const getCustomSubnetOrDefault = (subnetIndex, defaultSubnet) => {
            if (Array.isArray(state.customStorageSubnets) && state.customStorageSubnets[subnetIndex]) {
                return state.customStorageSubnets[subnetIndex];
            }
            return defaultSubnet;
        };

        const getSubnetInfo = (subnetIndex, defaultThirdOctet) => {
            const defaultCidr = `10.0.${defaultThirdOctet}.0/24`;
            const cidr = getCustomSubnetOrDefault(subnetIndex, defaultCidr);
            return window.getIpv4SubnetInfo(cidr);
        };

        const storageNetworkList = (() => {
            const topology = window.getSwitchlessStorageTopology(state);
            if (topology && (nodeCount > 2 || state.storageAutoIp === 'disabled')) {
                return topology.storagePorts.map((port, storageIndex) => {
                    const vlanIndex = nodeCount === 2 ? storageIndex : 0;
                    const vlan = storageVlans[vlanIndex];
                    const storageAdapterIPInfo = Array.from({ length: nodeCount }, (_, nodeIndex) => {
                        const link = topology.links.find(candidate =>
                            (candidate.a.n === nodeIndex && candidate.a.p === storageIndex) ||
                            (candidate.b.n === nodeIndex && candidate.b.p === storageIndex));
                        const subnet = link ? getSubnetInfo(link.subnet - 1, link.subnet) : null;
                        const hostIndex = link && link.a.n === nodeIndex ? 0 : 1;
                        const address = subnet ? window.getStorageSubnetAddress(subnet.cidr, hostIndex, 2) : null;
                        return {
                            physicalNode: getNodeNameForArm(nodeIndex),
                            ipv4Address: address || `REPLACE_WITH_NODE_${nodeIndex + 1}_STORAGE_${storageIndex + 1}_IP`,
                            subnetMask: subnet ? subnet.subnetMask : 'REPLACE_WITH_STORAGE_SUBNET_MASK'
                        };
                    });
                    return {
                        name: `StorageNetwork${storageIndex + 1}`,
                        networkAdapterName: armAdapterNameForNic(port),
                        vlanId: vlan !== null && vlan !== undefined ? String(vlan) : `REPLACE_WITH_STORAGE_VLAN_${vlanIndex + 1}`,
                        storageAdapterIPInfo
                    };
                });
            }

            const list = [];
            if (storageNetworkCount <= 0) return list;

            // For switched storage with Auto IP disabled, include storageAdapterIPInfo with custom or default subnets
            const includeStorageAdapterIPInfo = state.storage === 'switched' && state.storageAutoIp === 'disabled';

            const buildStorageAdapterIPInfo = (subnetIndex) => {
                if (!includeStorageAdapterIPInfo) return undefined;
                const subnetInfo = getSubnetInfo(subnetIndex, subnetIndex + 1);
                const adapterInfo = [];
                for (let i = 0; i < nodeCount; i++) {
                    adapterInfo.push({
                        physicalNode: getNodeNameForArm(i),
                        ipv4Address: (subnetInfo && window.getStorageSubnetAddress(subnetInfo.cidr, i, nodeCount)) || `REPLACE_WITH_NODE_${i + 1}_STORAGE_IP`,
                        subnetMask: subnetInfo ? subnetInfo.subnetMask : 'REPLACE_WITH_STORAGE_SUBNET_MASK'
                    });
                }
                return adapterInfo;
            };

            // Build N storage networks dynamically (supports up to 8 per Network ATC)
            for (let idx = 0; idx < storageNetworkCount; idx++) {
                const nic = storageNicsForNetworks[idx];
                const vlan = storageVlans[idx];
                const network = {
                    name: `StorageNetwork${idx + 1}`,
                    networkAdapterName: nic ? armAdapterNameForNic(nic) : `REPLACE_WITH_STORAGE_ADAPTER_${idx + 1}`,
                    vlanId: (vlan !== null && vlan !== undefined) ? String(vlan) : `REPLACE_WITH_STORAGE_VLAN_${idx + 1}`
                };
                if (includeStorageAdapterIPInfo) {
                    network.storageAdapterIPInfo = buildStorageAdapterIPInfo(idx);
                }
                list.push(network);
            }
            return list;
        })();

        const intentGroups = getIntentNicGroups(state.intent, portCount);
        const intentList = (() => {
            // Build intent list from the same NIC-grouping logic used in the wizard.
            const out = [];
            const usedNames = new Set();

            // Ensure defaults exist for RDMA/jumbo VLAN overrides even if the user never opened the overrides UI.
            ensureIntentOverrideDefaults();

            const getStorageAdapterNamesForIntent = (groupNics) => {
                return (Array.isArray(groupNics) ? groupNics : []).map(armAdapterNameForNic);
            };

            const buildAdapterPropertyOverrides = (groupKey, groupNicNumbers) => {
                const ov = (state.intentOverrides && state.intentOverrides[groupKey]) ? state.intentOverrides[groupKey] : null;
                // Check if any NIC in this group had its RDMA manually changed at Step 07 (#187).
                const nicLevelManualRdma = Array.isArray(groupNicNumbers) && groupNicNumbers.some(n => {
                    const pc = state.portConfig && state.portConfig[n - 1];
                    return pc && pc.rdmaManual === true;
                });
                const touched = !!(nicLevelManualRdma || (ov && (
                    ov.__touchedAdapterProperty === true ||
                    (ov.__touched === true && ov.__touchedAdapterProperty === undefined && ov.__touchedVswitch === undefined && ov.__touchedVlan === undefined)
                )));

                const jumbo = ov && ov.jumboFrames ? String(ov.jumboFrames) : '';
                const rdmaMode = ov && ov.rdmaMode ? String(ov.rdmaMode) : '';
                const networkDirect = rdmaMode ? (rdmaMode === 'Disabled' ? 'Disabled' : 'Enabled') : '';
                const networkDirectTechnology = (rdmaMode && rdmaMode !== 'Disabled') ? rdmaMode : '';

                return {
                    touched,
                    overrides: {
                        jumboPacket: jumbo,
                        networkDirect: networkDirect,
                        networkDirectTechnology: networkDirectTechnology
                    }
                };
            };

            const buildVirtualSwitchConfigurationOverrides = (groupKey) => {
                const ov = (state.intentOverrides && state.intentOverrides[groupKey]) ? state.intentOverrides[groupKey] : null;
                const touched = !!(ov && ov.__touchedVswitch === true);
                const enableIov = ov && ov.enableIov ? String(ov.enableIov) : '';
                return {
                    touched,
                    overrides: {
                        enableIov,
                        loadBalancingAlgorithm: ''
                    }
                };
            };

            const buildQosPolicyOverrides = (groupKey) => {
                const ov = (state.intentOverrides && state.intentOverrides[groupKey]) ? state.intentOverrides[groupKey] : null;
                const touched = !!(ov && ov.__touchedQos === true);
                // DCB QoS values: priorityValue8021Action_SMB is Storage priority, priorityValue8021Action_Cluster is System priority
                const storagePriority = ov && ov.dcbStoragePriority ? String(ov.dcbStoragePriority) : '';
                const systemPriority = ov && ov.dcbSystemPriority ? String(ov.dcbSystemPriority) : '';
                const storageBandwidth = ov && ov.dcbStorageBandwidth ? String(ov.dcbStorageBandwidth) : '';
                return {
                    touched,
                    overrides: {
                        priorityValue8021Action_Cluster: systemPriority,
                        priorityValue8021Action_SMB: storagePriority,
                        bandwidthPercentage_SMB: storageBandwidth
                    }
                };
            };

            const baseGroups = (Array.isArray(intentGroups) ? intentGroups : []);

            if (baseGroups.length === 0) {
                // Fallback: preserve previous single-entry behavior.
                const adapters = [1, 2].filter(n => n <= portCount).map(armAdapterNameForNic);
                out.push({
                    name: 'Intent1',
                    trafficType: trafficTypeForIntent[state.intent] || ['Management', 'Compute', 'Storage'],
                    adapter: adapters.length ? adapters : ['REPLACE_WITH_ADAPTER_1', 'REPLACE_WITH_ADAPTER_2'],
                    overrideVirtualSwitchConfiguration: false,
                    virtualSwitchConfigurationOverrides: { enableIov: '', loadBalancingAlgorithm: '' },
                    overrideQosPolicy: false,
                    qosPolicyOverrides: { priorityValue8021Action_Cluster: '', priorityValue8021Action_SMB: '', bandwidthPercentage_SMB: '' },
                    overrideAdapterProperty: false,
                    adapterPropertyOverrides: { jumboPacket: '', networkDirect: '', networkDirectTechnology: '' }
                });
                return out;
            }

            baseGroups.forEach((g, idx) => {
                const baseKey = baseKeyForGroupKey(g.key);
                const niceName = baseKey === 'storage' ? 'Storage' :
                    baseKey === 'mgmt_compute' ? 'MgmtCompute' :
                        baseKey === 'compute_storage' ? 'ComputeStorage' :
                            baseKey === 'mgmt' ? 'Management' :
                                baseKey === 'compute' ? 'Compute' :
                                    baseKey === 'compute_1' ? 'Compute' :
                                        baseKey === 'compute_2' ? 'Compute' :
                                            baseKey === 'all' ? 'AllTraffic' : String(baseKey || 'Intent');

                let name = sanitizeIntentName(niceName);
                if (usedNames.has(name)) name = name + '_' + (idx + 1);
                usedNames.add(name);

                const adapters = (baseKey === 'storage')
                    ? getStorageAdapterNamesForIntent(g.nics)
                    : (Array.isArray(g.nics) ? g.nics : []).map(n => armAdapterNameForNic(n));

                const adapterOverrides = buildAdapterPropertyOverrides(g.key, g.nics);
                const vswitchOverrides = buildVirtualSwitchConfigurationOverrides(g.key);
                const qosOverrides = buildQosPolicyOverrides(g.key);

                out.push({
                    name,
                    trafficType: baseKey === 'storage' ? ['Storage'] : trafficTypeForGroupBaseKey(baseKey),
                    adapter: adapters.length ? adapters : ['REPLACE_WITH_ADAPTER_1', 'REPLACE_WITH_ADAPTER_2'],
                    overrideVirtualSwitchConfiguration: vswitchOverrides.touched,
                    virtualSwitchConfigurationOverrides: vswitchOverrides.overrides,
                    overrideQosPolicy: qosOverrides.touched,
                    qosPolicyOverrides: qosOverrides.overrides,
                    // Apply adapter properties only when the user explicitly changed overrides in the UI.
                    // (Defaults are still emitted but not enforced unless touched.)
                    overrideAdapterProperty: adapterOverrides.touched,
                    adapterPropertyOverrides: adapterOverrides.overrides
                });
            });

            return out;
        })();

        const physicalNodesSettings = Array.from({ length: nodeCount }, (_, i) => {
            const fromWizard = (Array.isArray(state.nodeSettings) && state.nodeSettings[i]) ? state.nodeSettings[i] : null;
            const name = getNodeNameForArm(i);
            const ipCidr = fromWizard && fromWizard.ipCidr ? String(fromWizard.ipCidr).trim() : '';
            const ip = isValidIpv4Cidr(ipCidr) ? extractIpFromCidr(ipCidr) : `REPLACE_WITH_NODE_${i + 1}_IP`;
            return { name, ipv4Address: ip };
        });

        // Cluster name carried from the Sizer (optional). Use it only when it
        // satisfies the failover-cluster naming rules (1–15 chars, letters/
        // numbers/hyphen, not all-numeric, no edge hyphen); otherwise keep the
        // REPLACE_WITH_CLUSTER_NAME placeholder.
        const clusterNameForArm = (function() {
            const n = (state.clusterName || '').trim();
            if (n.length < 1 || n.length > 15) return 'REPLACE_WITH_CLUSTER_NAME';
            if (!/^[A-Za-z0-9-]+$/.test(n)) return 'REPLACE_WITH_CLUSTER_NAME';
            if (/^[0-9]+$/.test(n)) return 'REPLACE_WITH_CLUSTER_NAME';
            if (n.charAt(0) === '-' || n.charAt(n.length - 1) === '-') return 'REPLACE_WITH_CLUSTER_NAME';
            return n;
        })();

        const parameters = (() => {
            // Disaggregated → create-cluster-san quickstart. Replaces storageNetworkList
            // with sanNetworkList (object, not array), drops enableStorageAutoIp
            // (no storage-network auto-IP concept on SAN), and adds the required
            // infraVolLunId + infraPerfLunId SAN LUN identifiers captured in Step 16.
            if (isDisaggregated) {
                const domainFqdnD = (state.activeDirectory === 'azure_ad' && state.adDomain)
                    ? state.adDomain
                    : 'REPLACE_WITH_DOMAIN_FQDN';

                // Derive the cluster-intent jumboPacket from user overrides. The
                // Disaggregated DA8 Overrides panel drives mgmt_compute (which
                // carries cluster heartbeat/CSV traffic on Disaggregated). Fall
                // back to 9014 — the SAN template's own default — if no override.
                const mgmtCompOv = (state.disaggIntentOverrides && state.disaggIntentOverrides.mgmt_compute) || {};
                const clusterJumbo = parseInt(mgmtCompOv.jumboFrames, 10);
                const jumboPacket = Number.isFinite(clusterJumbo) && clusterJumbo >= 1514 ? clusterJumbo : 9014;

                // Cluster VLAN mode (DA4): access → host untagged → ARM vlanId=0.
                // Trunk → host tags → ARM vlanId=<user-entered VLAN>. Paired
                // (both A and B always match — enforced by DA4 updateDisaggClusterVlanMode).
                const clusterMode = state.disaggClusterVlanMode || { cluster1: 'access', cluster2: 'access' };
                const disaggVlans = state.disaggVlans || {};
                const disaggSubnets = state.disaggSubnets || {};
                const cluster1VlanId = clusterMode.cluster1 === 'trunk' ? (disaggVlans.cluster1 || 0) : 0;
                const cluster2VlanId = clusterMode.cluster2 === 'trunk' ? (disaggVlans.cluster2 || 0) : 0;

                // One cluster adapterIPConfig entry per fabric (A, B). networkAdapterName
                // reads the user-entered custom port name from disaggNicNames when present,
                // otherwise a predictable default.
                const nicNames = state.disaggNicNames || {};
                const clusterAdapter1 = nicNames.cluster1 || 'PCIe1-NIC3';
                const clusterAdapter2 = nicNames.cluster2 || 'PCIe1-NIC4';
                // Cluster-network display names (DA4). Sanitize for ARM: strip
                // to alphanumeric + hyphen so the template accepts them as
                // adapterIPConfig[*].name. Fall back to the historic
                // "clusterNetwork-A/B" identifiers if sanitization empties the string.
                const clusterNames = state.disaggClusterNetworkNames || {};
                const sanitizeNetName = (s, fallback) => {
                    const cleaned = String(s || '').trim().replace(/\s+/g, '-').replace(/[^a-zA-Z0-9-]/g, '');
                    return cleaned || fallback;
                };
                const clusterName1 = sanitizeNetName(clusterNames.cluster1, 'clusterNetwork-A');
                const clusterName2 = sanitizeNetName(clusterNames.cluster2, 'clusterNetwork-B');
                const sanNetworkList = {
                    clusterNetworkConfig: {
                        adapterProperties: {
                            // DA5 defaults — see plan Phase 3 item D (read-only pass-through).
                            // 20% = Priority-3 SMB/CSV ETS bucket; 7 = Cluster Heartbeat PFC; 3 = SMB/CSV.
                            bandwidthPercentageSmb: 20,
                            jumboPacket: jumboPacket,
                            priorityValue8021ActionCluster: 7,
                            priorityValue8021ActionSmb: 3
                        },
                        adapterIPConfig: [
                            {
                                name: clusterName1,
                                networkAdapterName: clusterAdapter1,
                                vlanId: cluster1VlanId,
                                addressPrefix: disaggSubnets.cluster1 || 'REPLACE_WITH_CLUSTER_A_CIDR'
                            },
                            {
                                name: clusterName2,
                                networkAdapterName: clusterAdapter2,
                                vlanId: cluster2VlanId,
                                addressPrefix: disaggSubnets.cluster2 || 'REPLACE_WITH_CLUSTER_B_CIDR'
                            }
                        ]
                    }
                };

                // intentList for Disaggregated: the only host-teamed intent is
                // Management+Compute (OCP SET team). Cluster NICs flow to sanNetworkList,
                // not intentList. Storage/Backup live on separate fabric (FC or dedicated iSCSI).
                // Port keys in `disaggIntentMapping` are of the form `ocp_p1`, `ocp_p2`,
                // `pcie1_p1`, etc. `disaggNicNames` is keyed by `ocp1`/`ocp2`/`cluster1`/
                // `cluster2`/`bmc`. Translate via a small map so the adapter list is
                // the user-visible custom name (e.g. "OCP-NIC1") rather than the
                // internal port key.
                const portToNicKey = {
                    ocp_p1: 'ocp1',
                    ocp_p2: 'ocp2',
                    pcie1_p1: 'cluster1',
                    pcie1_p2: 'cluster2'
                };
                const mgmtAdapters = Array.isArray(state.disaggIntentMapping && state.disaggIntentMapping.mgmt_compute)
                    ? state.disaggIntentMapping.mgmt_compute.map((p) => nicNames[portToNicKey[p]] || p)
                    : ['OCP-NIC1', 'OCP-NIC2'];
                const sanIntentList = [{
                    name: 'MgmtCompute',
                    trafficType: ['Management', 'Compute'],
                    adapter: mgmtAdapters,
                    overrideVirtualSwitchConfiguration: false,
                    virtualSwitchConfigurationOverrides: { enableIov: '', loadBalancingAlgorithm: '' },
                    overrideQosPolicy: false,
                    qosPolicyOverrides: { priorityValue8021Action_Cluster: '', priorityValue8021Action_SMB: '', bandwidthPercentage_SMB: '' },
                    overrideAdapterProperty: true,
                    adapterPropertyOverrides: {
                        jumboPacket: String(jumboPacket),
                        networkDirect: 'Disabled',
                        networkDirectTechnology: ''
                    }
                }];

                return {
                    deploymentMode: { value: 'Validate' },

                    keyVaultName: { value: 'REPLACE_WITH_KEYVAULT_NAME' },
                    createNewKeyVault: { value: true },
                    softDeleteRetentionDays: { value: 30 },
                    diagnosticStorageAccountName: { value: 'REPLACE_WITH_DIAGNOSTIC_STORAGE_ACCOUNT' },
                    logsRetentionInDays: { value: 30 },
                    storageAccountType: { value: 'Standard_LRS' },

                    clusterName: { value: 'REPLACE_WITH_CLUSTER_NAME' },
                    location: { value: location },
                    tenantId: { value: '' },

                    witnessType: { value: witnessType },
                    clusterWitnessStorageAccountName: { value: witnessType === 'Cloud' ? 'REPLACE_WITH_WITNESS_STORAGE_ACCOUNT' : '' },

                    localAdminUserName: { value: 'REPLACE_WITH_LOCAL_ADMIN_USERNAME' },
                    localAdminPassword: { value: null },

                    AzureStackLCMAdminUsername: { value: 'REPLACE_WITH_LCM_USERNAME' },
                    // SAN template uses single-'s' `AzureStackLCMAdminPassword`, same as commercial create-cluster.
                    AzureStackLCMAdminPassword: { value: null },

                    hciResourceProviderObjectID: { value: '' },
                    arcNodeResourceIds: { value: arcNodeResourceIds },

                    domainFqdn: { value: domainFqdnD },
                    namingPrefix: { value: 'hci' },
                    adouPath: { value: (state.activeDirectory === 'azure_ad' && state.adOuPath) ? state.adOuPath : '' },

                    securityLevel: { value: state.securityConfiguration === 'customized' ? 'Customized' : 'Recommended' },
                    driftControlEnforced: { value: state.securitySettings?.driftControlEnforced ?? true },
                    credentialGuardEnforced: { value: state.securitySettings?.credentialGuardEnforced ?? true },
                    smbSigningEnforced: { value: state.securitySettings?.smbSigningEnforced ?? true },
                    smbClusterEncryption: { value: state.securitySettings?.smbClusterEncryption ?? true },
                    bitlockerBootVolume: { value: state.securitySettings?.bitlockerBootVolume ?? true },
                    bitlockerDataVolumes: { value: state.securitySettings?.bitlockerDataVolumes ?? true },
                    wdacEnforced: { value: state.securitySettings?.wdacEnforced ?? true },

                    streamingDataClient: { value: true },
                    euLocation: { value: false },
                    episodicDataUpload: { value: true },

                    // SAN-specific: always InfraOnly (Step 16 auto-lock), plus the two LUN IDs.
                    configurationMode: { value: state.storagePoolConfiguration || 'InfraOnly' },
                    infraVolLunId: { value: state.infraVolLunId || '' },
                    infraPerfLunId: { value: state.infraPerfLunId || '' },

                    subnetMask: { value: subnetMask },
                    defaultGateway: { value: useDhcp ? '' : (state.infraGateway || 'REPLACE_WITH_DEFAULT_GATEWAY') },
                    startingIPAddress: { value: startIp },
                    endingIPAddress: { value: endIp },
                    dnsServers: { value: useDhcp ? [''] : dnsServers },
                    useDhcp: { value: useDhcp },

                    physicalNodesSettings: { value: physicalNodesSettings },

                    // Disaggregated is always switched leaf-spine; never switchless.
                    networkingType: { value: 'switchedMultiServerDeployment' },
                    // 'custom' — Disaggregated uses a custom NIC layout (OCP SET team +
                    // standalone cluster + standalone storage/backup), which maps to
                    // the 'custom' networkingPattern in the SAN template.
                    networkingPattern: { value: 'custom' },
                    intentList: { value: sanIntentList },
                    // REPLACED: storageNetworkList (HCI) → sanNetworkList (SAN)
                    sanNetworkList: { value: sanNetworkList },
                    storageConnectivitySwitchless: { value: false },
                    // INTENTIONALLY OMITTED: enableStorageAutoIp — not a SAN-template param.

                    customLocation: { value: '' },

                    sbeVersion: { value: '' },
                    sbeFamily: { value: '' },
                    sbePublisher: { value: '' },
                    sbeManifestSource: { value: '' },
                    sbeManifestCreationDate: { value: '' },
                    partnerProperties: { value: [] },
                    partnerCredentiallist: { value: [] }
                };
            }

            // ADLess external DNS template: different parameter surface vs the create-cluster quickstarts.
            if (isAdlessExternalDns) {
                const identityProvider = 'LocalIdentity';
                const dnsZoneName = state.localDnsZone ? String(state.localDnsZone).trim() : 'REPLACE_WITH_DNS_ZONE_NAME';
                const hasDnsServers = Array.isArray(dnsServers) && dnsServers.filter(s => s && String(s).trim()).length > 0;

                // Map the new UI toggle:
                // - Yes (existing DNS service): use provided DNS servers directly.
                // - No: fall back to forwarder-based config (requires DNS forwarder values).
                const dnsServerConfig = (state.dnsServiceExisting === false) ? 'UseForwarder' : 'UseDnsServer';

                const forwarders = (dnsServerConfig === 'UseForwarder')
                    ? (useDhcp
                        ? ['REPLACE_WITH_DNS_FORWARDER_1']
                        : (hasDnsServers ? dnsServers : ['REPLACE_WITH_DNS_FORWARDER_1']))
                    : [];

                return {
                    deploymentMode: { value: 'Validate' },

                    keyVaultName: { value: 'REPLACE_WITH_KEYVAULT_NAME' },
                    createNewKeyVault: { value: true },
                    softDeleteRetentionDays: { value: 30 },
                    diagnosticStorageAccountName: { value: 'REPLACE_WITH_DIAGNOSTIC_STORAGE_ACCOUNT' },
                    logsRetentionInDays: { value: 30 },
                    storageAccountType: { value: 'Standard_LRS' },

                    clusterName: { value: 'REPLACE_WITH_CLUSTER_NAME' },
                    location: { value: location },
                    tenantId: { value: '' },

                    witnessType: { value: witnessType },
                    clusterWitnessStorageAccountName: { value: witnessType === 'Cloud' ? 'REPLACE_WITH_WITNESS_STORAGE_ACCOUNT' : '' },

                    localAdminUserName: { value: 'REPLACE_WITH_LOCAL_ADMIN_USERNAME' },
                    localAdminPassword: { value: null },

                    hciResourceProviderObjectID: { value: '' },
                    arcNodeResourceIds: { value: arcNodeResourceIds },

                    namingPrefix: { value: 'hci' },
                    identityProvider: { value: identityProvider },

                    securityLevel: { value: 'Recommended' },
                    driftControlEnforced: { value: true },
                    credentialGuardEnforced: { value: true },
                    smbSigningEnforced: { value: true },
                    smbClusterEncryption: { value: false },
                    bitlockerBootVolume: { value: true },
                    bitlockerDataVolumes: { value: true },
                    wdacEnforced: { value: true },

                    streamingDataClient: { value: true },
                    euLocation: { value: false },
                    episodicDataUpload: { value: true },

                    configurationMode: { value: state.storagePoolConfiguration || 'Express' },

                    subnetMask: { value: subnetMask },
                    defaultGateway: { value: useDhcp ? '' : (state.infraGateway || 'REPLACE_WITH_DEFAULT_GATEWAY') },
                    startingIPAddress: { value: startIp },
                    endingIPAddress: { value: endIp },
                    dnsServers: { value: useDhcp ? [''] : dnsServers },
                    useDhcp: { value: useDhcp },

                    dnsServerConfig: { value: dnsServerConfig },
                    dnsZones: {
                        value: [
                            {
                                dnsZoneName: dnsZoneName,
                                dnsForwarder: forwarders
                            }
                        ]
                    },

                    physicalNodesSettings: { value: physicalNodesSettings },

                    networkingType: { value: networkingType },
                    networkingPattern: { value: intentToNetworkingPattern[state.intent] || 'hyperConverged' },
                    intentList: { value: intentList },
                    storageNetworkList: { value: storageNetworkList },
                    storageConnectivitySwitchless: { value: state.storage === 'switchless' },
                    enableStorageAutoIp: { value: state.storageAutoIp === 'enabled' },

                    customLocation: { value: '' },

                    sbeVersion: { value: '' },
                    sbeFamily: { value: '' },
                    sbePublisher: { value: '' },
                    sbeManifestSource: { value: '' },
                    sbeManifestCreationDate: { value: '' },
                    partnerProperties: { value: [] },
                    partnerCredentiallist: { value: [] }
                };
            }

            // Default: Align with the create-cluster quickstart sample azuredeploy.parameters.json.
            const domainFqdn = (state.activeDirectory === 'azure_ad' && state.adDomain)
                ? state.adDomain
                : 'REPLACE_WITH_DOMAIN_FQDN';

            const base = {
                deploymentMode: { value: 'Validate' },

                keyVaultName: { value: 'REPLACE_WITH_KEYVAULT_NAME' },
                createNewKeyVault: { value: true },
                softDeleteRetentionDays: { value: 30 },
                diagnosticStorageAccountName: { value: 'REPLACE_WITH_DIAGNOSTIC_STORAGE_ACCOUNT' },
                logsRetentionInDays: { value: 30 },
                storageAccountType: { value: 'Standard_LRS' },

                clusterName: { value: 'REPLACE_WITH_CLUSTER_NAME' },
                location: { value: location },
                tenantId: { value: '' },

                witnessType: { value: witnessType },
                clusterWitnessStorageAccountName: { value: witnessType === 'Cloud' ? 'REPLACE_WITH_WITNESS_STORAGE_ACCOUNT' : '' },

                localAdminUserName: { value: 'REPLACE_WITH_LOCAL_ADMIN_USERNAME' },
                localAdminPassword: { value: null },

                AzureStackLCMAdminUsername: { value: 'REPLACE_WITH_LCM_USERNAME' },

                hciResourceProviderObjectID: { value: '' },
                arcNodeResourceIds: { value: arcNodeResourceIds },

                domainFqdn: { value: domainFqdn },
                namingPrefix: { value: 'hci' },
                adouPath: { value: (state.activeDirectory === 'azure_ad' && state.adOuPath) ? state.adOuPath : '' },
                adfsServerName: { value: (state.scenario === 'disconnected' && state.adfsServerName) ? state.adfsServerName : '' },

                securityLevel: { value: state.securityConfiguration === 'customized' ? 'Customized' : 'Recommended' },
                driftControlEnforced: { value: state.securitySettings?.driftControlEnforced ?? true },
                credentialGuardEnforced: { value: state.securitySettings?.credentialGuardEnforced ?? true },
                smbSigningEnforced: { value: state.securitySettings?.smbSigningEnforced ?? true },
                smbClusterEncryption: { value: state.securitySettings?.smbClusterEncryption ?? true },
                bitlockerBootVolume: { value: state.securitySettings?.bitlockerBootVolume ?? true },
                bitlockerDataVolumes: { value: state.securitySettings?.bitlockerDataVolumes ?? true },
                wdacEnforced: { value: state.securitySettings?.wdacEnforced ?? true },

                streamingDataClient: { value: true },
                euLocation: { value: false },
                episodicDataUpload: { value: true },

                configurationMode: { value: state.storagePoolConfiguration || 'Express' },

                subnetMask: { value: subnetMask },
                defaultGateway: { value: useDhcp ? '' : (state.infraGateway || 'REPLACE_WITH_DEFAULT_GATEWAY') },
                startingIPAddress: { value: startIp },
                endingIPAddress: { value: endIp },
                dnsServers: { value: useDhcp ? [''] : dnsServers },
                useDhcp: { value: useDhcp },

                physicalNodesSettings: { value: physicalNodesSettings },

                networkingType: { value: networkingType },
                networkingPattern: { value: intentToNetworkingPattern[state.intent] || 'hyperConverged' },
                intentList: { value: intentList },
                storageNetworkList: { value: storageNetworkList },
                storageConnectivitySwitchless: { value: state.storage === 'switchless' },
                enableStorageAutoIp: { value: state.storageAutoIp === 'enabled' },

                customLocation: { value: '' },

                sbeVersion: { value: '' },
                sbeFamily: { value: '' },
                sbePublisher: { value: '' },
                sbeManifestSource: { value: '' },
                sbeManifestCreationDate: { value: '' },
                partnerProperties: { value: [] },
                partnerCredentiallist: { value: [] }
            };

            // Apply the correct LCM password parameter key based on the selected reference template.
            // - Commercial create-cluster: AzureStackLCMAdminPassword
            // - US Gov create-cluster-for-usgov: AzureStackLCMAdminPasssword (note the triple 's')
            // - Rack-Aware create-cluster-rac-enabled: AzureStackLCMAdminPasssword
            const lcmPasswordParamName = (isUsGovCloud || isRackAware) ? 'AzureStackLCMAdminPasssword' : 'AzureStackLCMAdminPassword';
            base[lcmPasswordParamName] = { value: null };

            // Rack-Aware quickstart template expects these additional parameters.
            if (isRackAware) {
                base.clusterPattern = { value: 'RackAware' };
                // create-cluster-rac-enabled expects:
                // localAvailabilityZones.value = [{ localAvailabilityZoneName: 'ZoneA', nodes: ['node1'] }, ...]
                const z = state.rackAwareZones;
                const zone1Name = (z && z.zone1Name) ? String(z.zone1Name).trim() : '';
                const zone2Name = (z && z.zone2Name) ? String(z.zone2Name).trim() : '';
                const assignments = (z && z.assignments && typeof z.assignments === 'object') ? z.assignments : null;

                const nodeNames = Array.from({ length: nodeCount }, (_, i) => getNodeNameForArm(i));
                const nodesForZone = (zoneNumber) => {
                    const out = [];
                    for (let nodeIndex0 = 0; nodeIndex0 < nodeCount; nodeIndex0++) {
                        const nodeId1 = String(nodeIndex0 + 1);
                        const assignedZone = assignments ? Number(assignments[nodeId1]) : null;
                        if (assignedZone === zoneNumber) out.push(nodeNames[nodeIndex0] || `node${nodeIndex0 + 1}`);
                    }
                    return out;
                };

                const zone1Nodes = nodesForZone(1);
                const zone2Nodes = nodesForZone(2);

                // If any nodes are unassigned (shouldn't happen due to UI enforcement), distribute them deterministically.
                const assignedSet = new Set([...zone1Nodes, ...zone2Nodes]);
                const unassigned = nodeNames.filter(n => n && !assignedSet.has(n));
                unassigned.forEach((n) => {
                    if (zone1Nodes.length <= zone2Nodes.length) zone1Nodes.push(n);
                    else zone2Nodes.push(n);
                });

                base.localAvailabilityZones = {
                    value: [
                        {
                            localAvailabilityZoneName: zone1Name || 'ZoneA',
                            nodes: zone1Nodes.length ? zone1Nodes : ['REPLACE_WITH_ZONEA_NODE_1']
                        },
                        {
                            localAvailabilityZoneName: zone2Name || 'ZoneB',
                            nodes: zone2Nodes.length ? zone2Nodes : ['REPLACE_WITH_ZONEB_NODE_1']
                        }
                    ]
                };
            }

            return base;
        })();

        // Apply the carried cluster name to whichever template branch was built
        // (each branch seeds clusterName with the REPLACE_WITH_CLUSTER_NAME
        // placeholder; override it when a valid name came through from the Sizer).
        if (clusterNameForArm !== 'REPLACE_WITH_CLUSTER_NAME') {
            parameters.clusterName.value = clusterNameForArm;
        }

        const file = {
            $schema: 'https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#',
            contentVersion: '1.0.0.0',
            parameters
        };

        const payload = {
            generatedAt: new Date().toISOString(),
            version: '1.0',
            cloud: state.region || '',
            scenario: state.scenario || '',
            // Architecture is surfaced so arm.html can gate Disaggregated-specific
            // prerequisites banners (SAN zoning, LUN pre-provisioning) without
            // inspecting param shape.
            architecture: state.architecture || 'hyperconverged',
            referenceTemplate: referenceTemplate,
            readiness: readiness,
            parametersFile: file
        };

        // Prefer localStorage but also include a URL hash fallback for file:// previews.
        try {
            localStorage.setItem('azloc_arm_payload', JSON.stringify(payload));
        } catch (e) {
            // ignore
        }

        let hash = '';
        try {
            hash = '#data=' + encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(payload)))));
        } catch (e) {
            hash = '';
        }

        // Track form completion for ARM deployment files
        trackFormCompletion('armDeployment');

        window.open('arm/arm.html' + hash, '_blank');
    } catch (err) {
        reportUiError(err, 'generateArmParameters');
    }
}

function generateReport() {
    try {
        const readiness = getReportReadiness();
        if (!readiness.ready) {
            const msg = 'Complete these items before generating the report:\n\n- ' + readiness.missing.join('\n- ');
            alert(msg);
            return;
        }

        const payload = {
            generatedAt: new Date().toISOString(),
            version: '1.0',
            state: JSON.parse(JSON.stringify(state))
        };

        // Prefer localStorage but also include a URL hash fallback for file:// previews.
        try {
            localStorage.setItem('azloc_report_payload', JSON.stringify(payload));
        } catch (e) {
            // ignore
        }

        let hash = '';
        try {
            hash = '#data=' + encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(payload)))));
        } catch (e) {
            hash = '';
        }

        // Track form completion for design document
        trackFormCompletion('designDocument');

        window.open('report/report.html' + hash, '_blank');
    } catch (err) {
        reportUiError(err, 'generateReport');
    }
}

function selectOption(category, value) {
    if (category === 'witnessType') {
        if (value === 'Disk' && state.architecture !== 'disaggregated') return;
        if (state.daRackAware && value !== 'Disk') return;
        if (value === 'NoWitness' && isWitnessTypeLocked()) return;
    }
    if (category === 'witnessType' && value === 'Cloud' && state.scenario === 'disconnected') {
        return;
    }
    if (category === 'outbound' && value === 'private' && !isPrivatePathAvailableForRegion(state.region)) {
        showToast('Private Path requires Arc Gateway, which is unavailable for the selected Azure cloud.', 'warning');
        return;
    }

    // Special handling for Microsoft 365 Local - stop workflow and show documentation
    if (category === 'scenario' && value === 'm365local') {
        // Hide Multi-Rack message when switching to Microsoft 365 Local
        const rackScaleMsg = document.getElementById('rackscale-message');
        if (rackScaleMsg) {
            rackScaleMsg.classList.add('hidden');
            rackScaleMsg.classList.remove('visible');
        }
        showM365LocalInfo();
        return;
    }

    // Hide Microsoft 365 Local message when switching to another scenario option
    if (category === 'scenario' && value !== 'm365local') {
        const m365Msg = document.getElementById('m365local-message');
        if (m365Msg) {
            m365Msg.classList.add('hidden');
            m365Msg.classList.remove('visible');
        }
    }

    // Hide Multi-Rack message when switching to another scenario option
    if (category === 'scenario' && value !== 'rackscale') {
        const rackScaleMsg = document.getElementById('rackscale-message');
        if (rackScaleMsg) {
            rackScaleMsg.classList.add('hidden');
            rackScaleMsg.classList.remove('visible');
        }
    }

    if (category === 'nodes') {
        const chip = document.querySelector(`.node-chip[onclick*="'${value}'"]`);
        if (chip && chip.classList.contains('disabled')) return;
        state.nodes = value;
        state.ports = null; state.storage = null; state.intent = null; state.outbound = null; state.arc = null; state.proxy = null; state.ip = null; state.customIntents = {}; state.adapterMapping = {}; state.adapterMappingConfirmed = false; state.adapterMappingSelection = null;
        state.switchlessLinkMode = null;
        state.rackAwareZones = null;
        state.rackAwareZonesConfirmed = false;
        state.rackAwareZoneSwapSelection = null;
        state.rackAwareTorsPerRoom = null;
        state.rackAwareTorArchitecture = null;
        state.nodeSettings = [];
    } else {
        // data-value is not globally unique across the page.
        // Find the option-card that matches BOTH the category and the value.
        const catCandidates = Array.from(document.querySelectorAll(`.option-card[onclick*="selectOption('${category}'"]`));
        const v = (value == null ? '' : String(value));
        const card = catCandidates.find(c => String(c.getAttribute('data-value') || '') === v) || null;

        // Special override: Allow Custom intent for single-node clusters with 4+ ports
        const isSingleNodeCustomOverride = (
            category === 'intent' &&
            value === 'custom' &&
            state.nodes === '1' &&
            state.ports &&
            parseInt(state.ports, 10) >= 4
        );

        if (card && card.classList && card.classList.contains('disabled') && !isSingleNodeCustomOverride) {
            return;
        }
        state[category] = value;
    }

    // Reset chains
    if (category === 'scenario' || category === 'architecture') {
        state.daRackAware = false;
        state.daIscsiAuth = null;
        state.daIscsiNodes = [];
        state.diskWitnessLunId = null;
        if (state.witnessType === 'Disk') state.witnessType = null;
    }
    if (category === 'scenario') {
        state.scenario = value;
        if (value === 'disconnected' && state.witnessType === 'Cloud') state.witnessType = null;
        state.architecture = null; // Reset architecture when scenario changes
        state.region = null;
        state.localInstanceRegion = null;
        state.scale = null;
        state.nodes = null;
        state.nodeSettings = [];
        state.ports = null;
        state.storage = null;
        state.switchlessLinkMode = null;
        state.rackAwareZones = null;
        state.rackAwareZonesConfirmed = false;
        state.rackAwareZoneSwapSelection = null;
        state.rackAwareTorsPerRoom = null;
        state.rackAwareTorArchitecture = null;
        state.intent = null;
        state.customIntentConfirmed = false; state.adapterMapping = {}; state.adapterMappingConfirmed = false;
        state.outbound = null;
        state.arc = null;
        state.proxy = null;
        state.ip = null;
        state.infra = null;
        state.infraCidr = null;
        state.infraCidrAuto = true;
        state.infraGateway = null;
        state.infraGatewayManual = false;
        state.infraPoolManual = false;
        state.infraPoolEndAuto = false;
        state.arbReservedRangeMode = null; state.proxyServerIp = null;
        state.infraVlan = null;
        state.infraVlanId = null;
        state.storageAutoIp = null;
        state.customIntents = {}; state.adapterMapping = {}; state.adapterMappingConfirmed = false; state.adapterMappingSelection = null;
        // Reset disaggregated state
        state.disaggStorageType = null;
        state.disaggBackupEnabled = false;
        state.disaggPortCount = null;
        state.disaggRackCount = null;
        state.disaggNodesPerRack = null;
        state.disaggSpineCount = null;
        state.disaggMgmtVlanMode = 'access';
        state.disaggClusterVlanMode = { cluster1: 'access', cluster2: 'access' };
        state.disaggClusterNetworkNames = { cluster1: 'Cluster Network 1', cluster2: 'Cluster Network 2' };
        state.disaggQosCustomized = false;
    } else if (category === 'architecture') {
        state.architecture = value;
        // Management cluster is always HCI — clear if switching to disaggregated
        if (value === 'disaggregated' && state.clusterRole === 'management') {
            state.clusterRole = null;
        }
        // Reset downstream state when architecture changes
        state.region = null;
        state.localInstanceRegion = null;
        state.scale = null;
        state.nodes = null;
        state.nodeSettings = [];
        state.ports = null;
        state.storage = null;
        state.intent = null;
        state.outbound = null;
        state.arc = null;
        state.proxy = null;
        state.privateEndpoints = null;
        state.privateEndpointsList = [];
        state.disaggStorageType = null;
        state.disaggBackupEnabled = false;
        state.disaggPortCount = null;
        state.disaggRackCount = null;
        state.disaggNodesPerRack = null;
        state.disaggSpineCount = null;
        state.disaggMgmtVlanMode = 'access';
        state.disaggClusterVlanMode = { cluster1: 'access', cluster2: 'access' };
        state.disaggClusterNetworkNames = { cluster1: 'Cluster Network 1', cluster2: 'Cluster Network 2' };
        state.disaggQosCustomized = false;
        // Storage pool configuration + SAN LUN IDs are architecture-scoped.
        // Disaggregated (create-cluster-san) mandates InfraOnly; HCI lets the
        // user pick Express / InfraOnly / KeepStorage at Step 16.
        state.infraVolLunId = null;
        state.infraPerfLunId = null;
        state.witnessType = null;
        if (value === 'disaggregated') {
            state.storagePoolConfiguration = 'InfraOnly';
        } else {
            state.storagePoolConfiguration = null;
        }
    } else if (category === 'region') {
        state.region = value;
        state.localInstanceRegion = null;
        state.scale = null;
        if (state.architecture !== 'disaggregated') {
            state.nodes = null;
            state.nodeSettings = [];
        }
        state.ports = null;
        state.storage = null;
        state.switchlessLinkMode = null;
        state.rackAwareZones = null;
        state.rackAwareZonesConfirmed = false;
        state.rackAwareZoneSwapSelection = null;
        state.rackAwareTorsPerRoom = null;
        state.rackAwareTorArchitecture = null;
        state.intent = null;
        state.customIntentConfirmed = false; state.adapterMapping = {}; state.adapterMappingConfirmed = false;
        state.outbound = null;
        state.arc = null;
        state.proxy = null;
        state.ip = null;
        state.infra = null;
        state.infraCidr = null;
        state.infraCidrAuto = true;
        state.infraGateway = null;
        state.infraGatewayManual = false;
        state.infraPoolManual = false;
        state.infraPoolEndAuto = false;
        state.arbReservedRangeMode = null; state.proxyServerIp = null;
        state.infraVlan = null;
        state.infraVlanId = null;
        state.storageAutoIp = null;
        state.customIntents = {}; state.adapterMapping = {}; state.adapterMappingConfirmed = false; state.adapterMappingSelection = null;
    } else if (category === 'localInstanceRegion') {
        state.localInstanceRegion = value;
        state.scale = null;
        if (state.architecture !== 'disaggregated') {
            state.nodes = null;
            state.nodeSettings = [];
        }
        state.ports = null;
        state.storage = null;
        state.switchlessLinkMode = null;
        state.rackAwareZones = null;
        state.rackAwareZonesConfirmed = false;
        state.rackAwareZoneSwapSelection = null;
        state.rackAwareTorsPerRoom = null;
        state.rackAwareTorArchitecture = null;
        state.intent = null;
        state.customIntentConfirmed = false; state.adapterMapping = {}; state.adapterMappingConfirmed = false;
        state.outbound = null;
        state.arc = null;
        state.proxy = null;
        state.ip = null;
        state.infra = null;
        state.infraCidr = null;
        state.infraCidrAuto = true;
        state.infraGateway = null;
        state.infraGatewayManual = false;
        state.infraPoolManual = false;
        state.infraPoolEndAuto = false;
        state.arbReservedRangeMode = null; state.proxyServerIp = null;
        state.infraVlan = null;
        state.infraVlanId = null;
        state.storageAutoIp = null;
        state.customIntents = {}; state.adapterMapping = {}; state.adapterMappingConfirmed = false; state.adapterMappingSelection = null;
    } else if (category === 'scale') {
        state.nodes = null; state.ports = null; state.storage = null; state.intent = null; state.customIntentConfirmed = false; state.storageAutoIp = null; state.outbound = null; state.arc = null; state.proxy = null; state.ip = null; state.infraVlan = null; state.infraVlanId = null;
        state.switchlessLinkMode = null;
        state.rackAwareZones = null;
        state.rackAwareZonesConfirmed = false;
        state.rackAwareZoneSwapSelection = null;
        state.rackAwareTorsPerRoom = null;
        state.rackAwareTorArchitecture = null;
        state.nodeSettings = [];
        updateWitnessType();
    } else if (category === 'nodes') {
        state.storage = null; state.ports = null; state.intent = null; state.customIntentConfirmed = false; state.storageAutoIp = null; state.outbound = null; state.arc = null; state.proxy = null; state.ip = null; state.infraVlan = null; state.infraVlanId = null;
        state.switchlessLinkMode = null;
        state.rackAwareZones = null;
        state.rackAwareZonesConfirmed = false;
        state.rackAwareZoneSwapSelection = null;
        state.rackAwareTorsPerRoom = null;
        state.rackAwareTorArchitecture = null;
        state.nodeSettings = [];
        updateWitnessType();
    } else if (category === 'witnessType') {
        if (value !== 'Disk') state.diskWitnessLunId = null;
    } else if (category === 'storage') {
        state.ports = null; state.intent = null; state.customIntentConfirmed = false; state.storageAutoIp = null; state.infraVlan = null; state.infraVlanId = null;
        state.customStorageSubnets = []; state.customStorageSubnetsConfirmed = false;
        state.switchlessLinkMode = null;
        state.torSwitchCount = null; // Reset ToR switch selection when changing storage type
        // Storage choice should not invalidate Rack Aware zone placement or ToR architecture.
        // (Rack Aware is a scale/topology decision; users expect ToR selections to persist
        // when moving to Step 06 and beyond.)
    } else if (category === 'torSwitchCount') {
        // ToR switch selection (single/dual) - only used for diagram generation
        state.torSwitchCount = value;
    } else if (category === 'switchlessLinkMode') {
        // Changing link mode changes the physical wiring requirements; force the user
        // to re-pick ports and downstream intent mappings.
        state.ports = null;
        state.intent = null;
        state.customIntentConfirmed = false;
        state.storageAutoIp = null;
        state.customStorageSubnets = []; state.customStorageSubnetsConfirmed = false;
        try { state.portConfig = null; state.portConfigConfirmed = false; } catch (e) { /* ignore */ }
    } else if (category === 'rackAwareTorsPerRoom') {
        state.rackAwareTorsPerRoom = value;
        state.rackAwareTorArchitecture = null;
    } else if (category === 'ports') {
        state.storagePoolConfiguration = null;
        state.intent = null;
        state.customIntentConfirmed = false;
        state.customIntents = {}; state.adapterMapping = {}; state.adapterMappingConfirmed = false; state.adapterMappingSelection = null;
        state.intentOverrides = {};
        state.storageAutoIp = null;
        state.customStorageSubnets = []; state.customStorageSubnetsConfirmed = false;
        state.infraVlan = null;
        state.infraVlanId = null;
    } else if (category === 'storagePoolConfiguration') {
        // Disaggregated (create-cluster-san) only supports InfraOnly — ignore
        // any attempt to pick Express or KeepStorage. The Step 16 cards for
        // those options are visually locked when architecture is disaggregated,
        // but this guard protects against programmatic calls (tests, imports).
        // Note: the generic dispatch at the top of selectOption() has already
        // stored `value` into state[category]; force it back to InfraOnly here
        // and fall through to updateUI() at the end of the function so the
        // InfraOnly card gets its `.selected` class refreshed.
        if (state.architecture === 'disaggregated' && value !== 'InfraOnly') {
            state.storagePoolConfiguration = 'InfraOnly';
        } else {
            state.storagePoolConfiguration = value;
            // Clear SAN LUN IDs when moving away from InfraOnly — they only apply
            // there and stale values could otherwise confuse the generator.
            if (value !== 'InfraOnly') {
                state.infraVolLunId = null;
                state.infraPerfLunId = null;
            }
        }
    } else if (category === 'intent') {
        state.intent = value;
        state.customIntentConfirmed = false;
        state.adapterMapping = {};
        state.adapterMappingConfirmed = false;
        state.adapterMappingSelection = null;
        state.overridesConfirmed = false;
        state.storageAutoIp = null;
    } else if (category === 'outbound') {
        state.arc = null; state.proxy = null; state.proxyServerIp = null; state.ip = null; state.storageAutoIp = null; state.infraVlan = null; state.infraVlanId = null;
        state.nodeSettings = [];

        // For disconnected scenarios, Arc Gateway must be disabled (no_arc)
        if (state.scenario === 'disconnected') {
            state.arc = 'no_arc';
        }

        // For private path (ExpressRoute), Arc Gateway and Proxy are REQUIRED
        if (value === 'private') {
            state.arc = 'arc_gateway';
            state.proxy = 'proxy';
        }

        // Update UI labels for Arc Gateway and Proxy based on outbound selection
        updateConnectivityLabels(value);
    } else if (category === 'arc') {
        state.proxy = null; state.privateEndpoints = null; state.privateEndpointsList = [];
    } else if (category === 'proxy') {
        state.privateEndpoints = null; state.privateEndpointsList = [];
        // Reset PE checkboxes UI
        document.querySelectorAll('input[name="pe-service"]').forEach(cb => cb.checked = false);
    } else if (category === 'ip') {
        state.infra = null; state.infraCidr = null; state.infraCidrAuto = true; state.infraGateway = null; state.infraGatewayManual = false; state.infraPoolManual = false; state.infraPoolEndAuto = false; state.arbReservedRangeMode = null; state.proxyServerIp = null; state.infraVlan = 'default'; state.infraVlanId = null;
        state.nodeSettings = [];
    } else if (category === 'infraVlan') {
        state.infraVlan = value;
        if (value !== 'custom') {
            state.infraVlanId = null;
        }

        applyInfraVlanVisibility();
    } else if (category === 'storageAutoIp') {
        state.storageAutoIp = value;
        // Reset custom storage subnets when changing auto IP setting
        state.customStorageSubnets = [];
        state.customStorageSubnetsConfirmed = false;
    } else if (category === 'activeDirectory') {
        state.activeDirectory = value;
        state.adDomain = null;
        state.adOuPath = null;
        state.adfsServerName = null;
        state.dnsServers = [];
        state.localDnsZone = null;
        state.dnsServiceExisting = (value === 'local_identity') ? true : null;
        renderDnsServers();
        const dnsSection = document.getElementById('dns-config-section');
        const localZone = document.getElementById('local-dns-zone');
        const dnsTitle = document.getElementById('dns-config-title');
        const adDomainSection = document.getElementById('ad-domain-section');
        const adDomainInput = document.getElementById('ad-domain');
        const adOuPathInput = document.getElementById('ad-ou-path');
        const adfsServerInput = document.getElementById('adfs-server-name');
        if (dnsSection) dnsSection.classList.remove('hidden');
        if (adDomainSection) {
            if (value === 'azure_ad') {
                adDomainSection.classList.remove('hidden');
            } else {
                adDomainSection.classList.add('hidden');
                if (adDomainInput) adDomainInput.value = '';
                if (adOuPathInput) adOuPathInput.value = '';
                if (adfsServerInput) adfsServerInput.value = '';
            }
        }
        if (localZone) {
            if (value === 'local_identity') {
                localZone.classList.remove('hidden');
            } else {
                localZone.classList.add('hidden');
            }
        }

        // When using Local Identity, show the DNS Service block and hide the generic DNS Configuration title.
        if (dnsTitle) {
            if (value === 'local_identity') {
                dnsTitle.classList.add('hidden');
            } else {
                dnsTitle.classList.remove('hidden');
            }
        }

        // Default the DNS Service radio to "Yes" for Local Identity.
        try {
            if (value === 'local_identity') {
                const yes = document.querySelector('input[name="dns-service-existing"][value="yes"]');
                if (yes) yes.checked = true;
                updateDnsServiceExistingNote();
            }
        } catch (e) {
            // ignore
        }
        // Add first DNS server automatically
        addDnsServer();
        validateAllDnsServers();
    } else if (category === 'securityConfiguration') {
        state.securityConfiguration = value;
        const customSecuritySection = document.getElementById('custom-security-section');
        if (customSecuritySection) {
            if (value === 'customized') {
                customSecuritySection.classList.remove('hidden');
            } else {
                customSecuritySection.classList.add('hidden');
                // Reset to recommended defaults
                state.securitySettings = {
                    driftControlEnforced: true,
                    bitlockerBootVolume: true,
                    bitlockerDataVolumes: true,
                    wdacEnforced: true,
                    credentialGuardEnforced: true,
                    smbSigningEnforced: true,
                    smbClusterEncryption: true
                };
                // Update all checkboxes to checked
                const checkboxes = customSecuritySection.querySelectorAll('input[type="checkbox"]');
                checkboxes.forEach(cb => cb.checked = true);
            }
        }
    } else if (category === 'sdnEnabled') {
        state.sdnEnabled = value;
        // If SDN is disabled, clear SDN features and management
        if (value === 'no') {
            state.sdnFeatures = [];
            state.sdnManagement = null;
            // Uncheck all SDN feature checkboxes
            document.querySelectorAll('.sdn-feature-card input[type="checkbox"]').forEach(cb => cb.checked = false);
        }
        // Show/hide SDN features section
        const sdnFeaturesSection = document.getElementById('sdn-features-section');
        if (sdnFeaturesSection) {
            if (value === 'yes') {
                sdnFeaturesSection.classList.remove('hidden');
            } else {
                sdnFeaturesSection.classList.add('hidden');
            }
        }
    } else if (category === 'sdnManagement') {
        state.sdnManagement = value;
    } else if (category === 'privateEndpoints') {
        state.privateEndpoints = value;
        // Reset the list when changing selection
        state.privateEndpointsList = [];
        // Show/hide the PE services selection
        const peSelection = document.getElementById('private-endpoints-selection');
        const peInfo = document.getElementById('private-endpoints-info');
        if (peSelection) {
            if (value === 'pe_enabled') {
                peSelection.classList.remove('hidden');
            } else {
                peSelection.classList.add('hidden');
                // Uncheck all PE checkboxes
                document.querySelectorAll('input[name="pe-service"]').forEach(cb => cb.checked = false);
            }
        }
        if (peInfo) {
            if (value === 'pe_enabled') {
                peInfo.classList.remove('hidden');
            } else {
                peInfo.classList.add('hidden');
            }
        }
        updatePrivateEndpointsSelectionSummary();
    }

    if (['scenario', 'region', 'localInstanceRegion', 'ip'].includes(category)) {
        clearInfraNetworkInputs();
    }
    updateUI();

    // Auto-save state after every option selection to ensure Resume works reliably
    saveStateToLocalStorage();
}

// ============================================================================
// NOTE: Theme functions have been moved to js/theme.js
// - increaseFontSize, decreaseFontSize, applyFontSize
// - toggleTheme, applyTheme
// ============================================================================

function updateRackAwareZoneName(zoneIndex, value) {
    try {
        const zi = String(zoneIndex) === '2' ? 2 : 1;
        if (!state.rackAwareZones) {
            state.rackAwareZones = { zone1Name: 'Zone1', zone2Name: 'Zone2', assignments: {}, nodeCount: null };
        }
        const v = (value == null ? '' : String(value)).trim();
        if (zi === 1) state.rackAwareZones.zone1Name = v || 'Zone1';
        else state.rackAwareZones.zone2Name = v || 'Zone2';

        state.rackAwareZonesConfirmed = false;
        state.rackAwareZoneSwapSelection = null;
        state.rackAwareTorsPerRoom = null;
        state.rackAwareTorArchitecture = null;
        updateUI();
    } catch (err) {
        reportUiError(err, 'updateRackAwareZoneName');
    }
}

function ensureRackAwareZonesInitialized() {
    const n = state.nodes ? parseInt(state.nodes, 10) : NaN;
    if (state.scale !== 'rack_aware' || isNaN(n) || n <= 0) {
        state.rackAwareZones = null;
        state.rackAwareZonesConfirmed = false;
        state.rackAwareZoneSwapSelection = null;
        return;
    }

    if (!state.rackAwareZones) {
        state.rackAwareZones = { zone1Name: 'Zone1', zone2Name: 'Zone2', assignments: {}, nodeCount: null };
    }

    // Reinitialize assignments when node count changes.
    if (state.rackAwareZones.nodeCount !== n || !state.rackAwareZones.assignments || Object.keys(state.rackAwareZones.assignments).length !== n) {
        const existingName1 = state.rackAwareZones.zone1Name || 'Zone1';
        const existingName2 = state.rackAwareZones.zone2Name || 'Zone2';
        const assignments = {};
        const half = Math.floor(n / 2);
        for (let i = 1; i <= n; i++) {
            assignments[String(i)] = i <= half ? 1 : 2;
        }
        state.rackAwareZones = { zone1Name: existingName1, zone2Name: existingName2, assignments, nodeCount: n };
        state.rackAwareZonesConfirmed = false;
        state.rackAwareZoneSwapSelection = null;
    }
}

function getRackAwareNodeLabel(nodeId1Based) {
    try {
        const idx = nodeId1Based - 1;
        if (state.nodeSettings && state.nodeSettings[idx] && state.nodeSettings[idx].name) {
            const s = String(state.nodeSettings[idx].name).trim();
            if (s) return s;
        }
    } catch (e) {
        // ignore
    }
    return 'Node ' + nodeId1Based;
}

function toggleRackAwareZonesConfirmed() {
    try {
        ensureRackAwareZonesInitialized();
        const z = state.rackAwareZones;
        const ready = Boolean(z && z.zone1Name && z.zone2Name && z.assignments);
        if (!ready) return;

        const next = !state.rackAwareZonesConfirmed;

        // If confirming (not un-confirming), validate even split
        if (next) {
            const n = state.nodes ? parseInt(state.nodes, 10) : NaN;
            if (isNaN(n) || n <= 0) return;

            // Count nodes in each zone
            let zone1Count = 0;
            let zone2Count = 0;
            for (let i = 1; i <= n; i++) {
                const zone = z.assignments[String(i)];
                if (zone === 1) zone1Count++;
                else if (zone === 2) zone2Count++;
            }

            // Validate 50/50 split
            const expectedPerZone = n / 2;
            if (zone1Count !== expectedPerZone || zone2Count !== expectedPerZone) {
                alert(`Rack Aware clusters require an even 50/50 split of nodes between zones.\n\nCurrent distribution:\n• ${z.zone1Name || 'Zone1'}: ${zone1Count} node${zone1Count !== 1 ? 's' : ''}\n• ${z.zone2Name || 'Zone2'}: ${zone2Count} node${zone2Count !== 1 ? 's' : ''}\n\nRequired:\n• Each zone must have exactly ${expectedPerZone} node${expectedPerZone !== 1 ? 's' : ''}\n\nPlease adjust the node assignments and try again.`);
                return;
            }
        }

        state.rackAwareZonesConfirmed = next;
        state.rackAwareZoneSwapSelection = null;

        // If the user re-enters edit mode, ToR selections must be re-chosen.
        if (!next) {
            state.rackAwareTorsPerRoom = null;
            state.rackAwareTorArchitecture = null;
        }

        updateUI();
    } catch (e) {
        reportUiError(e, 'toggleRackAwareZonesConfirmed');
    }
}

function renderRackAwareZonesUi() {
    const root = document.getElementById('rack-aware-zones');
    if (!root) return;

    const n = state.nodes ? parseInt(state.nodes, 10) : NaN;
    const shouldShow = state.scale === 'rack_aware' && !isNaN(n) && n > 0;
    if (!shouldShow) {
        root.classList.add('hidden');
        return;
    }

    ensureRackAwareZonesInitialized();
    root.classList.remove('hidden');

    const z = state.rackAwareZones;
    const confirmed = Boolean(state.rackAwareZonesConfirmed);
    root.classList.toggle('rack-az-locked', confirmed);

    const input1 = document.getElementById('rack-az1-name');
    const input2 = document.getElementById('rack-az2-name');
    if (input1 && document.activeElement !== input1) input1.value = z.zone1Name || 'Zone1';
    if (input2 && document.activeElement !== input2) input2.value = z.zone2Name || 'Zone2';
    if (input1) input1.disabled = confirmed;
    if (input2) input2.disabled = confirmed;

    const confirmBtn = document.getElementById('rack-aware-zones-confirm-btn');
    const confirmStatus = document.getElementById('rack-aware-zones-confirm-status');
    if (confirmBtn) {
        if (confirmBtn.dataset && confirmBtn.dataset.bound !== '1') {
            confirmBtn.dataset.bound = '1';
            confirmBtn.addEventListener('click', () => toggleRackAwareZonesConfirmed());
        }
        confirmBtn.disabled = !(z && z.zone1Name && z.zone2Name && z.assignments);
        confirmBtn.classList.toggle('is-confirmed', confirmed);
        confirmBtn.textContent = confirmed ? 'Edit zones & node placement' : 'Confirm zones & node placement';
    }
    if (confirmStatus) {
        confirmStatus.textContent = confirmed ? 'Confirmed. Continue to TOR switch architecture.' : 'Not confirmed yet.';
    }

    const drop1 = document.getElementById('rack-az1-drop');
    const drop2 = document.getElementById('rack-az2-drop');
    if (!drop1 || !drop2) return;

    const zone1Ids = [];
    const zone2Ids = [];
    for (let i = 1; i <= n; i++) {
        const zone = z.assignments[String(i)] === 1 ? 1 : 2;
        (zone === 1 ? zone1Ids : zone2Ids).push(i);
    }

    function getNodeZone(nodeId) {
        return (state.rackAwareZones && state.rackAwareZones.assignments && state.rackAwareZones.assignments[String(nodeId)] === 1) ? 1 : 2;
    }

    function buildNodePill(nodeId, currentZone) {
        const pill = document.createElement('div');
        pill.className = 'rack-az-node';
        pill.draggable = !confirmed;
        pill.dataset.nodeId = String(nodeId);
        pill.setAttribute('aria-grabbed', 'false');
        pill.setAttribute('role', 'button');
        pill.setAttribute('tabindex', '0');

        const selectedId = state.rackAwareZoneSwapSelection ? parseInt(String(state.rackAwareZoneSwapSelection), 10) : NaN;
        if (!isNaN(selectedId) && selectedId === nodeId) pill.classList.add('is-selected');

        const idSpan = document.createElement('span');
        idSpan.className = 'rack-az-node__id';
        idSpan.textContent = String(nodeId);

        const labelSpan = document.createElement('span');
        labelSpan.textContent = getRackAwareNodeLabel(nodeId);

        pill.appendChild(idSpan);
        pill.appendChild(labelSpan);

        pill.addEventListener('dragstart', (e) => {
            try {
                if (confirmed) return;
                pill.setAttribute('aria-grabbed', 'true');
                e.dataTransfer.setData('text/plain', String(nodeId));
                e.dataTransfer.effectAllowed = 'move';
            } catch (err) {
                // ignore
            }
        });
        pill.addEventListener('dragend', () => {
            pill.setAttribute('aria-grabbed', 'false');
        });

        // Balanced zones means you can't "move" a node to the other zone without also
        // moving one back. Use a swap interaction: click a node to select it, then click
        // a node in the other zone to swap them.
        function handleSwapClick() {
            try {
                if (confirmed) return;
                const selectedRaw = state.rackAwareZoneSwapSelection;
                const selected = selectedRaw ? parseInt(String(selectedRaw), 10) : NaN;

                if (isNaN(selected)) {
                    state.rackAwareZoneSwapSelection = String(nodeId);
                    renderRackAwareZonesUi();
                    return;
                }

                if (selected === nodeId) {
                    state.rackAwareZoneSwapSelection = null;
                    renderRackAwareZonesUi();
                    return;
                }

                const zoneA = getNodeZone(selected);
                const zoneB = getNodeZone(nodeId);

                if (zoneA === zoneB) {
                    state.rackAwareZoneSwapSelection = String(nodeId);
                    renderRackAwareZonesUi();
                    return;
                }

                state.rackAwareZones.assignments[String(selected)] = zoneB;
                state.rackAwareZones.assignments[String(nodeId)] = zoneA;
                state.rackAwareZoneSwapSelection = null;
                renderRackAwareZonesUi();
            } catch (err) {
                reportUiError(err, 'rackAwareZones.swap');
            }
        }

        pill.addEventListener('click', (e) => {
            if (e && e.defaultPrevented) return;
            handleSwapClick();
        });
        pill.addEventListener('keydown', (e) => {
            const key = e && e.key ? String(e.key) : '';
            if (key === 'Enter' || key === ' ') {
                e.preventDefault();
                handleSwapClick();
            }
        });

        return pill;
    }

    function setDropHandlers(el, zoneTarget) {
        if (!el || el.dataset && el.dataset.dndBound === '1') return;
        if (el.dataset) el.dataset.dndBound = '1';

        el.addEventListener('dragover', (e) => {
            e.preventDefault();
            el.classList.add('is-over');
            try { e.dataTransfer.dropEffect = 'move'; } catch (err) { /* ignore */ }
        });
        el.addEventListener('dragleave', () => {
            el.classList.remove('is-over');
        });
        el.addEventListener('drop', (e) => {
            e.preventDefault();
            el.classList.remove('is-over');
            try {
                if (confirmed) return;
                const nodeId = parseInt(e.dataTransfer.getData('text/plain'), 10);
                if (isNaN(nodeId) || nodeId < 1 || nodeId > n) return;

                const currentZone = (state.rackAwareZones && state.rackAwareZones.assignments && state.rackAwareZones.assignments[String(nodeId)] === 1) ? 1 : 2;
                if (currentZone === zoneTarget) return;

                // Enforce equal distribution: each zone must have exactly n/2 nodes.
                // For Rack Aware, nodes must always be split 50/50, so ALWAYS perform a swap.
                const swapId = zoneTarget === 1 ? zone1Ids[0] : zone2Ids[0];
                if (swapId && swapId !== nodeId) {
                    state.rackAwareZones.assignments[String(nodeId)] = zoneTarget;
                    state.rackAwareZones.assignments[String(swapId)] = currentZone;
                    state.rackAwareZoneSwapSelection = null;
                    renderRackAwareZonesUi();
                }
                return;
            } catch (err) {
                reportUiError(err, 'rackAwareZones.drop');
            }
        });
    }

    setDropHandlers(drop1, 1);
    setDropHandlers(drop2, 2);

    drop1.innerHTML = '';
    drop2.innerHTML = '';

    if (zone1Ids.length === 0) {
        const empty1 = document.createElement('div');
        empty1.className = 'rack-az-empty';
        empty1.textContent = 'Drag nodes here.';
        drop1.appendChild(empty1);
    } else {
        zone1Ids.forEach(id => drop1.appendChild(buildNodePill(id, 1)));
    }

    if (zone2Ids.length === 0) {
        const empty2 = document.createElement('div');
        empty2.className = 'rack-az-empty';
        empty2.textContent = 'Drag nodes here.';
        drop2.appendChild(empty2);
    } else {
        zone2Ids.forEach(id => drop2.appendChild(buildNodePill(id, 2)));
    }
}

function renderRackAwareTorUi() {
    try {
        const n = parseInt(state.nodes, 10);
        const shouldShow = state.scale === 'rack_aware' && !isNaN(n) && n > 0;

        const z = state.rackAwareZones;
        const zonesReady = Boolean(z && z.zone1Name && z.zone2Name && z.assignments);
        const confirmed = zonesReady && Boolean(state.rackAwareZonesConfirmed);

        const root = document.getElementById('rack-aware-tor');
        const opt1 = document.getElementById('rack-aware-tor-options-1');
        const opt2 = document.getElementById('rack-aware-tor-options-2');
        if (!root) return;

        if (!shouldShow) {
            root.classList.add('hidden');
            state.rackAwareTorsPerRoom = null;
            state.rackAwareTorArchitecture = null;
            if (opt1) opt1.classList.add('hidden');
            if (opt2) opt2.classList.add('hidden');
            return;
        }

        root.classList.remove('hidden');

        // Gate ToR selection until zones are confirmed.
        let lockMsg = document.getElementById('rack-aware-tor-locked-msg');
        if (!lockMsg) {
            lockMsg = document.createElement('div');
            lockMsg.id = 'rack-aware-tor-locked-msg';
            lockMsg.className = 'info-box warning visible';
            lockMsg.style.marginBottom = '0.9rem';
            root.insertBefore(lockMsg, root.firstChild.nextSibling);
        }
        lockMsg.classList.toggle('hidden', confirmed);
        lockMsg.innerHTML = '<strong>Confirm availability zones to continue</strong><p style="margin-top:0.35rem;">Use the “Confirm zones &amp; node placement” button above, then select TOR switches per room.</p>';

        // Disable cards until confirmed (visual + functional).
        try {
            const cards = root.querySelectorAll('.option-card');
            for (let i = 0; i < cards.length; i++) {
                cards[i].classList.toggle('disabled', !confirmed);
            }
        } catch (eCards) {
            // ignore
        }

        if (!confirmed) {
            state.rackAwareTorsPerRoom = null;
            state.rackAwareTorArchitecture = null;
            if (opt1) opt1.classList.add('hidden');
            if (opt2) opt2.classList.add('hidden');
            return;
        }

        const torsPerRoom = state.rackAwareTorsPerRoom ? String(state.rackAwareTorsPerRoom) : null;
        const arch = state.rackAwareTorArchitecture ? String(state.rackAwareTorArchitecture) : null;

        // Enforce valid combos.
        if (torsPerRoom === '2' && (arch === 'option_c' || arch === 'option_d')) state.rackAwareTorArchitecture = null;
        if (torsPerRoom === '1' && (arch === 'option_a' || arch === 'option_b')) state.rackAwareTorArchitecture = null;

        if (opt1) opt1.classList.toggle('hidden', torsPerRoom !== '1');
        if (opt2) opt2.classList.toggle('hidden', torsPerRoom !== '2');
    } catch (e) {
        reportUiError(e, 'renderRackAwareTorUi');
    }
}

function confirmCustomIntentSelection() {
    if (state.intent !== 'custom') return;
    state.customIntentConfirmed = true;
    updateUI();
}

// Some preview environments can block inline event handlers.
// Use click delegation (capture phase) to drive the wizard based on the existing
// inline onclick strings, while preventing the inline handler from firing twice.
function installClickDelegation() {
    if (window.__azlocClickDelegationInstalled) return;
    window.__azlocClickDelegationInstalled = true;

    document.addEventListener('click', (e) => {
        try {
            let target = e.target;
            if (!target) return;
            // In some WebViews/preview panes, click targets can be Text nodes.
            // Normalize to the element parent so we can walk up the DOM.
            if (target.nodeType === 3 && target.parentNode) target = target.parentNode;
            if (!target || target.nodeType !== 1) return;

            // Never intercept clicks intended for form controls.
            // In some preview/browser combinations, capture-phase preventDefault can block focusing inputs.
            let controlProbe = target;
            while (controlProbe && controlProbe !== document.body) {
                const tag = (controlProbe.tagName || '').toUpperCase();
                if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A' || tag === 'LABEL') {
                    return;
                }
                controlProbe = controlProbe.parentNode;
            }

            // Avoid relying on Element/closest in constrained preview environments.
            let el = target;
            while (el && el !== document.body) {
                if (el.getAttribute && el.getAttribute('onclick')) {
                    const isCard = el.classList && (el.classList.contains('option-card') || el.classList.contains('node-chip'));
                    if (isCard) break;
                }
                el = el.parentNode;
            }
            if (!el || el === document.body) return;

            const onclick = (el.getAttribute('onclick') || '').trim();
            const match = onclick.match(/selectOption\('([^']+)'\s*,\s*'([^']+)'\)/);
            if (!match) return;

            e.preventDefault();
            e.stopPropagation();

            const [, category, value] = match;
            selectOption(category, value);
        } catch (err) {
            reportUiError(err, 'click-delegation');
        }
    }, true);
}

installClickDelegation();

// Toggle Private Endpoint checkbox and update styling
function togglePeCheckbox(checkboxId) {
    const checkbox = document.getElementById(checkboxId);
    if (checkbox) {
        checkbox.checked = !checkbox.checked;
        updatePrivateEndpointsList();
        // Update visual styling
        const card = checkbox.closest('.pe-service-card');
        if (card) {
            if (checkbox.checked) {
                card.style.borderColor = 'var(--accent-blue)';
                card.style.background = 'rgba(59, 130, 246, 0.1)';
            } else {
                card.style.borderColor = 'var(--glass-border)';
                card.style.background = 'rgba(255, 255, 255, 0.03)';
            }
        }
    }
}

// Update Arc Gateway and Proxy labels based on outbound selection
function updateConnectivityLabels(outboundValue) {
    const isPrivatePath = outboundValue === 'private';

    // Update Arc Gateway card labels
    const arcGatewayCard = document.querySelector('.option-card[data-value="arc_gateway"]');
    if (arcGatewayCard) {
        const h3 = arcGatewayCard.querySelector('h3');
        const p = arcGatewayCard.querySelector('p');
        const badge = arcGatewayCard.querySelector('.badge-recommended');

        if (isPrivatePath) {
            if (h3) h3.textContent = 'Required';
            if (p) p.textContent = 'Required for Private Path (ExpressRoute).';
            // Change badge to Required
            if (badge) {
                badge.textContent = 'Required';
                badge.style.background = 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)';
            }
        } else {
            if (h3) h3.textContent = 'Enabled';
            if (p) p.textContent = 'Arc Gateway Service.';
            // Reset badge to Recommended
            if (badge) {
                badge.textContent = 'Recommended';
                badge.style.background = '';
            }
        }
    }

    // Update Arc Gateway Disabled card
    const arcDisabledCard = document.querySelector('.option-card[data-value="no_arc"]');
    if (arcDisabledCard) {
        if (isPrivatePath) {
            arcDisabledCard.classList.add('disabled');
            arcDisabledCard.style.opacity = '0.5';
            arcDisabledCard.style.pointerEvents = 'none';
        } else {
            arcDisabledCard.classList.remove('disabled');
            arcDisabledCard.style.opacity = '';
            arcDisabledCard.style.pointerEvents = '';
        }
    }

    // Update Proxy card labels
    const proxyEnabledCard = document.getElementById('proxy-enabled-card');
    if (proxyEnabledCard) {
        const h3 = proxyEnabledCard.querySelector('h3');
        const p = proxyEnabledCard.querySelector('p');

        if (isPrivatePath) {
            if (h3) h3.textContent = 'Required';
            if (p) p.textContent = 'Azure Firewall Explicit Proxy required for Private Path.';
            // Add Required badge if not exists
            let badge = proxyEnabledCard.querySelector('.badge-recommended');
            if (!badge) {
                badge = document.createElement('div');
                badge.className = 'badge-recommended';
                proxyEnabledCard.insertBefore(badge, proxyEnabledCard.firstChild);
            }
            badge.textContent = 'Required';
            badge.style.background = 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)';
        } else {
            if (h3) h3.textContent = 'Enabled';
            if (p) p.textContent = 'Traffic routed through proxy.';
            // Remove badge if exists
            const badge = proxyEnabledCard.querySelector('.badge-recommended');
            if (badge) badge.remove();
        }
    }

    // Update Proxy Disabled card
    const proxyDisabledCard = document.querySelector('#step-9 .option-card[data-value="no_proxy"]');
    if (proxyDisabledCard) {
        if (isPrivatePath) {
            proxyDisabledCard.classList.add('disabled');
            proxyDisabledCard.style.opacity = '0.5';
            proxyDisabledCard.style.pointerEvents = 'none';
        } else {
            proxyDisabledCard.classList.remove('disabled');
            proxyDisabledCard.style.opacity = '';
            proxyDisabledCard.style.pointerEvents = '';
        }
    }
}

// Private Endpoints helper functions
function updatePrivateEndpointsList() {
    const checkboxes = document.querySelectorAll('input[name="pe-service"]:checked');
    state.privateEndpointsList = Array.from(checkboxes).map(cb => cb.value);
    updatePrivateEndpointsSelectionSummary();
    saveStateToLocalStorage();
    updateProgressUi();
}

function updatePrivateEndpointsSelectionSummary() {
    const summary = document.getElementById('pe-selection-summary');
    const countSpan = document.getElementById('pe-selection-count');
    if (summary && countSpan) {
        const count = state.privateEndpointsList ? state.privateEndpointsList.length : 0;
        countSpan.textContent = count;
        if (count > 0) {
            summary.classList.remove('hidden');
        } else {
            summary.classList.add('hidden');
        }
    }
}

// Get display info for private endpoint services
function getPrivateEndpointInfo(serviceKey) {
    const peInfo = {
        'keyvault': {
            name: 'Azure Key Vault',
            fqdn: 'vault.azure.net',
            privateLink: 'privatelink.vaultcore.azure.net',
            notes: 'Required for deployment. Keep public access enabled during initial deployment, then restrict.',
            icon: '🔐'
        },
        'storage': {
            name: 'Azure Storage (Blob)',
            fqdn: 'blob.core.windows.net',
            privateLink: 'privatelink.blob.core.windows.net',
            notes: 'Required for 2-node deployments as cloud witness. Keep public access during deployment.',
            icon: '💾'
        },
        'acr': {
            name: 'Azure Container Registry',
            fqdn: 'azurecr.io',
            privateLink: 'privatelink.azurecr.io',
            notes: 'Important: Wildcards (*.azurecr.io) are NOT supported. Use specific ACR FQDNs before deployment.',
            icon: '📦'
        },
        'asr': {
            name: 'Azure Site Recovery',
            fqdn: 'siterecovery.windowsazure.com',
            privateLink: 'privatelink.siterecovery.windowsazure.com',
            notes: 'Not allowed via Arc Gateway. Add to proxy bypass list for direct traffic to private endpoint.',
            icon: '🔄'
        },
        'backup': {
            name: 'Recovery Services Vault',
            fqdn: 'backup.windowsazure.com',
            privateLink: 'privatelink.backup.windowsazure.com',
            notes: 'Azure Backup private endpoints for VM backup and recovery.',
            icon: '🗄️'
        },
        'sql': {
            name: 'SQL Managed Instance',
            fqdn: 'database.windows.net',
            privateLink: 'privatelink.database.windows.net',
            notes: 'Private connectivity for Azure SQL Managed Instance.',
            icon: '🗃️'
        },
        'defender': {
            name: 'Microsoft Defender for Cloud',
            fqdn: 'Various security endpoints',
            privateLink: 'Multiple Private Link endpoints',
            notes: 'For advanced security monitoring scenarios.',
            icon: '🛡️'
        }
    };
    return peInfo[serviceKey] || null;
}

// Step 16 "Storage Pool Configuration" DOM sync — handles:
//   1. Auto-locking Express + KeepStorage cards when architecture=disaggregated
//      (create-cluster-san only supports InfraOnly).
//   2. Showing/hiding the SAN LUN ID input section. The LUN IDs are only
//      consumed by the Disaggregated (create-cluster-san) ARM template, so
//      the section is shown only when architecture === 'disaggregated'.
//      HCI deployments do not have a SAN and never need these inputs,
//      regardless of which storage-pool option they choose.
//   3. Keeping the LUN ID <input> .value in sync with state (for resume).
// Safe to call in test environments — all DOM lookups are null-guarded.
function syncStoragePoolUi() {
    const isDisagg = state.architecture === 'disaggregated';

    // 1. Lock Express / KeepStorage for Disaggregated
    const expressCard = document.getElementById('storage-pool-express-card');
    const keepCard = document.getElementById('storage-pool-keepstorage-card');
    const disaggNote = document.getElementById('step-5-5-disagg-note');
    [expressCard, keepCard].forEach(card => {
        if (!card) return;
        if (isDisagg) card.classList.add('disabled');
        else card.classList.remove('disabled');
    });
    if (disaggNote) {
        if (isDisagg) disaggNote.classList.remove('hidden');
        else disaggNote.classList.add('hidden');
    }

    // 2. Show/hide SAN LUN ID section.
    //    The LUN IDs (`infraVolLunId` / `infraPerfLunId`) are only consumed by
    //    the Disaggregated (create-cluster-san) ARM template — they describe
    //    pre-provisioned volumes on an external SAN array. HCI deployments do
    //    not have a SAN, so the section is hidden for any non-Disaggregated
    //    architecture, regardless of the storage-pool choice (Express /
    //    InfraOnly / KeepStorage). See issue #222: showing the section for
    //    HCI + InfraOnly misled users into thinking the LUN IDs were required
    //    to proceed.
    const lunSection = document.getElementById('san-lun-id-section');
    if (lunSection) {
        if (isDisagg) lunSection.classList.remove('hidden');
        else lunSection.classList.add('hidden');
    }

    // 3. Sync input values (state → DOM) so resume / architecture-switch paths
    //    keep the UI in sync. Only touch the input if its current value
    //    differs, to avoid stomping on in-progress typing.
    const volInput = document.getElementById('infra-vol-lun-id');
    const perfInput = document.getElementById('infra-perf-lun-id');
    if (volInput) {
        const want = state.infraVolLunId || '';
        if (document.activeElement !== volInput && volInput.value !== want) volInput.value = want;
    }
    if (perfInput) {
        const want = state.infraPerfLunId || '';
        if (document.activeElement !== perfInput && perfInput.value !== want) perfInput.value = want;
    }

    // Refresh the required-input validation state so red borders / error
    // messages reflect the current value (and clear when the section hides).
    if (typeof validateSanLunInputs === 'function') validateSanLunInputs();
}

function updateUI() {
    // Skip UI updates on test page (no wizard DOM elements)
    // Also skip during template loading to prevent cascading auto-defaults
    // (each selectOption call triggers updateUI, which can auto-set intent/storageAutoIp
    // and recalculate disabled states between calls, breaking the template sequence)
    if (window.__loadingTemplate || window.location.pathname.includes('/tests/') || window.location.pathname.includes('/tests')) {
        return;
    }

    const da3Warning = document.getElementById('da3-two-machine-warning');
    if (da3Warning) {
        da3Warning.classList.toggle('hidden', !isUnsupportedDisconnectedDisaggTotal());
        da3Warning.classList.toggle('visible', isUnsupportedDisconnectedDisaggTotal());
    }

    const steps = [
        document.getElementById('step-cloud'),
        document.getElementById('step-local-region'),
        document.getElementById('step-2'),
        document.getElementById('step-3'),
        document.getElementById('step-3-5'),
        document.getElementById('step-4'),
        document.getElementById('step-5'),
        document.getElementById('step-6'),
        document.getElementById('step-7'),
        document.getElementById('step-8'),
        document.getElementById('step-9'),
        document.getElementById('step-9b'),
        document.getElementById('step-10'),
        document.getElementById('step-11'),
        document.getElementById('step-12'),
        document.getElementById('step-5-5'),
        document.getElementById('step-13'),
        document.getElementById('step-13-5'),
        document.getElementById('step-14'),
        document.getElementById('step-report-actions')
    ];

    try {
    // 1. SCENARIO LOGIC & VISIBILITY
        const scenarioExp = document.getElementById('scenario-explanation');
        const rackScaleMsg = document.getElementById('rackscale-message');
        const archSelection = document.getElementById('architecture-selection');
        const archExp = document.getElementById('architecture-explanation');

        // Disaggregated step elements
        const daSteps = [
            document.getElementById('step-da1'),
            document.getElementById('step-da2'),
            document.getElementById('step-da3'),
            document.getElementById('step-da4'),
            document.getElementById('step-da5'),
            document.getElementById('step-da6'),
            document.getElementById('step-da7'),
            document.getElementById('step-da8')
        ];

        // Reset Visibility first
        steps.forEach(s => s && s.classList.remove('hidden'));
        daSteps.forEach(s => s && s.classList.add('hidden'));
        if (rackScaleMsg) {
            rackScaleMsg.classList.add('hidden');
            rackScaleMsg.classList.remove('visible');
        }
        if (scenarioExp) scenarioExp.classList.remove('visible');
        if (archSelection) archSelection.classList.add('hidden');
        if (archExp) archExp.classList.remove('visible');

        // Restore scenario card selection
        document.querySelectorAll('.option-card').forEach(card => {
            const clickFn = card.getAttribute('onclick') || '';
            if (clickFn.includes("selectOption('scenario'")) {
                const value = card.getAttribute('data-value');
                card.classList.toggle('selected', state.scenario === value);
            } else if (clickFn.includes("selectOption('architecture'")) {
                const value = card.getAttribute('data-value');
                card.classList.toggle('selected', state.architecture === value);
            }
        });

        if (state.scenario === 'rackscale') {
        // Rack Scale (Multi-Rack) Logic: Hide everything, show message
            steps.forEach(s => s && s.classList.add('hidden'));
            if (rackScaleMsg) {
                rackScaleMsg.classList.remove('hidden');
                rackScaleMsg.classList.add('visible');
            }

            const summaryPanel = document.getElementById('summary-panel');
            if (summaryPanel) summaryPanel.classList.add('hidden');
            return; // STOP FLOW
        } else if (state.scenario === 'disconnected') {
            if (scenarioExp) {
                scenarioExp.innerHTML = `<strong style="color: #ef4444;">Disconnected Mode</strong>
        No Internet connection required. Arc Gateway and private endpoint features are unavailable. Management clusters are fixed at 3 nodes; workload clusters support 1–16 nodes. Selection between Air-Gapped or limited connectivity options for Azure Local disconnected operations will be requested during the wizard.`;
            }
            if (scenarioExp) scenarioExp.classList.add('visible');
        } else if (state.scenario === 'm365local') {
            if (scenarioExp) {
                scenarioExp.innerHTML = `<strong style="color: var(--accent-blue);">Microsoft 365 Local Deployment</strong>
        Optimized for Microsoft 365 workloads. Requires a minimum of 9 physical nodes for high availability and performance. Supports Standard scale configuration only.
        <br><a href="https://learn.microsoft.com/azure/azure-local/concepts/microsoft-365-local-overview" target="_blank" rel="noopener noreferrer" style="color: var(--accent-blue); text-decoration: underline; font-weight: 500;">📘 More information on Microsoft 365 Local</a>`;
            }
            if (scenarioExp) scenarioExp.classList.add('visible');
        } else if (state.scenario === 'connected') {
            if (scenarioExp) {
                scenarioExp.innerHTML = `<strong style="color: var(--accent-blue);">Connected Deployment</strong>
        Cloud-connected deployment with full Azure Arc integration. Select the architecture below.`;
            }
            if (scenarioExp) scenarioExp.classList.add('visible');
        }

        // Show architecture selection for Connected + Disconnected scenarios
        if (state.scenario === 'connected' || state.scenario === 'disconnected') {
            if (archSelection) archSelection.classList.remove('hidden');

            // Show architecture explanation
            if (state.architecture === 'hyperconverged' && archExp) {
                archExp.innerHTML = `<strong style="color: var(--accent-blue);">Hyperconverged Infrastructure</strong>
        S2D storage with RDMA, 2-switch TOR pair, up to 16 nodes per rack. Supports Standard Scale configurations.`;
                archExp.classList.add('visible');
            } else if (state.architecture === 'disaggregated' && archExp) {
                archExp.innerHTML = `<strong style="color: var(--accent-purple);">Disaggregated Architecture</strong>
        External SAN storage (FC or iSCSI), Clos leaf-spine fabric with VXLAN EVPN overlay, up to 64 nodes across multiple racks.<br><br>
        <strong style="color: #f97316;">&#9432; SDN note:</strong> Microsoft SDN (Network Controller) is <span style="font-weight:600;color:var(--accent-blue);">not supported</span> on disaggregated. Logical Networks (LNETs) and segmentation must be implemented <span style="font-weight:600;color:var(--accent-blue);">externally on the leaf-spine fabric</span> (VXLAN EVPN), not via the on-cluster SDN stack. As of Azure Local 2604, disaggregated supports <em>External SDN LNETs</em> only.`;
                archExp.classList.add('visible');
            }
        }

        // Architecture-based step visibility
        if (state.architecture === 'disaggregated') {
            // Hide HCI-only steps. NOTE: 'step-5-5' (Storage Pool Configuration /
            // SAN LUN IDs) is intentionally NOT in this list — disaggregated
            // (create-cluster-san) auto-locks it to InfraOnly and uses its
            // infraVolLunId / infraPerfLunId inputs to capture the two SAN
            // LUN identifiers the template needs (Step 16 in the UI).
            const hciOnlyIds = ['step-2', 'step-3', 'step-4', 'step-5', 'step-6', 'step-14'];
            steps.forEach(s => {
                if (s && hciOnlyIds.includes(s.id)) {
                    s.classList.add('hidden');
                }
            });
            // Show DA steps progressively based on state
            if (daSteps[0]) daSteps[0].classList.remove('hidden'); // DA1 always visible
            if (state.disaggStorageType && daSteps[1]) {
                daSteps[1].classList.remove('hidden'); // DA2
                if (typeof window.updateDisaggBackupCardState === 'function') window.updateDisaggBackupCardState();
            }
            if ((state.disaggStorageType === 'fc_san' || state.disaggBackupEnabled !== undefined) && daSteps[2]) daSteps[2].classList.remove('hidden'); // DA3
            // Spine count auto-set to 2 in DA3 — no separate spine step
            if (state.disaggRackCount && state.disaggNodesPerRack) {
                if (daSteps[3]) daSteps[3].classList.remove('hidden'); // DA4 (VLANs)
                if (daSteps[4]) daSteps[4].classList.remove('hidden'); // DA5 (QoS)
                if (daSteps[5]) daSteps[5].classList.remove('hidden'); // DA6 (IPs)
                if (daSteps[6]) daSteps[6].classList.remove('hidden'); // DA7 (Summary)
                if (daSteps[7]) daSteps[7].classList.remove('hidden'); // DA8 (Adapters)

                // Re-render disaggregated dynamic content on resume
                if (typeof renderDisaggSummary === 'function') renderDisaggSummary();
                if (typeof renderVlanGrid === 'function') renderVlanGrid();
                if (typeof renderQosSummary === 'function') renderQosSummary();
                if (typeof renderIpPlanning === 'function') renderIpPlanning();
                if (typeof renderDisaggNicConfig === 'function') renderDisaggNicConfig();
            }
            // Shared steps (cloud, region, outbound, arc, proxy, PE, mgmt, infra VLAN, infra network, AD, security)
            // remain visible — they were un-hidden in the reset block above
        } else if (!state.architecture) {
            // No architecture selected yet - hide all downstream steps
            steps.forEach(s => s && s.classList.add('hidden'));
        }

        // Outbound visibility logic (Step 7) moved later or handled here?
        const outboundConnected = document.getElementById('outbound-connected');
        const outboundDisconnected = document.getElementById('outbound-disconnected');
        const connectedOutboundInfo = ['private-path-ga-info', 'post-deployment-connectivity-info']
            .map(id => document.getElementById(id))
            .filter(Boolean);

        // Disconnected scenario forces Step 7 options
        if (state.scenario === 'disconnected') {
            if (outboundConnected) outboundConnected.classList.add('hidden');
            if (outboundDisconnected) outboundDisconnected.classList.remove('hidden');
            connectedOutboundInfo.forEach(el => {
                el.classList.add('hidden');
                el.classList.remove('visible');
            });
        } else {
            if (outboundConnected) outboundConnected.classList.remove('hidden');
            if (outboundDisconnected) outboundDisconnected.classList.add('hidden');
            connectedOutboundInfo.forEach(el => {
                el.classList.remove('hidden');
                el.classList.add('visible');
            });
        }

        // Single-node clusters: Hide storage switched/switchless options but show ToR switch selection
        // Single-node uses implicit switched storage, user still configures storage intent in Step 08
        const storageOptionsGrid = document.getElementById('storage-options-grid');
        const storageCompareBtn = document.getElementById('storage-compare-btn');
        const stepTitle = document.getElementById('step-4-title');
        const torDescription = document.getElementById('tor-switch-description');

        if (state.nodes === '1') {
        // Hide storage switched/switchless options (single-node uses implicit switched storage)
            if (storageOptionsGrid) storageOptionsGrid.classList.add('hidden');
            if (storageCompareBtn) storageCompareBtn.classList.add('hidden');
            // Change title to reflect it's for network topology
            if (stepTitle) stepTitle.textContent = 'Network Connectivity';
            if (torDescription) torDescription.textContent = 'Select the number of Top-of-Rack switches for network traffic.';
            // Set implicit switched storage for single-node
            state.storage = 'switched';
        } else {
        // Show storage options for multi-node clusters
            if (storageOptionsGrid) storageOptionsGrid.classList.remove('hidden');
            if (storageCompareBtn) storageCompareBtn.classList.remove('hidden');
            if (stepTitle) stepTitle.textContent = 'Storage Connectivity';
            if (torDescription) torDescription.textContent = 'Select the number of Top-of-Rack switches for storage connectivity.';
        }

        // ... remainder of updateUI unchanged ...

    } catch (err) {
        reportUiError(err, 'updateUI');
    }

    // Rack Aware: local availability zones UI (after nodes selection)
    try {
        renderRackAwareZonesUi();
    } catch (e) {
        reportUiError(e, 'renderRackAwareZonesUi');
    }

    // Rack Aware: ToR switch architecture UI (after nodes selection)
    try {
        renderRackAwareTorUi();
    } catch (e) {
        reportUiError(e, 'renderRackAwareTorUi');
    }

    // Sizer transfer button gating — enabled once scenario and nodes are chosen
    const sizerBtn = document.getElementById('transfer-to-sizer-btn');
    if (sizerBtn) {
        const canTransfer = Boolean(state.scenario && state.nodes);
        sizerBtn.disabled = !canTransfer;
        sizerBtn.title = canTransfer
            ? 'Open the Sizer pre-configured with this cluster to add workloads'
            : 'Select a Deployment Type and Node count first';
    }

    // Switch Config transfer button gating — enabled once scenario and nodes are chosen
    const switchCfgBtn = document.getElementById('transfer-to-switch-config-btn');
    if (switchCfgBtn) {
        const canTransfer = Boolean(state.scenario && state.nodes);
        switchCfgBtn.disabled = !canTransfer;
        switchCfgBtn.title = canTransfer
            ? 'Generate example TOR/BMC switch configurations for this cluster'
            : 'Select a Deployment Type and Node count first';
    }

    // Defaults (must run before visual selection updates)
    // Default intent selection (Step 08: Network Traffic Intents)
    // If ports are selected and the user hasn't chosen an intent yet, default to Mgmt + Compute.
    // Constraints later in updateUI may clear/override this if the topology disallows it.
    if (state.ports && !state.intent) {
        state.intent = 'mgmt_compute';
        state.customIntentConfirmed = false;
    }

    // Storage Auto IP defaults depend on storage connectivity and node count.
    // - Switched: Enabled is recommended
    // - Switchless: 3-4 nodes => Disabled is required; 2 nodes => Enabled recommended
    if (state.intent && !state.storageAutoIp) {
        const nodeCount = parseInt(state.nodes, 10);

        if (state.storage === 'switched') {
            state.storageAutoIp = 'enabled';
        } else if (state.storage === 'switchless') {
            if (nodeCount === 3 || nodeCount === 4) {
                state.storageAutoIp = 'disabled';
            } else if (nodeCount === 2) {
                state.storageAutoIp = 'enabled';
            }
        }
    }

    // 2. Visual Updates (Cards)
    document.querySelectorAll('.option-card').forEach(card => {
        const value = card.getAttribute('data-value');
        const clickFn = card.getAttribute('onclick');
        if (!clickFn) return;
        const categoryMatch = clickFn.match(/selectOption\('([^']+)'/);
        if (!categoryMatch) return;
        const category = categoryMatch[1];
        if (category === 'nodes') return;

        const isSelected = state[category] === value;
        if (isSelected) card.classList.add('selected');
        else card.classList.remove('selected');
    });

    // 3. Node Chips Logic & Visuals
    document.querySelectorAll('.node-chip').forEach(chip => {
        // Disaggregated node counts come from DA3, not these hidden HCI controls.
        if (state.architecture === 'disaggregated') return;
        const clickFn = chip.getAttribute('onclick');
        if (!clickFn) return;
        const valueStr = clickFn.match(/'([^']+)'\)$/)[1];

        let isDisabled = false;

        if (!state.scale) {
            isDisabled = true;
        } else {
            if (state.scale === 'medium') {
                if (valueStr === '16+') isDisabled = true;
            } else if (state.scale === 'rack_aware') {
                if (!['2', '4', '6', '8'].includes(valueStr)) isDisabled = true;
            }
            if (state.scenario === 'disconnected') {
                // Management cluster: fixed at 3 nodes only
                // Workload cluster: allows 1-16 nodes (standard medium scale range)
                if (state.clusterRole === 'management') {
                    if (valueStr !== '3') isDisabled = true;
                } else if (state.clusterRole === 'workload') {
                    if (valueStr === '2') isDisabled = true;
                }
            }
            if (state.scenario === 'm365local') {
                // M365 Local requires minimum 9 nodes
                if (valueStr === '1' || valueStr === '2' || valueStr === '3' || valueStr === '4' || valueStr === '5' || valueStr === '6' || valueStr === '7' || valueStr === '8') {
                    isDisabled = true;
                }
            }
            if (state.scenario === 'm365local') {
                // M365 Local requires minimum 9 nodes
                const nodeNum = parseInt(valueStr, 10);
                if (!isNaN(nodeNum) && nodeNum < 9) isDisabled = true;
                if (valueStr === '1' || valueStr === '2' || valueStr === '3' || valueStr === '4' || valueStr === '5' || valueStr === '6' || valueStr === '7' || valueStr === '8') isDisabled = true;
            }
        }

        if (state.nodes === valueStr) chip.classList.add('selected');
        else chip.classList.remove('selected');

        if (isDisabled) {
            chip.classList.add('disabled');
            if (state.nodes === valueStr) {
                state.nodes = null;
                state.nodeSettings = [];
                chip.classList.remove('selected');
            }
        } else {
            chip.classList.remove('disabled');
        }
        chip.disabled = isDisabled;
        chip.setAttribute('aria-pressed', state.nodes === valueStr ? 'true' : 'false');
    });

    // 4. Global Constraints/Locks
    const cards = {
        region: {
            'azure_commercial': document.querySelector('[data-value="azure_commercial"]'),
            'azure_government': document.querySelector('[data-value="azure_government"]'),
            'azure_china': document.querySelector('[data-value="azure_china"]')
        },
        localInstanceRegion: {
            'east_us': document.querySelector('[data-value="east_us"][onclick*="localInstanceRegion"]'),
            'west_europe': document.querySelector('[data-value="west_europe"][onclick*="localInstanceRegion"]'),
            'australia_east': document.querySelector('[data-value="australia_east"][onclick*="localInstanceRegion"]'),
            'southeast_asia': document.querySelector('[data-value="southeast_asia"][onclick*="localInstanceRegion"]'),
            'india_central': document.querySelector('[data-value="india_central"][onclick*="localInstanceRegion"]'),
            'canada_central': document.querySelector('[data-value="canada_central"][onclick*="localInstanceRegion"]'),
            'japan_east': document.querySelector('[data-value="japan_east"][onclick*="localInstanceRegion"]'),
            'south_central_us': document.querySelector('[data-value="south_central_us"][onclick*="localInstanceRegion"]'),
            'us_gov_arizona': document.querySelector('[data-value="us_gov_arizona"][onclick*="localInstanceRegion"]'),
            'us_gov_virginia': document.querySelector('[data-value="us_gov_virginia"][onclick*="localInstanceRegion"]')
        },
        scale: {
            'medium': document.querySelector('[data-value="medium"]'),
            'rack_aware': document.querySelector('[data-value="rack_aware"]')
        },
        ports: {
            '1': document.querySelector('[data-value="1"][onclick*="\'ports\'"]'),
            '2': document.querySelector('[data-value="2"][onclick*="\'ports\'"]'),
            '4': document.querySelector('[data-value="4"][onclick*="\'ports\'"]'),
            '6': document.querySelector('[data-value="6"][onclick*="\'ports\'"]'),
            '8': document.querySelector('[data-value="8"][onclick*="\'ports\'"]')
        },
        storage: {
            'switched': document.querySelector('[data-value="switched"]'),
            'switchless': document.querySelector('[data-value="switchless"]')
        },
        intent: {
            'all_traffic': document.querySelector('[data-value="all_traffic"][onclick*="intent"]'),
            'mgmt_compute': document.querySelector('[data-value="mgmt_compute"][onclick*="intent"]'),
            'compute_storage': document.querySelector('[data-value="compute_storage"][onclick*="intent"]'),
            'custom': document.querySelector('[data-value="custom"][onclick*="intent"]')
        },
        arc: {
            'arc_gateway': document.querySelector('[data-value="arc_gateway"]'),
            'no_arc': document.querySelector('[data-value="no_arc"]')
        },
        outbound: {
            'public': document.querySelector('[data-value="public"][onclick*="outbound"]'),
            'private': document.querySelector('[data-value="private"][onclick*="outbound"]')
        },
        proxy: {
            'proxy': document.querySelector('[data-value="proxy"]'),
            'no_proxy': document.querySelector('[data-value="no_proxy"]')
        },
        privateEndpoints: {
            'pe_enabled': document.querySelector('[data-value="pe_enabled"]'),
            'pe_disabled': document.querySelector('[data-value="pe_disabled"]')
        },
        ip: {
            'static': document.querySelector('[data-value="static"]'),
            'dhcp': document.querySelector('[data-value="dhcp"]')
        },
        infraVlan: {
            'default': document.querySelector('[data-value="default"][onclick*="infraVlan"]'),
            'custom': document.querySelector('[data-value="custom"][onclick*="infraVlan"]')
        },
        storageAutoIp: {
            'enabled': document.querySelector('[data-value="enabled"][onclick*="storageAutoIp"]'),
            'disabled': document.querySelector('[data-value="disabled"][onclick*="storageAutoIp"]')
        },
        witnessType: {
            'Cloud': document.querySelector('[data-value="Cloud"][onclick*="witnessType"]'),
            'NoWitness': document.querySelector('[data-value="NoWitness"][onclick*="witnessType"]'),
            'Disk': document.querySelector('[data-value="Disk"][onclick*="witnessType"]')
        }
    };

    // Storage Auto IP badges
    // - Switched: Enabled = Recommended
    // - Switchless with 3-4 nodes: Disabled = Required
    // - Switchless with 2 nodes: Enabled = Recommended
    const autoIpBadgeClass = 'badge-recommended';
    const enabledAutoIpCard = cards.storageAutoIp && cards.storageAutoIp.enabled;
    const disabledAutoIpCard = cards.storageAutoIp && cards.storageAutoIp.disabled;

    const clearBadge = (card) => {
        if (!card) return;
        const existing = card.querySelector(`.${autoIpBadgeClass}`);
        if (existing) existing.remove();
    };
    const setBadge = (card, text) => {
        if (!card) return;
        clearBadge(card);
        const badge = document.createElement('span');
        badge.className = autoIpBadgeClass;
        badge.textContent = text;
        card.appendChild(badge);
    };

    clearBadge(enabledAutoIpCard);
    clearBadge(disabledAutoIpCard);

    const nodeCountForBadge = parseInt(state.nodes, 10);
    if (state.storage === 'switched') {
        setBadge(enabledAutoIpCard, 'Recommended');
    } else if (state.storage === 'switchless') {
        if (nodeCountForBadge === 3 || nodeCountForBadge === 4) {
            setBadge(disabledAutoIpCard, 'Required');
        } else if (nodeCountForBadge === 2) {
            setBadge(enabledAutoIpCard, 'Recommended');
        }
    }

    // Reset disabled
    document.querySelectorAll('.option-card').forEach(c => {
        if (!c.closest('#da4-vrf-mode-grid') && !c.closest('#da8-port-count-grid')) {
            c.classList.remove('disabled');
        }
    });
    const proxyText = document.getElementById('proxy-enabled-text');
    if (proxyText) proxyText.innerText = 'Traffic routed through proxy.';

    // NEW: Manage 1-Port Option Visibility
    const portOneOption = document.getElementById('port-option-1');
    if (portOneOption) {
        if (state.nodes === '1') {
            portOneOption.classList.remove('hidden');
        } else {
            portOneOption.classList.add('hidden');
            // If we hid it while it was selected, clear selection
            if (state.ports === '1') {
                state.ports = null;
                portOneOption.classList.remove('selected');
            }
        }
    }

    // Azure Local Instance Region options are constrained by the selected Azure Cloud.
    const localRegionCards = Object.values(cards.localInstanceRegion || {}).filter(Boolean);
    localRegionCards.forEach(c => c.classList.remove('hidden'));
    if (state.region === 'azure_commercial' || state.region === 'azure_government') {
        localRegionCards.forEach(c => {
            const cloud = c.getAttribute('data-cloud');
            if (cloud !== state.region) {
                c.classList.add('hidden');
                c.classList.add('disabled');
                c.classList.remove('selected');
            }
        });

        if (state.localInstanceRegion) {
            const selectedCard = cards.localInstanceRegion[state.localInstanceRegion];
            const selectedCloud = selectedCard ? selectedCard.getAttribute('data-cloud') : null;
            if (selectedCloud && selectedCloud !== state.region) {
                state.localInstanceRegion = null;
            }
        }
    }

    // Sequential Locks
    if (!state.scenario) Object.values(cards.scale).forEach(c => c && c.classList.add('disabled'));

    // Disconnected Logic -> Constraints on Scale
    if (state.scenario === 'disconnected') {
        // Management cluster: fixed at 3 nodes — rack_aware requires 2/4/6/8, so disable it
        if (state.clusterRole === 'management') {
            if (cards.scale.rack_aware) cards.scale.rack_aware.classList.add('disabled');
            if (state.scale === 'rack_aware') state.scale = null;
        }

        // Disconnected does not support Azure China cloud
        if (cards.region && cards.region.azure_china) {
            cards.region.azure_china.classList.add('disabled');
            if (state.region === 'azure_china') {
                state.region = null;
                state.localInstanceRegion = null;
            }
        }

    }

    // M365 Local Logic -> Constraints on Scale
    if (state.scenario === 'm365local') {
        // Only allow Medium (Standard) - block Rack Aware
        if (cards.scale.rack_aware) cards.scale.rack_aware.classList.add('disabled');

        // If invalid scale is selected, deselect it
        if (state.scale === 'rack_aware') state.scale = null;
    }

    // Step 1 -> Region -> Scale
    if (!state.scenario) {
        Object.values(cards.region).forEach(c => c && c.classList.add('disabled'));
        Object.values(cards.localInstanceRegion).forEach(c => c && c.classList.add('disabled'));
        Object.values(cards.scale).forEach(c => c && c.classList.add('disabled'));
    }

    if (!state.region) {
        Object.values(cards.localInstanceRegion).forEach(c => c && c.classList.add('disabled'));
        Object.values(cards.scale).forEach(c => c && c.classList.add('disabled'));
    }

    if (!state.localInstanceRegion) {
        Object.values(cards.scale).forEach(c => c && c.classList.add('disabled'));
    }

    // China Logic
    const chinaWarn = document.getElementById('china-warning');
    if (state.region === 'azure_china') {
        // Hide subsequent steps (from Scale onwards)
        // step-local-region is steps[1] (since step-cloud is steps[0])
        for (let i = 1; i < steps.length; i++) {
            if (steps[i]) steps[i].classList.add('hidden');
        }
        if (chinaWarn) {
            chinaWarn.classList.remove('hidden');
            chinaWarn.classList.add('visible');
        }
        document.getElementById('summary-panel').classList.add('hidden');
    } else {
        if (chinaWarn) {
            chinaWarn.classList.add('hidden');
            chinaWarn.classList.remove('visible');
        }
    }

    // Disconnected scenario info message for Azure Cloud step
    const disconnectedRegionInfo = document.getElementById('disconnected-region-info');
    if (disconnectedRegionInfo) {
        if (state.scenario === 'disconnected') {
            disconnectedRegionInfo.classList.remove('hidden');
            disconnectedRegionInfo.classList.add('visible');
        } else {
            disconnectedRegionInfo.classList.add('hidden');
            disconnectedRegionInfo.classList.remove('visible');
        }
    }

    // Scale -> Nodes handled in loop above
    // NOTE: Do not apply scale-only port limits here.
    // Port requirements depend on node count + storage topology (e.g., 3-node switchless requires >=6 ports).

    // Nodes -> Storage -> Ports
    if (!state.nodes) Object.values(cards.storage).forEach(c => c.classList.add('disabled'));
    // For 1-node clusters, storage is implicitly switched, so enable ports if ToR is selected
    if (!state.storage && state.nodes !== '1') {
        Object.values(cards.ports).forEach(c => c.classList.add('disabled'));
    } else if (state.nodes === '1' && !state.torSwitchCount) {
        Object.values(cards.ports).forEach(c => c.classList.add('disabled'));
    }

    // Step 5 -> Step 5.5 (Storage Pool Configuration)
    const storagePoolCards = {
        'Express': document.querySelector('#step-5-5 [data-value="Express"]'),
        'InfraOnly': document.querySelector('#step-5-5 [data-value="InfraOnly"]'),
        'KeepStorage': document.querySelector('#step-5-5 [data-value="KeepStorage"]')
    };
    if (state.architecture === 'disaggregated') {
        // Disaggregated doesn't use state.ports. InfraOnly is auto-forced; the
        // other two cards are locked visually by syncStoragePoolUi() below.
        Object.values(storagePoolCards).forEach(c => c && c.classList.remove('disabled'));
    } else if (!state.ports) {
        Object.values(storagePoolCards).forEach(c => c && c.classList.add('disabled'));
    } else {
        Object.values(storagePoolCards).forEach(c => c && c.classList.remove('disabled'));
    }

    if (!state.ports) Object.values(cards.intent).forEach(c => c.classList.add('disabled'));

    // Rack Aware constraints:
    // - Storage connectivity must be Switched
    // - Intent must be Mgmt + Compute
    if (state.scale === 'rack_aware') {
        // Storage
        if (cards.storage && cards.storage.switchless) {
            cards.storage.switchless.classList.add('disabled');
            if (state.storage === 'switchless') state.storage = null;
        }
        // Add "Required" badge to Storage Switched card for Rack Aware
        if (cards.storage && cards.storage.switched) {
            if (!cards.storage.switched.querySelector('.badge-required')) {
                const badge = document.createElement('div');
                badge.className = 'badge-required';
                badge.textContent = 'Required';
                cards.storage.switched.appendChild(badge);
            }
        }

        // Intent
        if (cards.intent) {
            ['all_traffic', 'compute_storage', 'custom'].forEach(k => {
                const c = cards.intent[k];
                if (!c) return;
                c.classList.add('disabled');
                c.classList.remove('selected');
            });
            if (state.intent && state.intent !== 'mgmt_compute') {
                state.intent = null;
                state.customIntentConfirmed = false;
                state.storageAutoIp = null;
            }
        }

        // Ports (Step 07): User requirement — Rack Aware supports only 4 ports per node.
        // Keep other options visible but disabled (so users can see they exist).
        if (cards.ports) {
            const card4 = cards.ports['4'];
            ['2', '6', '8'].forEach(k => {
                const c = cards.ports[k];
                if (!c) return;
                c.classList.remove('hidden');
                c.classList.add('disabled');
                c.classList.remove('selected');
            });
            if (card4) {
                card4.classList.remove('hidden');
                // If storage isn't selected yet, global gating will keep ports disabled.
            }
            // Keep state consistent: once storage is selected, force 4 ports.
            if (state.storage && state.ports !== '4') {
                state.ports = '4';
            }
        }
    } else {
        // Remove "Required" badge from Storage Switched when not Rack Aware
        if (cards.storage && cards.storage.switched) {
            const badge = cards.storage.switched.querySelector('.badge-required');
            if (badge) badge.remove();
        }
    }

    // Storage Auto IP selection is part of Step 07 and should only be interactive once an intent is chosen.
    if (!state.intent) {
        Object.values(cards.storageAutoIp).forEach(c => {
            if (!c) return;
            c.classList.add('disabled');
            c.classList.remove('selected');
        });
        state.storageAutoIp = null;
    } else {
        // Ensure enabled when intent exists
        Object.values(cards.storageAutoIp).forEach(c => c && c.classList.remove('disabled'));

        // Constraint: Switchless + 3/4 nodes requires Storage Auto IP Disabled.
        const nodeCount = parseInt(state.nodes, 10);
        const requiresAutoIpDisabled = (state.storage === 'switchless') && (nodeCount === 3 || nodeCount === 4);
        if (requiresAutoIpDisabled) {
            // Force selection.
            state.storageAutoIp = 'disabled';

            // Only allow the Disabled option.
            const enabledCard = cards.storageAutoIp && cards.storageAutoIp.enabled;
            if (enabledCard) {
                enabledCard.classList.add('disabled');
                enabledCard.classList.remove('selected');
                enabledCard.title = 'Required: Switchless 3–4 node clusters must use Storage Auto IP Disabled.';
            }
        }
    }

    // Custom Storage Subnets UI - show when Storage Auto IP is disabled
    const customStorageSubnetsSection = document.getElementById('custom-storage-subnets');
    if (customStorageSubnetsSection) {
        if (state.storageAutoIp === 'disabled') {
            customStorageSubnetsSection.classList.remove('hidden');
            updateCustomStorageSubnetsUI();
        } else {
            customStorageSubnetsSection.classList.add('hidden');
            state.customStorageSubnets = [];
        }
    }

    // Cloud Witness Type: Lock based on cluster configuration
    const witnessLocked = isWitnessTypeLocked();
    const witnessInfoBox = document.getElementById('witness-info');
    const cloudWitnessCard = cards.witnessType && cards.witnessType.Cloud;
    const diskCard = cards.witnessType.Disk;
    diskCard.classList.toggle('hidden', state.architecture !== 'disaggregated');
    diskCard.classList.remove('disabled');
    cloudWitnessCard.querySelector('.badge-required')?.remove();

    if (!state.nodes || isUnsupportedDisconnectedDisaggTotal() || (state.architecture === 'disaggregated' && !(state.disaggRackCount && state.disaggNodesPerRack))) {
        // Disable both cards until a supported topology is selected
        Object.values(cards.witnessType).forEach(c => {
            if (c) {
                c.classList.add('disabled');
                c.title = '';
            }
        });
        // Remove "Required" badge from Cloud card
        if (cloudWitnessCard) {
            const badge = cloudWitnessCard.querySelector('.badge-required');
            if (badge) badge.remove();
        }
        if (witnessInfoBox && isUnsupportedDisconnectedDisaggTotal()) {
            witnessInfoBox.textContent = 'Disconnected operations does not support two-machine deployments. Change the DA3 machine total.';
        }
    } else if (state.daRackAware) {
        cloudWitnessCard.classList.add('disabled');
        cards.witnessType.NoWitness.classList.add('disabled');
        witnessInfoBox.textContent = 'Rack-aware SAN requires Disk witness. Enter the dedicated 1 GB LUN ID in Step 16.';
    } else if (witnessLocked) {
        // Locked to Cloud - disable NoWitness card
        const noWitnessCard = cards.witnessType && cards.witnessType.NoWitness;
        if (noWitnessCard) {
            noWitnessCard.classList.add('disabled');
            noWitnessCard.classList.remove('selected');

            let reason = '';
            if (state.scale === 'rack_aware') {
                reason = 'Rack Aware clusters require Cloud witness';
            } else if (state.nodes === '2') {
                reason = '2-node clusters require Cloud witness';
            }
            noWitnessCard.title = reason;
        }

        // Add "Required" badge to Cloud card when witness is locked
        if (cloudWitnessCard) {
            cloudWitnessCard.classList.remove('disabled');
            if (state.architecture !== 'disaggregated' && !cloudWitnessCard.querySelector('.badge-required')) {
                const badge = document.createElement('div');
                badge.className = 'badge-required';
                badge.textContent = 'Required';
                cloudWitnessCard.appendChild(badge);
            }
        }

        // Update info box
        if (witnessInfoBox) {
            witnessInfoBox.textContent = state.architecture === 'disaggregated'
                ? 'Choose Cloud or Disk witness for two SAN machines. Disk requires a dedicated 1 GB LUN in Step 16.'
                : `Cloud witness is required for ${state.scale === 'rack_aware' ? 'Rack Aware clusters' : '2-node clusters'}.`;
        }
    } else {
        // Not locked - enable the available cards
        Object.values(cards.witnessType).forEach(c => {
            if (c) {
                c.classList.remove('disabled');
                c.title = '';
            }
        });

        // Remove "Required" badge from Cloud card when not locked
        if (cloudWitnessCard) {
            const badge = cloudWitnessCard.querySelector('.badge-required');
            if (badge) badge.remove();
            if (state.scenario === 'disconnected') {
                cloudWitnessCard.classList.add('disabled');
                cloudWitnessCard.title = 'Disconnected operations does not support Cloud witness';
            }
        }

        // Update info box
        if (witnessInfoBox) {
            witnessInfoBox.textContent = state.scenario === 'disconnected'
                ? 'Disconnected operations does not support Cloud witness.'
                : 'The witness type is automatically determined based on your cluster configuration.';
        }
    }

    if (!state.intent && state.architecture !== 'disaggregated') {
        document.querySelectorAll('#outbound-connected .option-card').forEach(c => c.classList.add('disabled'));
        document.querySelectorAll('#outbound-disconnected .option-card').forEach(c => c.classList.add('disabled'));
    }

    // Step 6 -> 7 -> 8 (Arc)
    if (state.scenario === 'disconnected') {
        Object.values(cards.arc).forEach(c => c.classList.add('disabled'));
        // Force Arc Gateway to be disabled for disconnected scenarios
        if (state.arc !== 'no_arc') {
            state.arc = 'no_arc';
        }
    } else {
        if (!state.outbound) Object.values(cards.arc).forEach(c => c.classList.add('disabled'));
    }

    // Step 8 -> 9 (Proxy)
    if (state.scenario === 'disconnected') {
        if (!state.outbound) Object.values(cards.proxy).forEach(c => c.classList.add('disabled'));
    } else {
        if (!state.arc) Object.values(cards.proxy).forEach(c => c.classList.add('disabled'));
    }

    // Step 9 -> 9b (Private Endpoints)
    if (!state.proxy) {
        Object.values(cards.privateEndpoints).forEach(c => c && c.classList.add('disabled'));
    } else {
        Object.values(cards.privateEndpoints).forEach(c => c && c.classList.remove('disabled'));
    }

    // Show/hide Private Endpoints service selection based on state
    const peSelection = document.getElementById('private-endpoints-selection');
    const peInfo = document.getElementById('private-endpoints-info');
    if (peSelection) {
        if (state.privateEndpoints === 'pe_enabled') {
            peSelection.classList.remove('hidden');
        } else {
            peSelection.classList.add('hidden');
        }
    }
    if (peInfo) {
        if (state.privateEndpoints === 'pe_enabled') {
            peInfo.classList.remove('hidden');
        } else {
            peInfo.classList.add('hidden');
        }
    }

    // Azure Gov Constraint
    if (state.region === 'azure_government') {
        cards.arc['arc_gateway'].classList.add('disabled');
        if (state.arc === 'arc_gateway') state.arc = null;
        if (cards.outbound.private) {
            cards.outbound.private.classList.add('disabled');
            cards.outbound.private.classList.remove('selected');
            cards.outbound.private.title = 'Private Path requires Arc Gateway, which is unavailable for Azure Government in this Designer.';
        }
        clearUnsupportedPrivatePath(state);
        cards.arc.arc_gateway.classList.remove('selected');
        cards.proxy.proxy.classList.remove('selected');
    } else if (cards.outbound.private) {
        cards.outbound.private.title = '';
    }

    // Step 9b -> Step 10 (IP): Depends on privateEndpoints selection
    if (!state.privateEndpoints) Object.values(cards.ip).forEach(c => c.classList.add('disabled'));

    if (!state.ip) {
        Object.values(cards.infraVlan).forEach(c => {
            if (!c) return;
            c.classList.add('disabled');
            c.classList.remove('selected');
        });
        if (state.infraVlan !== null) {
            state.infraVlan = null;
            state.infraVlanId = null;
            const vlanInfo = document.getElementById('infra-vlan-info');
            const vlanCustom = document.getElementById('infra-vlan-custom');
            const vlanInput = document.getElementById('infra-vlan-id');
            if (vlanInfo) vlanInfo.classList.add('hidden');
            if (vlanInfo) vlanInfo.classList.remove('visible');
            if (vlanCustom) vlanCustom.classList.add('hidden');
            if (vlanCustom) vlanCustom.classList.remove('visible');
            if (vlanInput) {
                vlanInput.value = '';
                vlanInput.setCustomValidity('');
            }
        }
    } else {
        Object.values(cards.infraVlan).forEach(c => c && c.classList.remove('disabled'));
        if (!state.infraVlan) {
            state.infraVlan = 'default';
        }
    }

    // Disaggregated: Auto-set Infrastructure VLAN from DA4 management VLAN mode
    if (state.architecture === 'disaggregated' && state.ip) {
        const mgmtVlanId = state.disaggVlans ? state.disaggVlans.mgmt : null;
        const daNotice = document.getElementById('infra-vlan-da-notice');
        const daNoticeText = document.getElementById('infra-vlan-da-notice-text');
        if (daNotice) { daNotice.classList.remove('hidden'); }
        if (state.disaggMgmtVlanMode === 'trunk') {
            // Trunk → Custom VLAN with the VLAN ID from DA4
            state.infraVlan = 'custom';
            state.infraVlanId = mgmtVlanId;
            if (cards.infraVlan['default']) {
                cards.infraVlan['default'].classList.add('disabled');
                cards.infraVlan['default'].classList.remove('selected');
            }
            if (cards.infraVlan['custom']) {
                cards.infraVlan['custom'].classList.remove('disabled');
                cards.infraVlan['custom'].classList.add('selected');
            }
            // Show custom VLAN input pre-filled and disabled
            const vlanCustom = document.getElementById('infra-vlan-custom');
            const vlanInput = document.getElementById('infra-vlan-id');
            const vlanInfo = document.getElementById('infra-vlan-info');
            if (vlanCustom) { vlanCustom.classList.remove('hidden'); vlanCustom.classList.add('visible'); }
            if (vlanInput) { vlanInput.value = mgmtVlanId || ''; vlanInput.disabled = true; }
            if (vlanInfo) { vlanInfo.classList.remove('hidden'); vlanInfo.classList.add('visible'); }
            if (daNoticeText) daNoticeText.textContent = 'Management VLAN is set to Trunk mode on DA4. Custom VLAN ' + (mgmtVlanId || '') + ' is applied — the host NICs will tag management traffic with this VLAN ID.';
        } else {
            // Access → Default VLAN, show the native VLAN ID from DA4
            state.infraVlan = 'default';
            state.infraVlanId = null;
            if (cards.infraVlan['custom']) {
                cards.infraVlan['custom'].classList.add('disabled');
                cards.infraVlan['custom'].classList.remove('selected');
            }
            if (cards.infraVlan['default']) {
                cards.infraVlan['default'].classList.remove('disabled');
                cards.infraVlan['default'].classList.add('selected');
            }
            // Hide custom VLAN input
            const vlanCustom = document.getElementById('infra-vlan-custom');
            const vlanInput = document.getElementById('infra-vlan-id');
            const vlanInfo = document.getElementById('infra-vlan-info');
            if (vlanCustom) { vlanCustom.classList.add('hidden'); vlanCustom.classList.remove('visible'); }
            if (vlanInput) { vlanInput.value = ''; vlanInput.disabled = true; }
            if (vlanInfo) { vlanInfo.classList.add('hidden'); vlanInfo.classList.remove('visible'); }
            if (daNoticeText) daNoticeText.textContent = 'Management VLAN is set to Access mode on DA4. The host sends untagged traffic (VLAN ID 0) — the TOR switch assigns it to native VLAN ' + (mgmtVlanId || '') + ' internally.';
        }
    } else {
        const daNotice = document.getElementById('infra-vlan-da-notice');
        if (daNotice) daNotice.classList.add('hidden');
    }

    // Step 11 -> Step 13 (Active Directory)
    const adCards = {
        'azure_ad': document.querySelector('[data-value="azure_ad"]'),
        'local_identity': document.getElementById('ad-local-identity-card')
    };
    // Check if infra is properly set (not just truthy, but has start and end)
    if (!state.infra || !state.infra.start || !state.infra.end) {
        Object.values(adCards).forEach(c => c && c.classList.add('disabled'));
    } else {
        // Enable Azure AD card when infra is properly set
        if (adCards.azure_ad) adCards.azure_ad.classList.remove('disabled');
    }

    // Disconnected scenario: Only Active Directory is allowed (disable Local Identity)
    // Rack Aware: Only Active Directory is allowed (disable Local Identity)
    if (state.scenario === 'disconnected' || state.scale === 'rack_aware') {
        if (adCards.local_identity) {
            adCards.local_identity.classList.add('disabled');
            adCards.local_identity.style.opacity = '0.5';
            adCards.local_identity.style.pointerEvents = 'none';
        }
        // Force Active Directory if Local Identity was selected
        if (state.activeDirectory === 'local_identity') {
            state.activeDirectory = null;
        }
    } else {
        // Only enable local_identity if infra is properly set
        if (adCards.local_identity) {
            if (state.infra && state.infra.start && state.infra.end) {
                adCards.local_identity.classList.remove('disabled');
                adCards.local_identity.style.opacity = '';
                adCards.local_identity.style.pointerEvents = '';
            } else {
                adCards.local_identity.classList.add('disabled');
                adCards.local_identity.style.opacity = '0.5';
                adCards.local_identity.style.pointerEvents = 'none';
            }
        }
    }

    // ADFS Server section visibility
    const adfsSection = document.getElementById('adfs-server-section');
    if (adfsSection) {
        if (state.scenario === 'disconnected' && state.activeDirectory === 'azure_ad' && state.clusterRole === 'management') {
            adfsSection.classList.remove('hidden');
        } else {
            adfsSection.classList.add('hidden');
        }
    }

    // AD Domain section - restore visibility and input values for Resume/Import
    const adDomainSection = document.getElementById('ad-domain-section');
    const adDomainInput = document.getElementById('ad-domain');
    const adOuPathInput = document.getElementById('ad-ou-path');
    const adfsServerInput = document.getElementById('adfs-server-name');
    if (adDomainSection && state.activeDirectory === 'azure_ad') {
        adDomainSection.classList.remove('hidden');
        // Restore input values from state
        if (adDomainInput && state.adDomain && !adDomainInput.value) {
            adDomainInput.value = state.adDomain;
        }
        if (adOuPathInput && state.adOuPath && !adOuPathInput.value) {
            adOuPathInput.value = state.adOuPath;
        }
        if (adfsServerInput && state.adfsServerName && !adfsServerInput.value) {
            adfsServerInput.value = state.adfsServerName;
        }
    }

    // DNS Configuration section - restore visibility for Resume/Import
    const dnsConfigSection = document.getElementById('dns-config-section');
    const dnsConfigTitle = document.getElementById('dns-config-title');
    const localDnsZone = document.getElementById('local-dns-zone');
    if (dnsConfigSection && state.activeDirectory) {
        dnsConfigSection.classList.remove('hidden');
        // Show/hide Local DNS Zone based on identity type
        if (localDnsZone) {
            if (state.activeDirectory === 'local_identity') {
                localDnsZone.classList.remove('hidden');
                if (dnsConfigTitle) dnsConfigTitle.classList.add('hidden');
            } else {
                localDnsZone.classList.add('hidden');
                if (dnsConfigTitle) dnsConfigTitle.classList.remove('hidden');
            }
        }
    }

    // Step 13 -> Step 13.5 (Security Configuration)
    const securityCards = {
        'recommended': document.querySelector('#step-13-5 [data-value="recommended"]'),
        'customized': document.querySelector('#step-13-5 [data-value="customized"]')
    };
    if (!state.activeDirectory) {
        Object.values(securityCards).forEach(c => c && c.classList.add('disabled'));
    } else {
        Object.values(securityCards).forEach(c => c && c.classList.remove('disabled'));
    }

    // Step 13.5 -> Step 14 (SDN)
    const sdnCheckboxes = document.querySelectorAll('.sdn-feature-card input[type="checkbox"]');
    if (!state.securityConfiguration) {
        sdnCheckboxes.forEach(cb => {
            cb.disabled = true;
            cb.parentElement.style.opacity = '0.5';
        });
    } else {
        sdnCheckboxes.forEach(cb => {
            cb.disabled = false;
            cb.parentElement.style.opacity = '1';
        });
    }

    const infraInputCidr = document.getElementById('infra-cidr');
    const infraInputStart = document.getElementById('infra-ip-start');
    const infraInputEnd = document.getElementById('infra-ip-end');
    const infraInputGateway = document.getElementById('infra-default-gateway');
    if (infraInputStart && infraInputEnd) {
        if (!state.ip) {
            if (infraInputCidr) {
                infraInputCidr.disabled = true;
                infraInputCidr.parentElement.style.opacity = '0.5';
            }
            infraInputStart.disabled = true;
            infraInputEnd.disabled = true;
            infraInputStart.parentElement.style.opacity = '0.5';
            infraInputEnd.parentElement.style.opacity = '0.5';
            // Disable Default Gateway when no IP type is selected (#98).
            // Keeps compositing/opacity consistent with sibling inputs,
            // preventing Safari hit-testing quirks on the gateway field.
            if (infraInputGateway) {
                infraInputGateway.disabled = true;
                infraInputGateway.parentElement.style.opacity = '0.5';
            }
        } else {
            if (infraInputCidr) {
                infraInputCidr.disabled = false;
                infraInputCidr.parentElement.style.opacity = '1';
            }
            infraInputStart.disabled = false;
            infraInputEnd.disabled = false;
            infraInputStart.parentElement.style.opacity = '1';
            infraInputEnd.parentElement.style.opacity = '1';
            // Restore Default Gateway parent opacity; the DHCP/Static
            // enable/disable logic later in updateUI() controls .disabled.
            if (infraInputGateway) {
                infraInputGateway.parentElement.style.opacity = '1';
            }
        }

        // Restore input values from state (for Resume/Import functionality)
        // Always restore from state to ensure values are populated
        if (infraInputCidr && state.infraCidr) {
            infraInputCidr.value = state.infraCidr;
        }
        if (state.infra) {
            if (state.infra.start && infraInputStart) {
                infraInputStart.value = state.infra.start;
            }
            if (state.infra.end && infraInputEnd) {
                infraInputEnd.value = state.infra.end;
            }
            if (infraInputEnd) {
                if (state.infraPoolEndAuto) {
                    infraInputEnd.dataset.autoMinimumEnd = 'true';
                } else {
                    delete infraInputEnd.dataset.autoMinimumEnd;
                }
            }
        }
        if (infraInputGateway && state.infraGateway) {
            infraInputGateway.value = state.infraGateway;
        }
        renderInfraProxyField();
    }


    // RULE 1: Nodes -> Storage
    const contextDiv = document.getElementById('nodes-context');
    const countDisplay = document.getElementById('nodes-count-display');
    const implicationDisplay = document.getElementById('nodes-implication');

    if (state.nodes) {
        contextDiv.classList.add('visible');
        countDisplay.innerText = state.nodes;
        const nodeVal = state.nodes === '16+' ? 17 : parseInt(state.nodes);
        if (nodeVal >= 5) {
            cards.storage['switchless'].classList.add('disabled');
            if (state.storage === 'switchless') state.storage = null;
            implicationDisplay.innerText = 'Requires Switched Storage.';
            implicationDisplay.style.color = 'var(--accent-purple)';
        } else {
            implicationDisplay.innerText = 'Supports Switchless & Switched.';
            implicationDisplay.style.color = 'var(--success)';
        }
    } else {
        contextDiv.classList.remove('visible');
    }

    // Conditional UI: switchless link-mode block is no longer shown (was Low Capacity only).
    (function updateSwitchlessLinkModeUi() {
        const linkModeBlock = document.getElementById('switchless-link-mode');
        if (!linkModeBlock) return;
        linkModeBlock.classList.add('hidden');
        state.switchlessLinkMode = null;
    })();

    // Conditional UI: Storage Switched + Hyperconverged -> ToR Switch Count (Single/Dual)
    // Also show for 1-node clusters (using implicit switched storage)
    (function updateTorSwitchCountUi() {
        const torBlock = document.getElementById('tor-switch-count');
        if (!torBlock) return;

        const n = state.nodes ? parseInt(state.nodes, 10) : NaN;
        const isStorageSwitched = state.storage === 'switched';
        const isHyperconverged = state.scale === 'medium';
        const isSingleNode = n === 1;

        // Show ToR selection for: 1-node clusters OR (storage switched + hyperconverged)
        const shouldShow = (isSingleNode && isHyperconverged) || (isStorageSwitched && isHyperconverged && !isNaN(n) && n >= 1);

        const singleOption = document.getElementById('tor-single-option');
        const dualOption = document.getElementById('tor-dual-option');
        const singleDisabledInfo = document.getElementById('tor-single-disabled-info');

        if (shouldShow) {
            torBlock.classList.remove('hidden');

            // For 4+ nodes on Hyperconverged (medium scale), only Dual ToR is allowed
            const singleDisabled = (state.scale === 'medium' && n >= 4);

            if (singleOption) {
                if (singleDisabled) {
                    singleOption.classList.add('disabled');
                    singleOption.title = 'Single ToR Switch is not supported for 4+ node Hyperconverged clusters';
                } else {
                    singleOption.classList.remove('disabled');
                    singleOption.title = '';
                }
            }

            // Show/hide the info box explaining why Single ToR is disabled
            if (singleDisabledInfo) {
                if (singleDisabled) {
                    singleDisabledInfo.classList.remove('hidden');
                    singleDisabledInfo.classList.add('visible');
                } else {
                    singleDisabledInfo.classList.add('hidden');
                    singleDisabledInfo.classList.remove('visible');
                }
            }

            if (dualOption) {
                dualOption.classList.remove('disabled');
            }

            // Auto-select: Single for 1-node clusters, Dual for others (or if Single is disabled)
            if (!state.torSwitchCount) {
                state.torSwitchCount = isSingleNode ? 'single' : 'dual';
            } else if (singleDisabled && state.torSwitchCount === 'single') {
                state.torSwitchCount = 'dual';
            }

            // Update visual selection
            if (singleOption) singleOption.classList.toggle('selected', state.torSwitchCount === 'single');
            if (dualOption) dualOption.classList.toggle('selected', state.torSwitchCount === 'dual');
        } else {
            torBlock.classList.add('hidden');
            state.torSwitchCount = null;
            // Also hide the info box when ToR section is hidden
            if (singleDisabledInfo) {
                singleDisabledInfo.classList.add('hidden');
                singleDisabledInfo.classList.remove('visible');
            }
        }
    })();

    // New Rule: Storage (Switchless) -> Ports Constraints
    if (state.storage === 'switchless' && state.nodes) {
        const n = parseInt(state.nodes);
        if (n === 2) {
            cards.ports['1'].classList.add('disabled');
            cards.ports['2'].classList.add('disabled');
            if (state.ports === '2') state.ports = null;
            if (state.ports === '1') state.ports = null;
        } else if (n === 3) {
            // 3-node switchless requires 2 teamed ports (mgmt/compute) + 4 standalone RDMA ports (storage) = 6 physical ports.
            // Therefore, 2 and 4 ports are never valid for this topology.
            cards.ports['1'].classList.add('disabled');
            cards.ports['2'].classList.add('disabled');
            cards.ports['4'].classList.add('disabled');
            // Only 6 ports is valid for 3-node switchless.
            cards.ports['8'].classList.add('disabled');
            if (state.ports === '1' || state.ports === '2' || state.ports === '4' || state.ports === '8') state.ports = null;
        } else if (n === 4) {
            // Require 8+ ports
            cards.ports['1'].classList.add('disabled');
            cards.ports['2'].classList.add('disabled');
            cards.ports['4'].classList.add('disabled');
            cards.ports['6'].classList.add('disabled');
            if (state.ports !== '8') state.ports = null;
        }
    }

    // Recommendation Rule: 2+ nodes + Storage Switched -> Recommend 4 Ports
    const port4Card = cards.ports['4'];
    const badgeClass = 'badge-recommended';
    const portsBadgeSelector = `.${badgeClass}[data-source="ports"]`;
    const existingPortsBadge = port4Card ? port4Card.querySelector(portsBadgeSelector) : null;

    const nForPortsBadge = state.nodes ? parseInt(state.nodes, 10) : NaN;

    // Show "Recommended" for 2+ nodes with Storage Switched
    const isMultiNodeSwitched = !isNaN(nForPortsBadge) && nForPortsBadge >= 2 && state.storage === 'switched';

    if (isMultiNodeSwitched) {
        // 2+ nodes with Storage Switched: recommend 4 ports
        if (!existingPortsBadge && port4Card && !port4Card.classList.contains('disabled')) {
            const badge = document.createElement('div');
            badge.className = badgeClass;
            badge.dataset.source = 'ports';
            port4Card.appendChild(badge);
        }
        if (port4Card && !port4Card.classList.contains('disabled')) {
            (port4Card.querySelector(portsBadgeSelector)).innerText = 'Recommended';
        }
    } else {
        if (existingPortsBadge) {
            existingPortsBadge.remove();
        }
    }

    // Recommendation Rule: 4 Ports -> Mgmt + Compute intent recommended
    const mgmtComputeCard = cards.intent['mgmt_compute'];
    if (mgmtComputeCard) {
        const selector = `.${badgeClass}[data-source="intent"]`;
        let intentBadge = mgmtComputeCard.querySelector(selector);

        // Recommend Mgmt + Compute intent when 4 ports are selected.
        if (state.ports === '4') {
            if (!intentBadge) {
                intentBadge = document.createElement('div');
                intentBadge.className = badgeClass;
                intentBadge.dataset.source = 'intent';
                mgmtComputeCard.appendChild(intentBadge);
            }
            intentBadge.innerText = 'Recommended';
        } else if (intentBadge) {
            intentBadge.remove();
        }
    }

    // RDMA Explanation & Port Configuration
    const portsExp = document.getElementById('ports-explanation');
    const portConfigSec = document.getElementById('port-configuration');
    const rdmaWarn = document.getElementById('rdma-validation-warning');

    if (state.ports) {
        portsExp.classList.add('visible');
        portConfigSec.classList.add('visible');

        // Hardware requirement note (Step 07)
        // Keep the header consistent with the static HTML, but tailor the content
        // to the selected topology.
        if (portsExp) {
            const header = '<strong style="color: var(--accent-purple);">Hardware Requirement</strong>';
            const rdmaSentence = 'For multi-node clusters, at least two network ports must be RDMA-capable (iWARP/RoCEv2) to support high-performance Storage traffic.';

            const n = parseInt(state.nodes, 10);
            const isSwitchless = state.storage === 'switchless';

            // User request:
            // - Remove the generic RDMA sentence for switchless 3- and 4-node flows.
            // - Ensure 4-node switchless + 8 ports does not reuse the 3-node text.
            let includeRdmaSentence = true;
            let topologySentence = '';

            if (isSwitchless && (n === 3 || n === 4)) {
                includeRdmaSentence = false;
                if (n === 3) {
                    topologySentence = 'For a 3-node Switchless deployment, you need at least 6 physical ports per node: two teamed ports for management/compute plus four standalone RDMA ports for storage.';
                } else {
                    topologySentence = 'For a 4-node Switchless deployment, you need 8 physical ports per node: two teamed ports for management/compute plus six standalone RDMA ports for storage.';
                }
            }

            let html = header;
            if (includeRdmaSentence) {
                html += '\n' + rdmaSentence;
            }
            if (topologySentence) {
                html += '<br><br>\n' + topologySentence;
            }
            portsExp.innerHTML = html;
        }

        // Convert to number, usually '2','4','6'. '6' means 6+. '1' is 1.
        let pCount = parseInt(state.ports);
        if (state.ports === '6') pCount = 6;

        // Render if not already rendered or if count changed?
        // For simplicity, re-render if count mismatch or empty
        // We need to persist config though.
        // Initial setup of state.portConfig if null
        if (!state.portConfig || state.portConfig.length !== pCount) {
            const isStandard = state.scale === 'medium';
            const isSingleNode = state.nodes === '1';

            const isSwitchless3NodeStandard =
                isStandard &&
                state.storage === 'switchless' &&
                parseInt(state.nodes, 10) === 3;

            const defaultRdmaEnabled = true;
            const defaultRdmaMode = 'RoCEv2';
            // Single-node defaults to 10GbE, otherwise 25GbE
            const defaultPortSpeed = isSingleNode ? '10GbE' : '25GbE';

            // Preserve existing port configs (including custom names) when count changes
            const existingConfig = Array.isArray(state.portConfig) ? state.portConfig : [];

            // Reset confirmation when port count changes
            state.portConfigConfirmed = false;

            state.portConfig = Array(pCount).fill().map((_, idx) => {
                // Special default: 3-node switchless standard uses non-RDMA teamed ports for Mgmt+Compute.
                // Keep Port 1-2 non-RDMA by default; enable RDMA on the remaining ports.
                const rdmaEnabled = (isSwitchless3NodeStandard && idx < 2) ? false : defaultRdmaEnabled;
                const defaults = {
                    speed: defaultPortSpeed,
                    rdma: rdmaEnabled,
                    rdmaMode: rdmaEnabled ? defaultRdmaMode : 'Disabled',
                    rdmaManual: false,
                    customName: null
                };

                // Merge existing config with defaults (preserves customName and other user settings)
                if (existingConfig[idx]) {
                    return {
                        ...defaults,
                        ...existingConfig[idx]
                    };
                }
                return defaults;
            });
        } else {
            // If the user changes earlier choices (scale/nodes/storage) after portConfig was created,
            // keep the defaults aligned for 3-node switchless standard unless the user manually changed a port.
            const isStandard = state.scale === 'medium';
            const isSingleNode = state.nodes === '1';
            const isSwitchless3NodeStandard =
                isStandard &&
                state.storage === 'switchless' &&
                parseInt(state.nodes, 10) === 3;
            const defaultRdmaEnabled = true;
            const defaultRdmaMode = 'RoCEv2';

            // Single-node default RDMA alignment (speed is NOT overridden — user may change it).
            if (isSingleNode) {
                for (let idx = 0; idx < pCount; idx++) {
                    const pc = state.portConfig[idx];
                    if (!pc) continue;
                    if (!pc.rdmaManual) {
                        pc.rdma = true;
                        pc.rdmaMode = 'RoCEv2';
                    }
                }
            }

            if (isSwitchless3NodeStandard) {
                for (let idx = 0; idx < pCount; idx++) {
                    const pc = state.portConfig[idx];
                    if (!pc || pc.rdmaManual === true) continue;

                    const shouldBeNonRdma = idx < 2;
                    const rdmaEnabled = shouldBeNonRdma ? false : defaultRdmaEnabled;
                    pc.rdma = rdmaEnabled;
                    pc.rdmaMode = rdmaEnabled ? defaultRdmaMode : 'Disabled';
                }
            }
        }

        renderPortConfiguration(pCount);

        // Step 07 validation: require a minimum number of RDMA ports.
        if (rdmaWarn) {
            const requiredRdma = getRequiredRdmaPortCount();
            const cfg = Array.isArray(state.portConfig) ? state.portConfig : [];
            const rdmaEnabled = cfg.filter(p => p && p.rdma === true).length;
            if (state.rdmaGuardMessage) {
                rdmaWarn.innerHTML = '<strong style="color:#ffc107;">' + escapeHtml(state.rdmaGuardMessage) + '</strong>';
                rdmaWarn.classList.remove('hidden');
                rdmaWarn.classList.add('visible');
                state.rdmaGuardMessage = null;
            } else if (requiredRdma > 0 && rdmaEnabled < requiredRdma) {
                rdmaWarn.innerHTML = '<strong style="color:#ffc107;">⚠ Not supported</strong><br>At least ' + escapeHtml(String(requiredRdma)) + ' port(s) must be RDMA capable. Update Port Configuration to enable RDMA on at least ' + escapeHtml(String(requiredRdma)) + ' port(s).';
                rdmaWarn.classList.remove('hidden');
                rdmaWarn.classList.add('visible');
            } else {
                rdmaWarn.classList.add('hidden');
                rdmaWarn.classList.remove('visible');
                rdmaWarn.innerHTML = '';
            }
        }

        // HARD BLOCK (Step 07): If RDMA requirements are not met, do not allow the user
        // to proceed to Step 08 (Intent) or beyond.
        try {
            const requiredRdma = getRequiredRdmaPortCount();
            const cfg = Array.isArray(state.portConfig) ? state.portConfig : [];
            const rdmaEnabled = cfg.filter(p => p && p.rdma === true).length;
            const rdmaOk = (requiredRdma <= 0) || (rdmaEnabled >= requiredRdma);
            if (!rdmaOk) {
                // Clear downstream state so progress gates don't advance.
                state.intent = null;
                state.customIntentConfirmed = false;
                state.storageAutoIp = null;
                state.outbound = null;
                state.arc = null;
                state.proxy = null;
                state.ip = null;
                state.infraVlan = null;
                state.infraVlanId = null;

                // Disable intent cards.
                Object.values(cards.intent).forEach(c => {
                    c.classList.add('disabled');
                    c.classList.remove('selected');
                });
            }
        } catch (e) {
            // ignore
        }

        // HARD BLOCK (Step 07): If port configuration is not confirmed, do not allow
        // the user to proceed to Step 08 (Intent) or beyond.
        if (state.portConfigConfirmed !== true) {
            // Clear downstream state so progress gates don't advance.
            state.intent = null;
            state.customIntentConfirmed = false;
            state.storageAutoIp = null;
            state.outbound = null;
            state.arc = null;
            state.proxy = null;
            state.ip = null;
            state.infraVlan = null;
            state.infraVlanId = null;

            // Disable intent cards.
            Object.values(cards.intent).forEach(c => {
                c.classList.add('disabled');
                c.classList.remove('selected');
            });
        }
    } else {
        portsExp.classList.remove('visible');
        portConfigSec.classList.remove('visible');
        state.portConfig = null;
        state.portConfigConfirmed = false;

        if (rdmaWarn) {
            rdmaWarn.classList.add('hidden');
            rdmaWarn.classList.remove('visible');
            rdmaWarn.innerHTML = '';
        }
    }


    // RULE 2: Ports -> Storage & Intents
    // 1 Port LOGIC
    if (state.ports === '1') {
        // 1 Node has no east-west, so switchless is moot, but typically single node is 'switched' (north-south) or just direct.
        // Let's disable switchless to avoid confusion, or does it matter?
        // Actually, let's lock Storage to Switched for simplicity?
        cards.storage['switchless'].classList.add('disabled');
        if (state.storage === 'switchless') state.storage = null;

        // Intent rules for 1 port
        // Default: All Traffic (and Custom) only.
        cards.intent['compute_storage'].classList.add('disabled');

        cards.intent['mgmt_compute'].classList.add('disabled');
        // Allow All Traffic (Converged) and Custom.
        if (state.intent !== 'all_traffic' && state.intent !== 'custom') state.intent = null;
    }

    if (state.ports === '2') {
        cards.storage['switchless'].classList.add('disabled');
        if (state.storage === 'switchless') state.storage = null;

        cards.intent['compute_storage'].classList.add('disabled');
        cards.intent['custom'].classList.add('disabled');

        cards.intent['mgmt_compute'].classList.add('disabled');
        if (state.intent !== 'all_traffic') state.intent = null;
    }
    if (state.ports === '4') {
        // NOTE: Single-node clusters can use Custom intent with 4+ ports, so skip this for them
        if (state.nodes !== '1') {
            cards.intent['custom'].classList.add('disabled');
            if (state.intent === 'custom') state.intent = null;
        }
    }

    // RULE 4: Outbound -> Arc & Proxy
    if (state.storage === 'switchless') {
        const nSwitchless = parseInt(state.nodes, 10);

        cards.intent['all_traffic'].classList.add('disabled');
        if (state.intent === 'all_traffic') state.intent = null;
        cards.intent['compute_storage'].classList.add('disabled');
        if (state.intent === 'compute_storage') state.intent = null;

        // Switchless 4-node uses all 8 ports for the required topology.
        // In this scenario, only Mgmt + Compute intent is allowed.
        if (nSwitchless === 4 && state.ports === '8') {
            cards.intent['custom'].classList.add('disabled');
            cards.intent['all_traffic'].classList.add('disabled');
            cards.intent['compute_storage'].classList.add('disabled');
            if (state.intent !== 'mgmt_compute') {
                state.intent = 'mgmt_compute';
                state.customIntentConfirmed = false;
            }
        }
    }

    // RULE: 1-node clusters follow the same intent rules as multi-node clusters.
    // Storage intent is now supported for single-node deployments.
    // Custom intent requires 4+ ports for proper adapter separation.
    if (state.nodes === '1') {
        const portCount = parseInt(state.ports, 10);

        // Allow Custom only with 4+ ports (for separate Mgmt and Compute adapters)
        if (isNaN(portCount) || portCount < 4) {
            cards.intent['custom'].classList.add('disabled');
            // If custom is selected but ports < 4, reset to mgmt_compute
            if (state.intent === 'custom') {
                state.intent = 'mgmt_compute';
                state.customIntentConfirmed = false;
            }
        } else {
            // Explicitly enable Custom for single node with 4+ ports (override earlier rules)
            cards.intent['custom'].classList.remove('disabled');
        }
    }

    // RULE 4: Outbound -> Arc & Proxy
    if (state.outbound === 'private') {
        cards.arc['no_arc'].classList.add('disabled');
        if (state.arc !== 'arc_gateway') { state.arc = 'arc_gateway'; cards.arc['arc_gateway'].classList.add('selected'); }

        cards.proxy['no_proxy'].classList.add('disabled');
        if (proxyText) proxyText.innerText = 'Azure Firewall Explicit Proxy';
        if (state.proxy !== 'proxy') { state.proxy = 'proxy'; cards.proxy['proxy'].classList.add('selected'); }
    }

    // RULE 5: Intent Explanation & Visualization
    const intentExp = document.getElementById('intent-explanation');
    const nicVis = document.getElementById('nic-visualizer');
    const rdmaIntentWarn = document.getElementById('rdma-intent-warning');
    const intentOverrides = document.getElementById('intent-overrides');
    const intentOverridesContainer = document.getElementById('intent-overrides-container');

    if (state.intent) {
        intentExp.classList.add('visible');
        let text = '';
        const portCount = parseInt(state.ports);

        if (state.intent === 'all_traffic') {
            text = '<strong>Fully Converged Network</strong><br>All traffic types (Management, Compute, Storage) are permanently grouped onto a single SET team.';
        } else if (state.intent === 'mgmt_compute') {
            const isStandard = state.scale === 'medium';
            const assignment = getMgmtComputeNicAssignment(portCount);
            if (isStandard && portCount > 2 && !assignment.allRdma) {
                text = '<strong>Converged Mgmt & Compute + Dedicated Storage</strong><br>Mgmt/Compute use the first two non-RDMA ports. Storage uses the remaining ports.';
            } else {
                text = `<strong>Converged Mgmt & Compute + Dedicated Storage</strong><br>Mgmt/Compute share Pair 1. Storage uses Pair 2${portCount > 4 ? '+' : ''}.`;
            }
        } else if (state.intent === 'compute_storage') {
            text = `<strong>Converged Compute & Storage + Dedicated Mgmt</strong><br>Mgmt on Pair 1. Compute/Storage share Pair 2${portCount > 4 ? '+' : ''}.`;
        } else if (state.intent === 'custom') {
            text = '<strong>Custom Configuration</strong><br>Use the drag & drop interface below to assign adapters to traffic intents.';
        }
        intentExp.innerHTML = text;

        // Intent overrides UI (per intent NIC set)
        if (intentOverrides && intentOverridesContainer) {
            const allowOverrides = (state.intent !== 'custom') || !!state.customIntentConfirmed || !!state.adapterMappingConfirmed;
            if (!allowOverrides) {
                intentOverrides.classList.add('hidden');
                intentOverrides.classList.remove('visible');
            } else {
                const rendered = renderIntentOverrides(intentOverridesContainer);
                if (rendered) {
                    intentOverrides.classList.remove('hidden');
                    intentOverrides.classList.add('visible');
                } else {
                    intentOverrides.classList.add('hidden');
                    intentOverrides.classList.remove('visible');
                }
            }
        }

        nicVis.classList.add('visible');

        // Render adapter mapping UI (drag & drop)
        try {
            renderAdapterMappingUi();
        } catch (e) {
            reportUiError(e, 'renderAdapterMappingUi');
        }

        // Update overrides UI
        try {
            updateOverridesUI();
        } catch (e) {
            reportUiError(e, 'updateOverridesUI');
        }

        // Step 08 validation: RDMA-enabled ports must map to Storage traffic NICs.
        if (rdmaIntentWarn) {
            const cfg = Array.isArray(state.portConfig) ? state.portConfig : null;
            const storageIndices = getStorageNicIndicesForIntent(state.intent, portCount);

            const storageSet = new Set(storageIndices);
            const rdmaEnabled = [];
            if (cfg) {
                for (let i = 1; i <= portCount; i++) {
                    const pc = cfg[i - 1];
                    if (pc && pc.rdma === true) rdmaEnabled.push(i);
                }
            }

            const isStandard = state.scale === 'medium';
            const allRdma = rdmaEnabled.length === portCount && portCount > 0;
            const requiresTwoNonRdmaForMgmtCompute =
                state.intent === 'mgmt_compute' && isStandard && portCount > 2 && !allRdma;
            const nonRdmaCount = portCount - rdmaEnabled.length;

            // When all ports are RDMA-capable, allow Mgmt+Compute to use RDMA ports (standard scenarios only).
            // For rack_aware scenarios with mgmt_compute intent, RDMA is allowed (but not required) on Mgmt & Compute ports.
            const isRackAware = state.scale === 'rack_aware';
            const allowMgmtComputeOnRdmaPorts =
                (isStandard && state.intent === 'mgmt_compute' && allRdma) ||
                (isRackAware && state.intent === 'mgmt_compute');
            // Custom intent: RDMA can be enabled on non-Storage adapters (e.g., Compute).
            const nonStorageRdma = (state.intent === 'custom')
                ? []
                : (allowMgmtComputeOnRdmaPorts ? [] : rdmaEnabled.filter(i => !storageSet.has(i)));
            const rdmaOnStorage = rdmaEnabled.filter(i => storageSet.has(i)).length;
            const requiredRdma = getRequiredRdmaPortCount();

            const storageOnNonRdma = (state.intent === 'custom')
                ? storageIndices.filter(i => !(cfg && cfg[i - 1] && cfg[i - 1].rdma === true))
                : [];

            const mgmtComputeNonRdmaOk = !requiresTwoNonRdmaForMgmtCompute || nonRdmaCount >= 2;

            const mappingOk =
                mgmtComputeNonRdmaOk &&
                (nonStorageRdma.length === 0) &&
                (requiredRdma <= 0 || rdmaOnStorage >= requiredRdma) &&
                (storageOnNonRdma.length === 0);
            if (!mappingOk) {
                const parts = [];
                if (!mgmtComputeNonRdmaOk) {
                    parts.push('Mgmt + Compute requires at least 2 non-RDMA port(s) for teamed adapters (unless all ports are RDMA-capable).');
                }
                if (storageOnNonRdma.length > 0) {
                    parts.push('Storage traffic is assigned to non-RDMA port(s): ' + storageOnNonRdma.map(i => 'Port ' + i).join(', ') + '.');
                }
                if (requiredRdma > 0 && rdmaOnStorage < requiredRdma) {
                    parts.push('At least ' + escapeHtml(String(requiredRdma)) + ' RDMA-enabled port(s) must be assigned to Storage traffic (SMB).');
                }
                if (nonStorageRdma.length > 0) {
                    parts.push('RDMA is enabled on non-Storage port(s): ' + nonStorageRdma.map(i => 'Port ' + i).join(', ') + '.');
                }
                rdmaIntentWarn.innerHTML = '<strong style="color:#ffc107;">⚠ Not supported</strong><br>' + parts.join('<br>') + '<br>Update Step 07 Port Configuration so RDMA is enabled on the ports used for Storage traffic.';
                rdmaIntentWarn.classList.remove('hidden');
                rdmaIntentWarn.classList.add('visible');

                // HARD BLOCK (Step 08): Do not allow the user to proceed to Step 09+.
                // Keep the intent selection visible, but disable downstream selections.
                state.outbound = null;
                state.arc = null;
                state.proxy = null;
                state.ip = null;
                state.infraVlan = null;
                state.infraVlanId = null;
                state.storageAutoIp = null;
                document.querySelectorAll('#outbound-connected .option-card, #outbound-disconnected .option-card').forEach(c => {
                    c.classList.add('disabled');
                    c.classList.remove('selected');
                });
            } else {
                rdmaIntentWarn.classList.add('hidden');
                rdmaIntentWarn.classList.remove('visible');
                rdmaIntentWarn.innerHTML = '';
            }
        }

    } else {
        intentExp.classList.remove('visible');
        nicVis.classList.remove('visible');

        if (rdmaIntentWarn) {
            rdmaIntentWarn.classList.add('hidden');
            rdmaIntentWarn.classList.remove('visible');
            rdmaIntentWarn.innerHTML = '';
        }

        if (intentOverrides) {
            intentOverrides.classList.add('hidden');
            intentOverrides.classList.remove('visible');
        }
    }

    // RULE 6: Arc Explanation
    const arcExp = document.getElementById('arc-explanation');

    // Clear previous classes
    arcExp.classList.remove('warning');

    if (state.arc === 'arc_gateway') {
        arcExp.classList.add('visible');
        arcExp.innerHTML = `<strong>Azure Arc Gateway (Recommended)</strong><br>
        Simplifies network requirements by routing traffic through a single endpoint.<br>
        <a href="https://learn.microsoft.com/en-us/azure/azure-local/deploy/deployment-azure-arc-gateway-overview?view=azloc-2511&tabs=portal" target="_blank" style="color: var(--accent-blue); text-decoration: underline;">Read the documentation</a>.`;
    } else if (state.arc === 'no_arc') {
        arcExp.classList.add('visible');
        arcExp.classList.add('warning');
        arcExp.innerHTML = `<strong style="color:#ffc107;">⚠ Important</strong>
        <p>Disabling Arc Gateway requires you to allowlist 80+ individual endpoints in your firewall/proxy for proper operation.</p>
        <p><a href="https://learn.microsoft.com/en-us/azure/azure-local/concepts/firewall-requirements?view=azloc-2511" target="_blank" style="color: var(--accent-blue); text-decoration: underline;">Review the required firewall endpoints</a></p>`;
    } else {
        if (arcExp) arcExp.classList.remove('visible');
    }

    // Proxy Warning
    const proxyWarn = document.getElementById('proxy-warning');
    if (proxyWarn) {
        if (state.proxy === 'proxy') {
            proxyWarn.classList.remove('hidden');
            proxyWarn.classList.add('visible');
        } else {
            proxyWarn.classList.add('hidden');
            proxyWarn.classList.remove('visible');
        }
    }

    // DHCP Warning
    const dhcpWarn = document.getElementById('dhcp-warning');
    if (dhcpWarn) {
        if (state.ip === 'dhcp') {
            dhcpWarn.classList.remove('hidden');
            dhcpWarn.classList.add('visible');
        } else {
            dhcpWarn.classList.add('hidden');
            dhcpWarn.classList.remove('visible');
        }
    }

    // Default Gateway field behavior
    const gwInput = document.getElementById('infra-default-gateway');
    if (gwInput) {
        if (state.ip === 'dhcp') {
            gwInput.value = '';
            gwInput.disabled = true;
            state.infraGateway = null;
            state.infraGatewayManual = false;

            const gwErr = document.getElementById('infra-gateway-error');
            const gwSucc = document.getElementById('infra-gateway-success');
            if (gwErr) gwErr.classList.add('hidden');
            if (gwSucc) gwSucc.classList.add('hidden');
        } else {
            gwInput.disabled = false;
        }
    }

    // IP Subnet Warning (Static OR DHCP)
    const ipSubnetWarn = document.getElementById('ip-subnet-warning');
    if (ipSubnetWarn) {
        if (state.ip) {
            ipSubnetWarn.classList.remove('hidden');
            ipSubnetWarn.classList.add('visible');
        } else {
            ipSubnetWarn.classList.add('hidden');
            ipSubnetWarn.classList.remove('visible');
        }
    }

    const infraNote = document.getElementById('infra-warning-note');
    if (infraNote) {
        if (state.ip && state.infraVlan) {
            infraNote.classList.remove('hidden');
            infraNote.classList.add('visible');
        } else {
            infraNote.classList.add('hidden');
            infraNote.classList.remove('visible');
        }
    }

    applyInfraVlanVisibility();

    // Node settings section (Step 12)
    renderNodeSettings();

    // Auto-fill Infrastructure Network CIDR from node IP CIDRs.
    autoFillInfraCidrFromNodes();

    renderInfraReservedRangeNote();

    // Report button gating (Step 16)
    const reportBtn = document.getElementById('generate-report-btn');
    if (reportBtn) {
        const readiness = getReportReadiness();
        reportBtn.disabled = !readiness.ready;
        reportBtn.title = readiness.ready ? 'Generate a configuration report' : ('Missing: ' + readiness.missing.join(', '));
    }

    // ARM parameters button gating (Step 16)
    syncSanPlanUi();
    const armBtn = document.getElementById('generate-arm-btn');
    if (armBtn) {
        const readiness = getArmReadiness();
        armBtn.disabled = !readiness.ready;
        armBtn.title = readiness.ready
            ? ('Open ARM parameters JSON (placeholders: ' + (readiness.placeholders || []).join(', ') + ')')
            : ('Missing: ' + readiness.missing.join(', '));
    }

    // Re-sync visual selection after constraint logic may have mutated state.
    document.querySelectorAll('.option-card').forEach(card => {
        const value = card.getAttribute('data-value');
        const clickFn = card.getAttribute('onclick');
        if (!clickFn) return;
        const categoryMatch = clickFn.match(/selectOption\('([^']+)'/);
        if (!categoryMatch) return;
        const category = categoryMatch[1];
        if (category === 'nodes') return;

        const isSelected = state[category] === value;
        if (isSelected) card.classList.add('selected');
        else card.classList.remove('selected');
    });

    updateSummary();

    // Step 16 — storage pool lock + SAN LUN inputs (Disaggregated auto-lock)
    syncStoragePoolUi();

    // Progress indicator
    updateProgressUi();

    // Update breadcrumb navigation
    if (typeof updateBreadcrumbs === 'function') {
        updateBreadcrumbs();
    }
}

// Legacy NIC visualizer removed - replaced by drag & drop adapter mapping UI

function getIntentNicGroups(intent, portCount) {
    const groups = [];
    const p = parseInt(portCount) || 0;
    if (!intent || p <= 0) return groups;

    const addGroup = (key, label, nics) => {
        if (!nics || !nics.length) return;
        groups.push({ key, label, nics });
    };

    // If adapter mapping is confirmed, use it to determine NIC groups for all intent types
    // This ensures the ARM output reflects the user's custom port assignments
    if (state.adapterMappingConfirmed && state.adapterMapping && Object.keys(state.adapterMapping).length > 0) {
        const trafficNames = {
            'mgmt': 'Management',
            'compute': 'Compute',
            'storage': 'Storage',
            'mgmt_compute': 'Management + Compute',
            'compute_storage': 'Compute + Storage',
            'all': 'All Traffic',
            'pool': 'Unassigned'
        };

        // Define consistent display order for override cards
        const displayOrder = ['mgmt_compute', 'mgmt', 'compute', 'compute_storage', 'storage', 'all'];

        const buckets = new Map();
        for (let i = 1; i <= p; i++) {
            const assignment = state.adapterMapping[i] || 'pool';
            if (assignment === 'pool') continue;
            if (!buckets.has(assignment)) buckets.set(assignment, []);
            buckets.get(assignment).push(i);
        }

        if (buckets.size > 0) {
            // Sort by predefined display order so cards don't move around
            const sortedKeys = Array.from(buckets.keys()).sort((a, b) => {
                const aIdx = displayOrder.indexOf(a);
                const bIdx = displayOrder.indexOf(b);
                return (aIdx === -1 ? 999 : aIdx) - (bIdx === -1 ? 999 : bIdx);
            });
            for (const key of sortedKeys) {
                const nics = buckets.get(key);
                addGroup(key, `${trafficNames[key] || key}`, nics);
            }
            return groups;
        }
        // Fall through to defaults if no assignments found
    }

    if (intent === 'all_traffic') {
        addGroup('all', 'Group All Traffic', Array.from({ length: p }, (_, i) => i + 1));
        return groups;
    }

    if (intent === 'mgmt_compute') {
        if (p === 2) {
            addGroup('mgmt_compute', 'Management + Compute', [1]);
            addGroup('storage', 'Storage', [2]);
        } else {
            const assignment = getMgmtComputeNicAssignment(p);
            addGroup('mgmt_compute', 'Management + Compute', assignment.mgmtCompute);
            addGroup('storage', 'Storage', assignment.storage);
        }
        return groups;
    }

    if (intent === 'compute_storage') {
        addGroup('mgmt', 'Management', [1, 2].filter(n => n <= p));
        addGroup('compute_storage', 'Compute + Storage', Array.from({ length: Math.max(0, p - 2) }, (_, i) => i + 3));
        return groups;
    }

    if (intent === 'custom') {
        // Group by custom intent assignment.
        const trafficNames = {
            'mgmt': 'Management',
            'compute': 'Compute',
            'compute_1': 'Compute 1',
            'compute_2': 'Compute 2',
            'storage': 'Storage',
            'mgmt_compute': 'Management + Compute',
            'compute_storage': 'Compute + Storage',
            'all': 'All Traffic',
            'unused': 'Unused'
        };

        // Define consistent display order for override cards
        const displayOrder = ['mgmt_compute', 'mgmt', 'compute', 'compute_1', 'compute_2', 'compute_storage', 'storage', 'all'];

        const buckets = new Map();
        for (let i = 1; i <= p; i++) {
            const assignment = (state.customIntents && state.customIntents[i]) || 'unused';
            if (assignment === 'unused') continue;
            if (!buckets.has(assignment)) buckets.set(assignment, []);
            buckets.get(assignment).push(i);
        }

        // If nothing configured yet, don't show overrides until the user assigns NICs.
        if (buckets.size === 0) {
            return groups;
        }

        // Sort by predefined display order so cards don't move around
        const sortedKeys = Array.from(buckets.keys()).sort((a, b) => {
            const aIdx = displayOrder.indexOf(a);
            const bIdx = displayOrder.indexOf(b);
            return (aIdx === -1 ? 999 : aIdx) - (bIdx === -1 ? 999 : bIdx);
        });
        for (const key of sortedKeys) {
            const nics = buckets.get(key);
            addGroup(`custom_${key}`, `${trafficNames[key] || key}`, nics);
        }
        return groups;
    }

    return groups;
}

function ensureDefaultOverridesForGroups(groups) {
    if (!state.intentOverrides || typeof state.intentOverrides !== 'object') state.intentOverrides = {};

    const defaultRdmaMode = 'RoCEv2';
    const defaultJumbo = '1514';

    for (const g of groups) {
        if (!state.intentOverrides[g.key]) state.intentOverrides[g.key] = {};
        if (!state.intentOverrides[g.key].rdmaMode) state.intentOverrides[g.key].rdmaMode = defaultRdmaMode;
        if (!state.intentOverrides[g.key].jumboFrames) state.intentOverrides[g.key].jumboFrames = defaultJumbo;

        // vSwitch overrides are only relevant for Mgmt+Compute and Compute-only intents.
        // Keep defaults empty (meaning: do not override template defaults).
        const baseKey = String(g.key || '').startsWith('custom_') ? String(g.key).substring('custom_'.length) : String(g.key || '');
        if (baseKey === 'mgmt_compute' || baseKey === 'compute') {
            const ov = state.intentOverrides[g.key];
            if (ov.enableIov === undefined) ov.enableIov = '';
        }

        // Storage intent VLAN override (Network ATC defaults)
        // Includes Group All Traffic because it contains storage traffic.
        if (g.key === 'storage' || g.key === 'custom_storage' || g.key === 'all') {
            const ov = state.intentOverrides[g.key];

            // Back-compat (older key names)
            // Back-compat (older key names)
            if ((ov.storageNetwork1VlanId === undefined || ov.storageNetwork1VlanId === null) && (ov.storageVlanNic1 !== undefined && ov.storageVlanNic1 !== null)) {
                ov.storageNetwork1VlanId = ov.storageVlanNic1;
            }
            if ((ov.storageNetwork2VlanId === undefined || ov.storageNetwork2VlanId === null) && (ov.storageVlanNic2 !== undefined && ov.storageVlanNic2 !== null)) {
                ov.storageNetwork2VlanId = ov.storageVlanNic2;
            }

            // Initialize default VLANs for N storage networks (711, 712, ... 710+N)
            const storageNetCount = getStorageVlanOverrideNetworkCount();
            for (let n = 1; n <= storageNetCount; n++) {
                const vlanKey = `storageNetwork${n}VlanId`;
                if (ov[vlanKey] === undefined || ov[vlanKey] === null || ov[vlanKey] === '' || ov[vlanKey] === 0) {
                    ov[vlanKey] = 710 + n; // 711, 712, 713, ... 718
                }
            }
        }
    }
}

// Calculate how many storage subnets are required based on configuration
function getRequiredStorageSubnetCount() {
    if (state.storage === 'switchless') {
        const topology = window.getSwitchlessStorageTopology(state);
        return topology ? topology.links.length : 0;
    }

    if (state.storage === 'switched') {
        // Dynamic: one subnet per storage network
        return getStorageVlanOverrideNetworkCount();
    }

    return 0;
}

function getCustomStorageSubnetValidation() {
    const requiredCount = getRequiredStorageSubnetCount();
    const cidrs = Array.from({ length: requiredCount }, (_, index) =>
        (Array.isArray(state.customStorageSubnets) && state.customStorageSubnets[index]) || '');
    const hostCount = state.storage === 'switchless' ? 2 : Math.max(1, parseInt(state.nodes, 10) || 0);
    const errors = window.getStorageSubnetErrors(cidrs, hostCount);
    return { requiredCount, errors, ready: requiredCount > 0 && errors.every(error => !error) };
}

// Update the custom storage subnets UI
function updateCustomStorageSubnetsUI() {
    const container = document.getElementById('custom-storage-subnet-inputs');
    if (!container) return;

    const requiredCount = getRequiredStorageSubnetCount();

    // Initialize customStorageSubnets array if needed
    if (!Array.isArray(state.customStorageSubnets)) {
        state.customStorageSubnets = [];
    }

    // Preserve existing values while ensuring the array is the right size
    while (state.customStorageSubnets.length < requiredCount) {
        state.customStorageSubnets.push('');
    }
    state.customStorageSubnets = state.customStorageSubnets.slice(0, requiredCount);

    // Generate default example subnets
    const defaultSubnets = [];
    for (let i = 0; i < requiredCount; i++) {
        defaultSubnets.push(`10.0.${i + 1}.0/24`);
    }

    container.innerHTML = '';

    if (requiredCount === 0) {
        container.innerHTML = '<p style="color: var(--text-secondary);">Storage subnet configuration is not available for the current settings.</p>';
        return;
    }

    let html = '';
    for (let i = 0; i < requiredCount; i++) {
        const value = state.customStorageSubnets[i] || '';
        const placeholder = defaultSubnets[i];
        const label = state.storage === 'switched'
            ? `Storage Network ${i + 1} Subnet`
            : `Storage Subnet ${i + 1}`;

        // For the first input (index 0), use onchange to prevent auto-fill from triggering
        // on partial input (e.g., when user types "172.16.1.0/2" before completing "/24").
        // For subsequent inputs, use oninput for immediate feedback.
        const eventHandler = i === 0
            ? `onchange="updateCustomStorageSubnet(${i}, this.value)" oninput="updateCustomStorageSubnetPreview(${i}, this.value)"`
            : `oninput="updateCustomStorageSubnet(${i}, this.value)"`;

        html += `
            <div style="display: flex; flex-direction: column; gap: 0.25rem;">
              <label for="storage-subnet-${i}" style="font-weight: 600; color: var(--text-primary);">${label}</label>
                <input type="text"
                  id="storage-subnet-${i}"
                       class="custom-storage-subnet-input"
                       data-subnet-index="${i}"
                  aria-describedby="storage-subnet-error-${i}"
                       value="${escapeHtml(value)}"
                       placeholder="${placeholder}"
                       style="padding: 0.75rem; background: rgba(255,255,255,0.05); border: 1px solid var(--glass-border); color: var(--text-primary); border-radius: 4px; font-family: monospace;"
                       ${eventHandler} />
              <span id="storage-subnet-error-${i}" aria-live="polite" style="color: var(--accent-red); font-size: 0.85rem;"></span>
            </div>
        `;
    }

    container.innerHTML = html;

    // Update confirm button state
    updateCustomStorageSubnetsConfirmButton();
}

// Toggle confirmation state for custom storage subnets
function toggleCustomStorageSubnetsConfirmed() {
    if (!state.customStorageSubnetsConfirmed && !getCustomStorageSubnetValidation().ready) return;
    state.customStorageSubnetsConfirmed = !state.customStorageSubnetsConfirmed;
    updateUI();
}

// Update the confirm button UI for custom storage subnets
function updateCustomStorageSubnetsConfirmButton() {
    const confirmBtn = document.getElementById('custom-storage-subnets-confirm-btn');
    const confirmStatus = document.getElementById('custom-storage-subnets-confirm-status');
    const validation = getCustomStorageSubnetValidation();
    if (!validation.ready) state.customStorageSubnetsConfirmed = false;
    const confirmed = state.customStorageSubnetsConfirmed;
    const requiredCount = validation.requiredCount;

    // Check if all required subnets have values and are valid CIDR format
    const subnetsToCheck = Array.isArray(state.customStorageSubnets)
        ? state.customStorageSubnets.slice(0, requiredCount)
        : [];
    const allFilled = subnetsToCheck.length >= requiredCount &&
                      subnetsToCheck.every(s => s && s.trim().length > 0);
    const allValid = validation.ready;

    if (confirmBtn) {
        if (confirmBtn.dataset && confirmBtn.dataset.bound !== '1') {
            confirmBtn.dataset.bound = '1';
            confirmBtn.addEventListener('click', () => toggleCustomStorageSubnetsConfirmed());
        }
        // Only allow confirmation when all subnets are filled AND valid
        confirmBtn.disabled = !allValid && !confirmed;
        confirmBtn.classList.toggle('is-confirmed', confirmed);
        confirmBtn.innerHTML = confirmed
            ? CONFIRM_BTN_PENCIL + 'Edit Storage Subnets'
            : CONFIRM_BTN_CHECKMARK + 'Confirm Storage Subnets';
    }

    if (confirmStatus) {
        if (confirmed) {
            confirmStatus.textContent = '✓ Confirmed';
            confirmStatus.style.color = 'var(--accent-blue)';
        } else if (allFilled && !allValid) {
            confirmStatus.textContent = 'Fix storage subnet errors';
            confirmStatus.style.color = 'var(--accent-red, #ef4444)';
        } else {
            confirmStatus.textContent = allFilled ? 'Click to confirm' : 'Enter all subnet values';
            confirmStatus.style.color = 'var(--text-secondary)';
        }
    }

    // Disable/enable inputs based on confirmation state
    const inputs = document.querySelectorAll('.custom-storage-subnet-input');
    inputs.forEach(input => {
        const index = Number(input.dataset.subnetIndex);
        const error = input.value.trim() ? (validation.errors[index] || '') : '';
        input.setAttribute('aria-invalid', error ? 'true' : 'false');
        input.title = error;
        input.style.borderColor = error ? 'var(--accent-red)' : 'var(--glass-border)';
        const message = document.getElementById('storage-subnet-error-' + index);
        if (message) message.textContent = error;
        input.disabled = confirmed;
        input.style.opacity = confirmed ? '0.7' : '1';
    });
}

// NOTE: isValidCidrFormat and incrementCidrThirdOctet have been moved to js/utils.js

// Preview function for the first storage subnet input - provides visual feedback without triggering auto-fill
// This is used with oninput on the first field to show validation state while typing
function updateCustomStorageSubnetPreview(index, value) {
    const input = document.querySelector(`.custom-storage-subnet-input[data-subnet-index="${index}"]`);
    if (!input) return;

    const trimmed = value.trim();
    if (trimmed && !isValidCidrFormat(trimmed)) {
        input.style.borderColor = 'var(--accent-red, #ef4444)';
        input.title = 'Invalid CIDR format. Use format like 10.0.1.0/24';
    } else {
        input.style.borderColor = 'var(--glass-border)';
        input.title = '';
    }
}

// Update a specific custom storage subnet
function updateCustomStorageSubnet(index, value) {
    if (!Array.isArray(state.customStorageSubnets)) {
        state.customStorageSubnets = [];
    }
    const trimmed = value.trim();
    state.customStorageSubnets[index] = trimmed;

    // Provide visual feedback for invalid CIDR format
    const input = document.querySelector(`.custom-storage-subnet-input[data-subnet-index="${index}"]`);
    if (input) {
        if (trimmed && !isValidCidrFormat(trimmed)) {
            input.style.borderColor = 'var(--accent-red, #ef4444)';
            input.title = 'Invalid CIDR format. Use format like 10.0.1.0/24';
        } else {
            input.style.borderColor = 'var(--glass-border)';
            input.title = '';
        }
    }

    // Auto-populate remaining subnets when first subnet is entered (Issue #95)
    // Only auto-fill if: index is 0, value is valid CIDR, and subsequent fields are empty
    if (index === 0 && trimmed && isValidCidrFormat(trimmed)) {
        const requiredCount = getRequiredStorageSubnetCount();
        for (let i = 1; i < requiredCount; i++) {
            // Only auto-populate if the field is currently empty or has no real value
            const currentValue = state.customStorageSubnets[i];
            if (!currentValue || currentValue.trim() === '') {
                const incrementedCidr = incrementCidrThirdOctet(trimmed, i);
                if (incrementedCidr) {
                    state.customStorageSubnets[i] = incrementedCidr;
                    // Update the input field in the DOM
                    const subnetInput = document.querySelector(`.custom-storage-subnet-input[data-subnet-index="${i}"]`);
                    if (subnetInput) {
                        subnetInput.value = incrementedCidr;
                        subnetInput.style.borderColor = 'var(--glass-border)';
                        subnetInput.title = '';
                    }
                }
            }
        }
    }

    // Reset confirmation when values change
    state.customStorageSubnetsConfirmed = false;
    updateCustomStorageSubnetsConfirmButton();
    updateSummary();
}

function getStorageVlanOverrideNetworkCount() {
    // Step 05 Storage Connectivity controls how many storage networks exist.
    // - Switched: 2 storage networks
    // - Switchless 2-node: 2 storage networks (VLANs 711, 712)
    // - Switchless 3/4-node: 1 storage network (single VLAN across all subnets)
    if (state.storage === 'switchless') {
        const nodeCount = parseInt(state.nodes, 10) || 0;
        if (nodeCount === 2) return 2;
        return 1;
    }
    if (state.storage === 'switched') {
        // Dynamic count based on how many NICs carry storage traffic
        const portCount = parseInt(state.ports, 10) || 0;
        const count = getStorageNicIndicesForIntent(state.intent, portCount).length;
        return count > 0 ? count : 2; // fallback to 2 if indeterminate
    }
    return 0;
}

function applyOverridesToPorts(groups) {
    if (!state.portConfig || !Array.isArray(state.portConfig)) return;

    for (const g of groups) {
        const ov = state.intentOverrides && state.intentOverrides[g.key];
        if (!ov) continue;
        for (const nic of g.nics) {
            const idx = nic - 1;
            if (!state.portConfig[idx]) continue;
            // Do not change which ports are RDMA-capable from Step 08 overrides.
            // Step 07 Port Configuration is authoritative for RDMA capability.
            // Only apply RDMA technology when the port is already RDMA-enabled and wasn't manually set.
            if (state.portConfig[idx].rdma === true && state.portConfig[idx].rdmaManual !== true) {
                if (ov.rdmaMode && ov.rdmaMode !== 'Disabled') {
                    state.portConfig[idx].rdmaMode = ov.rdmaMode;
                }
            }
            state.portConfig[idx].jumboFrames = ov.jumboFrames;
        }
    }
}

function renderIntentOverrides(container) {
    const portCount = parseInt(state.ports);
    const groups = getIntentNicGroups(state.intent, portCount);

    container.innerHTML = '';
    if (!groups.length) return false;

    ensureDefaultOverridesForGroups(groups);
    applyOverridesToPorts(groups);

    const rdmaOptions = ['RoCE', 'RoCEv2', 'iWarp', 'Disabled'];
    const jumboOptions = ['1514', '4088', '9014'];
    const sriovOptions = [
        { value: '', label: 'Enabled' },
        { value: 'false', label: 'Disabled' }
    ];

    for (const g of groups) {
        const ov = state.intentOverrides[g.key];

        const baseKey = String(g.key || '').startsWith('custom_') ? String(g.key).substring('custom_'.length) : String(g.key || '');
        const showVswitchOverrides = (baseKey === 'mgmt_compute' || baseKey === 'compute');

        // Check if any NIC in this group has RDMA enabled (from Step 07 Port Configuration)
        const groupHasRdma = g.nics.some(nic => {
            const idx = nic - 1;
            return state.portConfig && state.portConfig[idx] && state.portConfig[idx].rdma === true;
        });

        // If no NICs in the group have RDMA enabled, auto-set rdmaMode to 'Disabled'
        // and mark adapter property as touched so overrideAdapterProperty is set in the output (#187).
        if (!groupHasRdma && ov.rdmaMode !== 'Disabled') {
            ov.rdmaMode = 'Disabled';
            ov.__touched = true;
            ov.__touchedAdapterProperty = true;
        }

        const card = document.createElement('div');
        card.className = 'override-card';

        const nicHint = g.nics.length <= 4
            ? `NIC${g.nics.length > 1 ? 's' : ''}: ${g.nics.join(', ')}`
            : `NICs: ${Math.min(...g.nics)}-${Math.max(...g.nics)}`;

        // Determine if this group handles storage traffic (for DCB/QoS options)
        const isStorageGroup = (g.key === 'storage' || g.key === 'custom_storage' ||
                                g.key === 'all' || g.key === 'compute_storage' ||
                                g.key === 'custom_compute_storage' || g.key === 'custom_all');

        // DCB QoS Policy overrides for storage intents
        const dcbQosHtml = isStorageGroup ? `
            <div class="config-row" style="margin-top:1rem;border-top:1px solid var(--glass-border);padding-top:0.75rem;">
                <span class="config-label" style="font-weight:600;color:var(--accent-blue);">DCB QoS Overrides</span>
            </div>
            <div class="config-row" style="margin-top:0.5rem;">
                <span class="config-label">Storage Priority (SMB)</span>
                <select class="speed-select" data-override-group="${g.key}" data-override-key="dcbStoragePriority">
                    <option value="" ${!ov.dcbStoragePriority ? 'selected' : ''}>Default (3)</option>
                    <option value="3" ${ov.dcbStoragePriority === '3' ? 'selected' : ''}>3</option>
                    <option value="4" ${ov.dcbStoragePriority === '4' ? 'selected' : ''}>4</option>
                </select>
            </div>
            <div class="config-row" style="margin-top:0.5rem;">
                <span class="config-label">System/Cluster Priority</span>
                <select class="speed-select" data-override-group="${g.key}" data-override-key="dcbSystemPriority">
                    <option value="" ${!ov.dcbSystemPriority ? 'selected' : ''}>Default (7)</option>
                    <option value="5" ${ov.dcbSystemPriority === '5' ? 'selected' : ''}>5</option>
                    <option value="6" ${ov.dcbSystemPriority === '6' ? 'selected' : ''}>6</option>
                    <option value="7" ${ov.dcbSystemPriority === '7' ? 'selected' : ''}>7</option>
                </select>
            </div>
            <div class="config-row" style="margin-top:0.5rem;">
                <span class="config-label">Storage Bandwidth %</span>
                <select class="speed-select" data-override-group="${g.key}" data-override-key="dcbStorageBandwidth">
                    <option value="" ${!ov.dcbStorageBandwidth ? 'selected' : ''}>Default (50%)</option>
                    <option value="40" ${ov.dcbStorageBandwidth === '40' ? 'selected' : ''}>40%</option>
                    <option value="50" ${ov.dcbStorageBandwidth === '50' ? 'selected' : ''}>50%</option>
                    <option value="60" ${ov.dcbStorageBandwidth === '60' ? 'selected' : ''}>60%</option>
                    <option value="70" ${ov.dcbStorageBandwidth === '70' ? 'selected' : ''}>70%</option>
                </select>
            </div>
        ` : '';

        const storageVlanCount = getStorageVlanOverrideNetworkCount();
        const storageVlanHtml = (g.key === 'storage' || g.key === 'custom_storage' || g.key === 'all') ? (() => {
            if (storageVlanCount <= 0) return '';

            let html = '';
            for (let n = 1; n <= storageVlanCount; n++) {
                const vlanKey = `storageNetwork${n}VlanId`;
                html += `
                    <div class="config-row" style="margin-top:0.75rem;">
                        <span class="config-label">Storage Network ${n} VLAN ID</span>
                        <input type="number" min="1" max="4096" class="speed-select" value="${(ov[vlanKey] !== undefined && ov[vlanKey] !== null) ? ov[vlanKey] : ''}" data-override-group="${g.key}" data-override-key="${vlanKey}" />
                    </div>
                `;
            }

            return html;
        })() : '';

        card.innerHTML = `
            <h5>
                <span>${g.label}</span>
                <span class="override-hint">${nicHint}</span>
            </h5>
            <div class="config-row">
                <span class="config-label">RDMA</span>
                <select class="speed-select" data-override-group="${g.key}" data-override-key="rdmaMode" ${!groupHasRdma ? 'disabled title="No RDMA-capable NICs in this group"' : ''}>
                    ${rdmaOptions.map(o => `<option value="${o}" ${ov.rdmaMode === o ? 'selected' : ''}>${o}</option>`).join('')}
                </select>
            </div>
            <div class="config-row" style="margin-top:0.75rem;">
                <span class="config-label">Jumbo Frames</span>
                <select class="speed-select" data-override-group="${g.key}" data-override-key="jumboFrames">
                    ${jumboOptions.map(o => `<option value="${o}" ${ov.jumboFrames === o ? 'selected' : ''}>${o}</option>`).join('')}
                </select>
            </div>
            ${showVswitchOverrides ? `
            <div class="config-row" style="margin-top:0.75rem;">
                <span class="config-label">SR-IOV</span>
                <select class="speed-select" data-override-group="${g.key}" data-override-key="enableIov">
                    ${sriovOptions.map(o => `<option value="${o.value}" ${String(ov.enableIov ?? '') === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
                </select>
            </div>
            ` : ''}
            ${storageVlanHtml}
            ${dcbQosHtml}
        `;

        // Wire change handlers
        card.querySelectorAll('select').forEach(sel => {
            sel.addEventListener('change', (e) => {
                const groupKey = e.target.getAttribute('data-override-group');
                const overrideKey = e.target.getAttribute('data-override-key');
                updateIntentGroupOverride(groupKey, overrideKey, e.target.value);
            });
        });

        card.querySelectorAll('input[data-override-group][data-override-key]').forEach(inp => {
            inp.addEventListener('change', (e) => {
                const groupKey = e.target.getAttribute('data-override-group');
                const overrideKey = e.target.getAttribute('data-override-key');
                updateIntentGroupVlanOverride(groupKey, overrideKey, e.target.value, e.target);
            });
        });

        container.appendChild(card);
    }

    return true;
}

function updateIntentGroupOverride(groupKey, key, value) {
    if (!state.intentOverrides || typeof state.intentOverrides !== 'object') state.intentOverrides = {};
    if (!state.intentOverrides[groupKey]) state.intentOverrides[groupKey] = {};
    state.intentOverrides[groupKey][key] = value;

    // Track which section was touched so generated output only sets relevant override flags.
    state.intentOverrides[groupKey].__touched = true;
    if (key === 'enableIov') {
        state.intentOverrides[groupKey].__touchedVswitch = true;
    } else if (key.startsWith('dcb')) {
        // DCB QoS policy overrides
        state.intentOverrides[groupKey].__touchedQos = true;
    } else {
        // RDMA/Jumbo are adapter property overrides.
        state.intentOverrides[groupKey].__touchedAdapterProperty = true;
    }
    updateUI();
}

function updateIntentGroupVlanOverride(groupKey, key, raw, inputEl) {
    if (!state.intentOverrides || typeof state.intentOverrides !== 'object') state.intentOverrides = {};
    if (!state.intentOverrides[groupKey]) state.intentOverrides[groupKey] = {};

    state.intentOverrides[groupKey].__touched = true;
    state.intentOverrides[groupKey].__touchedVlan = true;

    const trimmed = String((raw === undefined || raw === null) ? '' : raw).trim();
    if (!trimmed) {
        state.intentOverrides[groupKey][key] = null;
        if (inputEl) inputEl.setCustomValidity('');
        updateSummary();
        return;
    }

    const value = Number(trimmed);
    if (!Number.isInteger(value) || value < 1 || value > 4096) {
        state.intentOverrides[groupKey][key] = null;
        if (inputEl) {
            inputEl.setCustomValidity('Enter a VLAN ID between 1 and 4096.');
            inputEl.reportValidity();
        }
        updateSummary();
        return;
    }

    state.intentOverrides[groupKey][key] = value;
    if (inputEl) inputEl.setCustomValidity('');
    updateSummary();
}

function updateCustomNic(index, value) {
    if (!state.customIntents) state.customIntents = {};
    state.customIntents[index] = value;
    state.customIntentConfirmed = false;
    updateUI();
}

function getNicMapping(intent, portCount, isSwitchless) {
    if (!intent || !portCount) return null;

    const mapping = [];
    const pn = (i) => getPortDisplayName(i); // Use custom port names

    // If adapter mapping is confirmed, use the user's custom assignments
    if (state.adapterMappingConfirmed && state.adapterMapping && Object.keys(state.adapterMapping).length > 0) {
        const trafficNames = {
            'mgmt_compute': 'Management + Compute',
            'storage': 'Storage',
            'compute_storage': 'Compute + Storage',
            'mgmt': 'Management',
            'compute': 'Compute',
            'compute_1': 'Compute 1',
            'compute_2': 'Compute 2',
            'all': 'All Traffic'
        };
        for (let i = 1; i <= portCount; i++) {
            const assignment = state.adapterMapping[i];
            if (assignment && assignment !== 'pool') {
                mapping.push(`${pn(i)}: ${trafficNames[assignment] || assignment}`);
            }
        }
        return mapping.length > 0 ? mapping.join('<br>') : null;
    }

    if (intent === 'all_traffic') {
        for (let i = 1; i <= portCount; i++) {
            mapping.push(`${pn(i)}: Management + Compute + Storage`);
        }
    } else if (intent === 'mgmt_compute') {
        if (portCount === 2) {
            mapping.push(`${pn(1)}: Management + Compute`);
            mapping.push(`${pn(2)}: Storage`);
        } else {
            mapping.push(`${pn(1)}: Management + Compute`);
            mapping.push(`${pn(2)}: Management + Compute`);
            for (let i = 3; i <= portCount; i++) {
                mapping.push(`${pn(i)}: Storage`);
            }
        }
    } else if (intent === 'compute_storage') {
        mapping.push(`${pn(1)}: Management`);
        mapping.push(`${pn(2)}: Management`);
        for (let i = 3; i <= portCount; i++) {
            mapping.push(`${pn(i)}: Compute + Storage`);
        }
    }

    return mapping.length > 0 ? mapping.join('<br>') : null;
}

function getCustomNicMapping(customIntents, portCount) {
    if (!customIntents || !portCount) return null;

    const trafficNames = {
        'mgmt': 'Management',
        'compute': 'Compute',
        'compute_1': 'Compute 1',
        'compute_2': 'Compute 2',
        'storage': 'Storage',
        'mgmt_compute': 'Management + Compute',
        'compute_storage': 'Compute + Storage',
        'all': 'All Traffic',
        'unused': 'Unused'
    };

    const mapping = [];
    for (let i = 1; i <= portCount; i++) {
        const assignment = customIntents[i] || 'unused';
        if (assignment !== 'unused') {
            mapping.push(`${getPortDisplayName(i)}: ${trafficNames[assignment] || assignment}`);
        }
    }

    return mapping.length > 0 ? mapping.join('<br>') : 'No NICs assigned';
}

function updateStepIndicators() {
    const steps = [
        { id: 'step-1', validation: () => state.scenario !== null },
        { id: 'step-cloud', validation: () => state.region !== null },
        { id: 'step-local-region', validation: () => state.localInstanceRegion !== null },
        { id: 'step-2', validation: () => state.scale !== null },
        { id: 'step-3', validation: () => state.nodes !== null },
        { id: 'step-3-5', validation: () => state.witnessType !== null },
        { id: 'step-4', validation: () => {
            // 1-node clusters: require ToR switch selection (storage is implicit switched)
            if (state.nodes === '1') return state.torSwitchCount !== null;
            // Multi-node clusters: require storage selection
            return state.storage !== null;
        } },
        { id: 'step-5', validation: () => state.ports !== null },
        { id: 'step-6', validation: () => {
            // Intent must be selected
            if (!state.intent) return false;
            // For custom intent, adapter mapping must be confirmed
            if (state.intent === 'custom' && !state.customIntentConfirmed) return false;
            if (state.storageAutoIp === 'disabled' &&
                (!state.customStorageSubnetsConfirmed || !getCustomStorageSubnetValidation().ready)) return false;
            return true;
        } },
        { id: 'step-7', validation: () => state.outbound !== null },
        { id: 'step-8', validation: () => state.arc !== null },
        { id: 'step-9', validation: () => state.proxy !== null },
        { id: 'step-10', validation: () => {
            // IP assignment must be selected
            if (!state.ip) return false;
            // For static IP, all node IPs must be filled
            if (state.ip === 'static') {
                const nodeReadiness = getNodeSettingsReadiness();
                return nodeReadiness.ready;
            }
            // DHCP is complete immediately
            return true;
        } },
        { id: 'step-11', validation: () => state.infraVlan !== null },
        { id: 'step-12', validation: () => {
            // Infrastructure CIDR must be set
            if (!state.infraCidr) return false;
            // Infrastructure IP Pool (start and end) must be set
            if (!state.infra || !state.infra.start || !state.infra.end) return false;
            if (!isInfraReservedRangeEligible()) return false;
            // Default Gateway is required for static IP
            if (state.ip === 'static' && !state.infraGateway) return false;
            // Proxy server IP is required when proxy is enabled
            if (getProxyServerIpError(state)) return false;
            return true;
        } },
        { id: 'step-5-5', validation: () => state.storagePoolConfiguration !== null },
        { id: 'step-13', validation: () => {
            // Identity option must be selected
            if (!state.activeDirectory) return false;
            // DNS servers required for both options
            if (!state.dnsServers || state.dnsServers.filter(s => s && String(s).trim()).length === 0) return false;
            if (getDnsValidationError()) return false;
            // For Active Directory: domain name required
            if (state.activeDirectory === 'azure_ad' && !state.adDomain) return false;
            // For Local Identity (AD-Less): local DNS zone required
            if (state.activeDirectory === 'local_identity' && !state.localDnsZone) return false;
            return true;
        } },
        { id: 'step-13-5', validation: () => state.securityConfiguration !== null },
        { id: 'step-14', validation: () => {
            // SDN is complete if:
            // 1. User selected "No SDN" (sdnEnabled === 'no'), OR
            // 2. User selected "Enable SDN" AND selected features AND selected management type
            if (state.sdnEnabled === 'no') return true;
            if (state.sdnEnabled === 'yes') {
                // Must have features and management selected
                return state.sdnFeatures.length > 0 && state.sdnManagement !== null;
            }
            // sdnEnabled not yet selected
            return false;
        } }
    ];

    steps.forEach(step => {
        const stepElement = document.getElementById(step.id);
        if (!stepElement) return;

        const stepHeader = stepElement.querySelector('.step-header');
        if (!stepHeader) return;

        // Remove existing indicator
        const existingIndicator = stepHeader.querySelector('.step-indicator');
        if (existingIndicator) existingIndicator.remove();

        // Check validation
        const isValid = step.validation();

        if (isValid) {
            // Add checkmark indicator
            const indicator = document.createElement('span');
            indicator.className = 'step-indicator';
            indicator.innerHTML = '✓';
            indicator.style.cssText = 'color: var(--success); font-size: 20px; font-weight: bold; margin-left: 8px;';
            stepHeader.appendChild(indicator);
        }
    });
}

function updateSummary() {
    const summaryPanel = document.getElementById('summary-panel');
    const content = document.getElementById('summary-content');

    if (!summaryPanel || !content) return;

    // Always visible
    summaryPanel.classList.remove('hidden');

    const escapeHtml = (s) => String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const renderRow = (label, valueHtml, opts) => {
        const monoClass = (opts && opts.mono) ? ' mono' : '';
        return `<div class="summary-row">
            <div class="summary-label">${escapeHtml(label)}</div>
            <div class="summary-value${monoClass}">${valueHtml}</div>
        </div>`;
    };

    const renderMultilineValue = (lines, opts) => {
        const monoClass = (opts && opts.mono) ? ' mono' : '';
        const safeLines = (lines || []).map(l => `<div>${escapeHtml(l)}</div>`).join('');
        return `<div class="summary-value${monoClass}"><div class="summary-multiline">${safeLines}</div></div>`;
    };

    const renderSection = (title, titleClass, rowsHtml) => {
        if (!rowsHtml) return '';
        return `<div class="summary-section">
            <div class="summary-section-title ${titleClass}">${escapeHtml(title)}</div>
            ${rowsHtml}
        </div>`;
    };

    const getRackAwareTorUiTitle = (dataValue) => {
        try {
            const v = String(dataValue || '');
            if (!v) return null;
            const card = document.querySelector(`#rack-aware-tor .option-card[data-value="${CSS.escape(v)}"]`);
            if (!card) return null;
            const h3 = card.querySelector('h3');
            const t = h3 ? String(h3.textContent || '').trim() : '';
            return t || null;
        } catch (e) {
            return null;
        }
    };

    const formatRackAwareTorArchitectureFallback = (val) => {
        const v = String(val || '');
        if (v === 'option_a') return 'Dedicated storage links';
        if (v === 'option_b') return 'Aggregated storage links';
        if (v === 'option_c') return 'Per-room node connectivity';
        if (v === 'option_d') return 'Cross-room node connectivity';
        return v ? v : '-';
    };

    // Build section rows (grouped by step ranges)
    // Step 01–05: Scenario and Scale
    let scenarioScaleRows = '';
    if (state.scenario) scenarioScaleRows += renderRow('Scenario', escapeHtml(formatScenario(state.scenario)));
    if (state.architecture) scenarioScaleRows += renderRow('Architecture', state.architecture === 'disaggregated' ? 'Disaggregated' : 'Hyperconverged (HCI)');
    if (state.scenario === 'disconnected' && state.clusterRole) {
        scenarioScaleRows += renderRow('Cluster Role', escapeHtml(state.clusterRole === 'management' ? 'Management Cluster' : 'Workload Cluster'));
        const _fqdn = state.autonomousCloudFqdn || '(not set)';
        scenarioScaleRows += renderRow('Autonomous Cloud FQDN', escapeHtml(_fqdn), { mono: true });
    } else {
        if (state.region) scenarioScaleRows += renderRow('Azure Cloud', escapeHtml(formatRegion(state.region)));
        if (state.localInstanceRegion) scenarioScaleRows += renderRow('Azure Local Instance Region', escapeHtml(formatLocalInstanceRegion(state.localInstanceRegion)));
    }
    if (state.scale) scenarioScaleRows += renderRow('Scale', escapeHtml(formatScale(state.scale)));
    if (state.nodes) scenarioScaleRows += renderRow('Nodes', escapeHtml(state.nodes), { mono: true });
    if (state.witnessType) scenarioScaleRows += renderRow(state.witnessType === 'Disk' ? 'Witness Type' : 'Cloud Witness Type', escapeHtml(state.witnessType));
    if (state.diskWitnessLunId) scenarioScaleRows += renderRow('Disk witness (1 GB)', escapeHtml(state.diskWitnessLunId));
    if (state.daRackAware) scenarioScaleRows += renderRow('Rack-aware SAN (preview)', `Zones A/B: ${Number(state.disaggNodesPerRack)} machines each`);
    if (state.daIscsiAuth) scenarioScaleRows += renderRow('iSCSI authentication', escapeHtml(state.daIscsiAuth));

    // Rack Aware additions (Availability Zones + ToR architecture)
    let rackAwareRows = '';
    if (state.scale === 'rack_aware') {
        const nRaw = state.nodes;
        const n = parseInt(nRaw === '16+' ? 16 : nRaw, 10);
        const z = state.rackAwareZones;
        const confirmed = Boolean(state.rackAwareZonesConfirmed);
        const zone1Name = (z && z.zone1Name) ? String(z.zone1Name).trim() : '';
        const zone2Name = (z && z.zone2Name) ? String(z.zone2Name).trim() : '';
        const assignments = (z && z.assignments && typeof z.assignments === 'object') ? z.assignments : null;

        if (zone1Name || zone2Name || confirmed) {
            const status = confirmed ? 'Confirmed' : 'Not confirmed';
            const names = `${zone1Name || 'Zone1'} / ${zone2Name || 'Zone2'}`;
            rackAwareRows += renderRow('Local availability zones', `${escapeHtml(names)} <span style="color:var(--text-secondary);">(${escapeHtml(status)})</span>`);
        }

        if (!isNaN(n) && n > 0 && assignments) {
            const lines = [];
            for (let i = 1; i <= n; i++) {
                const assigned = Number(assignments[String(i)]);
                const zoneName = assigned === 1 ? (zone1Name || 'Zone1') : (zone2Name || 'Zone2');
                const nodeName = (state.nodeSettings && state.nodeSettings[i - 1] && state.nodeSettings[i - 1].name)
                    ? String(state.nodeSettings[i - 1].name).trim()
                    : '';
                lines.push(`${nodeName || `Node ${i}`} → ${zoneName}`);
            }
            rackAwareRows += `<div class="summary-row">
                <div class="summary-label">Zone assignments</div>
                ${renderMultilineValue(lines)}
            </div>`;
        }

        if (state.rackAwareTorsPerRoom) {
            const torsTitle = getRackAwareTorUiTitle(String(state.rackAwareTorsPerRoom)) || String(state.rackAwareTorsPerRoom);
            rackAwareRows += renderRow('ToR switches per room', escapeHtml(torsTitle));
        }
        if (state.rackAwareTorArchitecture) {
            const archTitle = getRackAwareTorUiTitle(String(state.rackAwareTorArchitecture))
                || formatRackAwareTorArchitectureFallback(state.rackAwareTorArchitecture);
            rackAwareRows += renderRow('ToR switch architecture', escapeHtml(archTitle));
        }
    }

    // Step 06–08: Host Networking
    let hostNetworkingRows = '';

    if (state.architecture === 'disaggregated') {
        // ── Disaggregated Host Networking summary ──
        const storageTypeLabels = { fc_san: 'Fibre Channel SAN', iscsi_4nic: 'iSCSI SAN (4-NIC)', iscsi_6nic: 'iSCSI SAN (6-NIC)' };
        if (state.disaggStorageType) hostNetworkingRows += renderRow('Storage Type', escapeHtml(storageTypeLabels[state.disaggStorageType] || state.disaggStorageType));
        if (state.disaggPortCount) hostNetworkingRows += renderRow('Ports per Node', escapeHtml(String(state.disaggPortCount)), { mono: true });
        hostNetworkingRows += renderRow('Backup Network', state.disaggBackupEnabled ? 'Enabled' : 'Disabled');

        // Multi-rack scale
        if (state.disaggRackCount && state.disaggNodesPerRack) {
            hostNetworkingRows += renderRow('Racks', escapeHtml(String(state.disaggRackCount)), { mono: true });
            hostNetworkingRows += renderRow('Nodes per Rack', escapeHtml(String(state.disaggNodesPerRack)), { mono: true });
        }

        // NIC Mapping
        if (state.disaggPortCount && typeof getDisaggPortList === 'function') {
            const dPorts = getDisaggPortList();
            if (dPorts.length > 0) {
                const slotGroups = {};
                for (const dp of dPorts) {
                    const slotLabel = dp.slot === 'ocp' ? 'OCP' : dp.slot === 'pcie1' ? 'PCIe1' : dp.slot === 'pcie2' ? 'PCIe2' : dp.slot === 'backup' ? 'Backup' : dp.slot === 'bmc' ? 'BMC' : dp.slot;
                    if (!slotGroups[slotLabel]) slotGroups[slotLabel] = [];
                    const displayName = (typeof getDisaggPortDisplayName === 'function') ? getDisaggPortDisplayName(dp) : dp.defaultName;
                    slotGroups[slotLabel].push(displayName);
                }
                const nicLines = [];
                for (const [slot, names] of Object.entries(slotGroups)) {
                    nicLines.push(`${slot}: ${names.join(', ')}`);
                }
                hostNetworkingRows += `<div class="summary-row">
                    <div class="summary-label">NIC Mapping</div>
                    ${renderMultilineValue(nicLines)}
                </div>`;
            }
        }

        // VLANs
        const dv = state.disaggVlans;
        if (dv) {
            const vlanLines = [];
            if (dv.mgmt != null) vlanLines.push(`Management: ${dv.mgmt}`);
            if (dv.cluster1 != null) vlanLines.push(`Cluster 1: ${dv.cluster1}`);
            if (dv.cluster2 != null) vlanLines.push(`Cluster 2: ${dv.cluster2}`);
            if (state.disaggStorageType === 'iscsi_4nic') {
                vlanLines.push('iSCSI-A: shared with Cluster 1');
                vlanLines.push('iSCSI-B: shared with Cluster 2');
            } else if (state.disaggStorageType === 'iscsi_6nic') {
                if (dv.iscsiA != null) vlanLines.push(`iSCSI-A: ${dv.iscsiA}`);
                if (dv.iscsiB != null) vlanLines.push(`iSCSI-B: ${dv.iscsiB}`);
            }
            if (state.disaggBackupEnabled && dv.backup != null) vlanLines.push(`Backup: ${dv.backup}`);
            if (vlanLines.length > 0) {
                hostNetworkingRows += `<div class="summary-row">
                    <div class="summary-label">VLANs</div>
                    ${renderMultilineValue(vlanLines, { mono: true })}
                </div>`;
            }
        }

        // Intent Overrides
        if (state.disaggIntentOverrides) {
            const dov = state.disaggIntentOverrides;
            for (const [key, ov] of Object.entries(dov)) {
                if (!ov) continue;
                const label = key === 'mgmt_compute' ? 'Mgmt+Compute' : key === 'backup' ? 'Backup' : key;
                if (ov.rdmaMode) hostNetworkingRows += renderRow(`RDMA — ${label}`, escapeHtml(ov.rdmaMode));
                if (ov.jumboFrames) hostNetworkingRows += renderRow(`Jumbo — ${label}`, escapeHtml(ov.jumboFrames));
            }
        }

        // Storage Pool + SAN LUN IDs (Disaggregated is auto-locked to InfraOnly)
        if (state.storagePoolConfiguration) hostNetworkingRows += renderRow('Storage Pool', escapeHtml(state.storagePoolConfiguration));
        if (state.storagePoolConfiguration === 'InfraOnly') {
            const volLun = state.infraVolLunId ? escapeHtml(String(state.infraVolLunId)) : '<span style="color:var(--text-tertiary);">(missing)</span>';
            const perfLun = state.infraPerfLunId ? escapeHtml(String(state.infraPerfLunId)) : '<span style="color:var(--text-tertiary);">(missing)</span>';
            hostNetworkingRows += renderRow('SAN Infra Volume LUN ID', volLun, { mono: true });
            hostNetworkingRows += renderRow('SAN Perf Volume LUN ID', perfLun, { mono: true });
        }
    } else {
        // ── HCI Host Networking summary ──
        if (state.storage) hostNetworkingRows += renderRow('Storage', escapeHtml(capitalize(state.storage)));
        if (state.ports) hostNetworkingRows += renderRow('Ports', escapeHtml(state.ports), { mono: true });
        if (state.storagePoolConfiguration) hostNetworkingRows += renderRow('Storage Pool', escapeHtml(state.storagePoolConfiguration));
        // HCI can also pick InfraOnly — render LUN IDs in that case too
        if (state.storagePoolConfiguration === 'InfraOnly') {
            const volLun = state.infraVolLunId ? escapeHtml(String(state.infraVolLunId)) : '<span style="color:var(--text-tertiary);">(missing)</span>';
            const perfLun = state.infraPerfLunId ? escapeHtml(String(state.infraPerfLunId)) : '<span style="color:var(--text-tertiary);">(missing)</span>';
            hostNetworkingRows += renderRow('SAN Infra Volume LUN ID', volLun, { mono: true });
            hostNetworkingRows += renderRow('SAN Perf Volume LUN ID', perfLun, { mono: true });
        }
        if (state.intent) {
            hostNetworkingRows += renderRow('Intent', escapeHtml(formatIntent(state.intent)));

            // NIC mapping (render multiline)
            if (state.ports && state.intent !== 'custom') {
                const portCount = parseInt(state.ports);
                const nicMapping = getNicMapping(state.intent, portCount, state.storage === 'switchless');
                if (nicMapping) {
                    const lines = String(nicMapping).split('<br>').map(s => s.trim()).filter(Boolean);
                    hostNetworkingRows += `<div class="summary-row">
                        <div class="summary-label">NIC Mapping</div>
                        ${renderMultilineValue(lines)}
                    </div>`;
                }
            } else if (state.intent === 'custom' && state.customIntents) {
                const customMapping = getCustomNicMapping(state.customIntents, parseInt(state.ports));
                if (customMapping) {
                    const lines = String(customMapping).split('<br>').map(s => s.trim()).filter(Boolean);
                    hostNetworkingRows += `<div class="summary-row">
                        <div class="summary-label">NIC Mapping</div>
                        ${renderMultilineValue(lines)}
                    </div>`;
                }
            }
        }
        if (state.storageAutoIp) {
            hostNetworkingRows += renderRow('Storage Auto IP', state.storageAutoIp === 'enabled' ? 'Enabled' : 'Disabled');
        }

        // Intent Overrides summary (per NIC set)
        if (state.intentOverrides && state.intent && state.ports) {
            const groups = getIntentNicGroups(state.intent, parseInt(state.ports));
            for (const g of groups) {
                const ov = state.intentOverrides[g.key];
                if (!ov) continue;
                if (ov.rdmaMode) hostNetworkingRows += renderRow(`RDMA — ${g.label}`, escapeHtml(ov.rdmaMode));
                if (ov.jumboFrames) hostNetworkingRows += renderRow(`Jumbo Frames — ${g.label}`, escapeHtml(ov.jumboFrames));

                if (g.key === 'storage' || g.key === 'custom_storage' || g.key === 'all') {
                    const count = getStorageVlanOverrideNetworkCount();
                    for (let n = 1; n <= count; n++) {
                        const vlanKey = `storageNetwork${n}VlanId`;
                        const legacyKey = n === 1 ? 'storageVlanNic1' : (n === 2 ? 'storageVlanNic2' : undefined);
                        const vVal = (ov[vlanKey] !== undefined && ov[vlanKey] !== null)
                            ? ov[vlanKey]
                            : (legacyKey ? ov[legacyKey] : undefined);
                        if (vVal !== undefined && vVal !== null) {
                            hostNetworkingRows += renderRow(`Storage Network ${n} VLAN ID — ${g.label}`, escapeHtml(vVal), { mono: true });
                        }
                    }
                }
            }
        }
    }

    // Step 09–11: Connectivity
    let connectivityRows = '';
    if (state.outbound) connectivityRows += renderRow('Outbound', escapeHtml(formatOutbound(state.outbound)));
    if (state.arc) connectivityRows += renderRow('Arc Gateway', state.arc === 'arc_gateway' ? 'Enabled' : 'Disabled');
    if (state.proxy) {
        const proxyIp = state.proxy === 'proxy' && state.proxyServerIp ? ` (${escapeHtml(state.proxyServerIp)})` : '';
        connectivityRows += renderRow('Proxy', state.proxy === 'no_proxy' ? 'Disabled' : 'Enabled' + proxyIp);
    }

    // Step 12–14: Infrastructure network
    let infraNetworkRows = '';
    if (state.ip) infraNetworkRows += renderRow('IP', escapeHtml(capitalize(state.ip)));
    if (state.nodeSettings && state.nodeSettings.length > 0) {
        const lines = state.nodeSettings
            .map((n, idx) => {
                const name = (n && n.name) ? String(n.name).trim() : '';
                const ipCidr = (n && n.ipCidr) ? String(n.ipCidr).trim() : '';
                if (!name && !ipCidr) return `Node ${idx + 1}: (not set)`;
                if (name && ipCidr) return `${name} — ${ipCidr}`;
                return `${name || `Node ${idx + 1}`} — ${ipCidr || '(IP not set)'}`;
            })
            .filter(Boolean);
        infraNetworkRows += `<div class="summary-row">
            <div class="summary-label">Nodes</div>
            ${renderMultilineValue(lines)}
        </div>`;
    }
    if (state.infraVlan) {
        const vlanLabel = state.infraVlan === 'custom' ? 'Custom VLAN' : 'Default VLAN';
        infraNetworkRows += renderRow('Infra VLAN', escapeHtml(vlanLabel));
        if (state.infraVlan === 'custom' && state.infraVlanId) {
            infraNetworkRows += renderRow('Infra VLAN ID', escapeHtml(state.infraVlanId), { mono: true });
        }
    }
    if (state.infraCidr) infraNetworkRows += renderRow('Infra Network', escapeHtml(state.infraCidr), { mono: true });
    if (state.infra) infraNetworkRows += renderRow('Infra Range', escapeHtml(`${state.infra.start} - ${state.infra.end}`), { mono: true });
    if (state.infraGateway) infraNetworkRows += renderRow('Default Gateway', escapeHtml(state.infraGateway), { mono: true });

    // Step 15: Active Directory
    let activeDirectoryRows = '';
    if (state.activeDirectory) {
        const adType = state.activeDirectory === 'azure_ad' ? 'Active Directory' : 'Local Identity';
        activeDirectoryRows += renderRow('Identity', escapeHtml(adType));
        if (state.activeDirectory === 'azure_ad' && state.adDomain) {
            activeDirectoryRows += renderRow('AD Domain', escapeHtml(state.adDomain), { mono: true });
        }
        if (state.dnsServers && state.dnsServers.length > 0) {
            activeDirectoryRows += renderRow('DNS Servers', escapeHtml(state.dnsServers.join(', ')), { mono: true });
        }
        if (state.localDnsZone) {
            activeDirectoryRows += renderRow('Local DNS Zone', escapeHtml(state.localDnsZone), { mono: true });
        }
    }

    // Security Configuration
    let securityRows = '';
    if (state.securityConfiguration) {
        const secType = state.securityConfiguration === 'recommended' ? 'Recommended (Secure by default)' : 'Customized';
        securityRows += renderRow('Security Level', escapeHtml(secType));
        if (state.securityConfiguration === 'customized' && state.securitySettings) {
            const settings = [];
            if (state.securitySettings.driftControlEnforced !== undefined) {
                settings.push(`Drift Control: ${state.securitySettings.driftControlEnforced ? 'On' : 'Off'}`);
            }
            if (state.securitySettings.bitlockerBootVolume !== undefined) {
                settings.push(`Bitlocker Boot: ${state.securitySettings.bitlockerBootVolume ? 'On' : 'Off'}`);
            }
            if (state.securitySettings.bitlockerDataVolumes !== undefined) {
                settings.push(`Bitlocker Data: ${state.securitySettings.bitlockerDataVolumes ? 'On' : 'Off'}`);
            }
            if (state.securitySettings.wdacEnforced !== undefined) {
                settings.push(`WDAC: ${state.securitySettings.wdacEnforced ? 'On' : 'Off'}`);
            }
            if (state.securitySettings.credentialGuardEnforced !== undefined) {
                settings.push(`Credential Guard: ${state.securitySettings.credentialGuardEnforced ? 'On' : 'Off'}`);
            }
            if (state.securitySettings.smbSigningEnforced !== undefined) {
                settings.push(`SMB Signing: ${state.securitySettings.smbSigningEnforced ? 'On' : 'Off'}`);
            }
            if (state.securitySettings.smbClusterEncryption !== undefined) {
                settings.push(`SMB Encryption: ${state.securitySettings.smbClusterEncryption ? 'On' : 'Off'}`);
            }
            if (settings.length > 0) {
                securityRows += `<div class="summary-row">
            <div class="summary-label">Security Controls</div>
            ${renderMultilineValue(settings)}
        </div>`;
            }
        }
    }

    // Step 16: Software Defined Networking
    let sdnRows = '';
    if (state.sdnFeatures && state.sdnFeatures.length > 0) {
        const featureNames = {
            'lnet': 'LNET',
            'nsg': 'NSG'
        };
        const features = state.sdnFeatures.map(f => featureNames[f] || f).join(', ');
        sdnRows += renderRow('SDN Features', escapeHtml(features));
        sdnRows += renderRow('SDN Management', 'Arc Managed');
    }

    const scenarioScaleHtml = renderSection('Scenario & Scale', 'summary-section-title--infra', scenarioScaleRows);
    const rackAwareHtml = renderSection('Rack Aware', 'summary-section-title--infra', rackAwareRows);
    const hostNetworkingHtml = renderSection('Host Networking', 'summary-section-title--net', hostNetworkingRows);
    const connectivityHtml = renderSection('Connectivity', 'summary-section-title--mgmt', connectivityRows);
    const infraNetworkHtml = renderSection('Infrastructure Network', 'summary-section-title--infra', infraNetworkRows);
    const activeDirectoryHtml = renderSection('Active Directory', 'summary-section-title--mgmt', activeDirectoryRows);
    const securityHtml = renderSection('Security Configuration', 'summary-section-title--mgmt', securityRows);
    const sdnHtml = renderSection('Software Defined Networking', 'summary-section-title--net', sdnRows);

    let html = scenarioScaleHtml + rackAwareHtml + hostNetworkingHtml + connectivityHtml + infraNetworkHtml + activeDirectoryHtml + securityHtml + sdnHtml;
    if (!html) {
        html = '<div class="summary-section"><div style="color:var(--text-secondary); font-style:italic">Select options to see summary...</div></div>';
    }

    content.innerHTML = html;

    renderDiagram();
    updateStepIndicators();
    updateMissingSectionsDisplay();
}

function renderDiagram() {
    const container = document.getElementById('summary-diagram-container');
    if (!container) return;
    if (!state.nodes) {
        container.innerHTML = '';
        return;
    }

    // ── Disaggregated mini node diagram ──
    if (state.architecture === 'disaggregated') {
        const dn = parseInt(state.nodes === '16+' ? 16 : state.nodes) || 1;
        const isMultiRack = state.disaggRackCount && state.disaggRackCount > 1;
        const nodesPerRack = state.disaggNodesPerRack || dn;
        const rackCount = state.disaggRackCount || 1;
        const totalNodes = isMultiRack ? (rackCount * nodesPerRack) : dn;

        // Build port slot list with colors
        const slotColors = {
            ocp: { bg: 'var(--accent-blue)', label: 'Mgmt+Compute' },
            pcie1: { bg: 'var(--accent-purple)', label: 'Cluster' },
            pcie2: { bg: 'var(--success)', label: 'iSCSI Storage' },
            backup: { bg: '#f59e0b', label: 'Backup' },
            bmc: { bg: '#6b7280', label: 'BMC' }
        };

        // Determine which slots are present
        const st = state.disaggStorageType || 'fc_san';
        const hasBackup = state.disaggBackupEnabled;
        const isVnicMode = (st === 'iscsi_6nic' && hasBackup);
        const portSlots = ['ocp', 'pcie1'];
        if (st === 'iscsi_6nic' && !isVnicMode) portSlots.push('pcie2');
        if (hasBackup) portSlots.push('backup');
        portSlots.push('bmc');

        const renderDisaggNodeHtml = (idx) => {
            let portsHtml = '<div style="display:flex; gap:3px; justify-content:center; margin-bottom:6px;">';
            for (const slot of portSlots) {
                const c = slotColors[slot] || slotColors.bmc;
                if (slot === 'bmc') {
                    // Single port, smaller
                    portsHtml += `<div style="width:4px; height:12px; background:${c.bg}; border-radius:1px; opacity:0.5;" title="${c.label}"></div>`;
                } else {
                    // 2 ports per slot
                    portsHtml += '<div style="display:flex; gap:1px;">';
                    portsHtml += `<div style="width:5px; height:12px; background:${c.bg}; border-radius:1px;" title="${c.label} P1"></div>`;
                    portsHtml += `<div style="width:5px; height:12px; background:${c.bg}; border-radius:1px;" title="${c.label} P2"></div>`;
                    portsHtml += '</div>';
                }
            }
            portsHtml += '</div>';

            const nodeName = (state.nodeSettings && state.nodeSettings[idx] && state.nodeSettings[idx].name)
                ? String(state.nodeSettings[idx].name).trim() : '';
            const rawLabel = nodeName || `Node ${idx + 1}`;
            const safeLabel = rawLabel.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

            return `<div style="background:rgba(255,255,255,0.05); border:1px solid var(--glass-border); padding:0.5rem; border-radius:4px; text-align:center; min-width:60px;">
                ${portsHtml}
                <div style="font-size:0.7rem; color:var(--text-secondary);">${safeLabel}</div>
            </div>`;
        };

        let html = '';
        if (isMultiRack) {
            html += '<div style="display:flex; flex-direction:column; gap:0.5rem; align-items:center; width:100%;">';
            let nodeIdx = 0;
            for (let r = 0; r < rackCount; r++) {
                const showCount = Math.min(nodesPerRack, 4);
                html += '<div style="border:1px dashed var(--glass-border); padding:0.5rem; border-radius:8px; text-align:center; width:100%; background:rgba(0,0,0,0.2);">';
                html += `<div style="font-size:0.6rem; margin-bottom:0.5rem; color:var(--text-secondary);">Rack ${r + 1}</div>`;
                html += '<div style="display:flex; gap:0.5rem; justify-content:center; align-items:flex-end; flex-wrap:wrap;">';
                for (let i = 0; i < showCount; i++) {
                    html += renderDisaggNodeHtml(nodeIdx + i);
                }
                if (nodesPerRack > 4) html += `<div style="font-size:0.65rem; color:var(--text-secondary); align-self:center;">+${nodesPerRack - 4}</div>`;
                html += '</div></div>';
                nodeIdx += nodesPerRack;
            }
            html += '</div>';
        } else {
            const showCount = Math.min(totalNodes, 4);
            html += '<div style="display:flex; justify-content:center; gap:0.5rem; align-items:flex-end; flex-wrap:wrap;">';
            for (let i = 0; i < showCount; i++) html += renderDisaggNodeHtml(i);
            html += '</div>';
            if (totalNodes > 4) html += `<div style="text-align:center; font-size:0.7rem; color:var(--text-secondary); margin-top:0.5rem;">+ ${totalNodes - 4} more nodes</div>`;
        }

        // Legend
        const legendItems = [
            { color: slotColors.ocp.bg, label: 'M+C' },
            { color: slotColors.pcie1.bg, label: 'Cluster' }
        ];
        if (st === 'iscsi_6nic' && !isVnicMode) legendItems.push({ color: slotColors.pcie2.bg, label: 'iSCSI' });
        if (hasBackup) legendItems.push({ color: slotColors.backup.bg, label: 'Backup' });
        legendItems.push({ color: slotColors.bmc.bg, label: 'BMC' });

        html += '<div style="display:flex; justify-content:center; gap:0.5rem; margin-top:0.75rem; padding-top:0.5rem; border-top:1px solid rgba(255,255,255,0.05); font-size:0.6rem; color:var(--text-secondary);">';
        for (const item of legendItems) {
            html += `<div style="display:flex; align-items:center; gap:3px;"><div style="width:6px; height:6px; background:${item.color}; border-radius:50%;"></div>${item.label}</div>`;
        }
        html += '</div>';

        container.innerHTML = html;
        return;
    }

    // ── HCI mini node diagram ──
    const n = parseInt(state.nodes === '16+' ? 16 : state.nodes) || 1;
    const isRackAware = state.scale === 'rack_aware';

    // In rack aware, n is 4, 6 or 8.
    const showN = isRackAware ? n : Math.min(n, 4);
    const p = parseInt(state.ports) || 0;
    const intent = state.intent;

    // Helper to determine traffic based on adapter mapping or defaults
    const getTraffic = (portIdx) => {
        // portIdx is 0-based, nic is 1-based
        const nic = portIdx + 1;
        if (!intent) return [];

        // If adapter mapping is confirmed, use it for all intent types
        if (state.adapterMappingConfirmed && state.adapterMapping && state.adapterMapping[nic]) {
            const mapping = state.adapterMapping[nic];
            if (mapping === 'mgmt') return ['m'];
            if (mapping === 'compute') return ['c'];
            if (mapping === 'storage') return ['s'];
            if (mapping === 'mgmt_compute') return ['m', 'c'];
            if (mapping === 'compute_storage') return ['c', 's'];
            if (mapping === 'all') return ['m', 'c', 's'];
            if (mapping === 'pool') return []; // unused
            return [];
        }

        // Fall back to default logic based on intent type
        if (intent === 'all_traffic') return ['m', 'c', 's'];
        if (intent === 'mgmt_compute') {
            // Special case: with 2 ports, NIC1 is Mgmt+Compute and NIC2 is Storage.
            if (p === 2) {
                return portIdx === 0 ? ['m', 'c'] : ['s'];
            }
            const assignment = getMgmtComputeNicAssignment(p);
            return assignment.mgmtCompute.includes(nic) ? ['m', 'c'] : ['s'];
        }
        if (intent === 'compute_storage') {
            if (portIdx < 2) return ['m'];
            return ['c', 's'];
        }
        if (intent === 'custom') {
            const val = (state.customIntents && state.customIntents[nic]) || 'unused';
            if (val === 'mgmt') return ['m'];
            if (val === 'compute') return ['c'];
            if (val === 'storage') return ['s'];
            if (val === 'mgmt_compute') return ['m', 'c'];
            if (val === 'compute_storage') return ['c', 's'];
            if (val === 'all') return ['m', 'c', 's'];
            return []; // unused
        }
        return [];
    };

    const renderNodeHtml = (i) => {
        let portsHtml = '';
        if (p > 0) {
            portsHtml = '<div style="display:flex; gap:4px; justify-content:center; margin-bottom:6px;">';
            for (let j = 0; j < p; j++) {
                const traffic = getTraffic(j);

                if (!intent) {
                    portsHtml += '<div style="width:6px; height:14px; background:rgba(255,255,255,0.1); border-radius:2px;"></div>';
                } else {
                    const hasM = traffic.includes('m');
                    const hasC = traffic.includes('c');
                    const hasS = traffic.includes('s');
                    const isEmpty = traffic.length === 0;

                    if (isEmpty) {
                        portsHtml += '<div style="width:6px; height:14px; background:rgba(255,255,255,0.05); border-radius:2px; border:1px dashed rgba(255,255,255,0.2);" title="Unused"></div>';
                    } else {
                        portsHtml += `<div style="display:flex; flex-direction:column; gap:1px;">
                            <div style="width:6px; height:4px; border-radius:1px; background:${hasM ? 'var(--accent-blue)' : 'rgba(255,255,255,0.05)'};" title="Management"></div>
                            <div style="width:6px; height:4px; border-radius:1px; background:${hasC ? 'var(--accent-purple)' : 'rgba(255,255,255,0.05)'};" title="Compute"></div>
                            <div style="width:6px; height:4px; border-radius:1px; background:${hasS ? 'var(--success)' : 'rgba(255,255,255,0.05)'};" title="Storage"></div>
                        </div>`;
                    }
                }
            }
            portsHtml += '</div>';
        } else {
            portsHtml = '<span style="font-size:10px; color:#555">-</span>';
        }

        return `
        <div style="background:rgba(255,255,255,0.05); border:1px solid var(--glass-border); padding:0.5rem; border-radius:4px; text-align:center; min-width:60px;">
             ${portsHtml}
             <div style="font-size:0.7rem; color:var(--text-secondary);">Node ${i + 1}</div>
        </div>`;
    };

    let html = '';

    if (isRackAware) {
        const half = Math.ceil(showN / 2);

        html += '<div style="display:flex; flex-direction:column; gap:0.5rem; align-items:center; width:100%;">';

        // Room 1
        html += '<div style="border:1px dashed var(--glass-border); padding:0.5rem; border-radius:8px; text-align:center; width:100%; background:rgba(0,0,0,0.2);">';
        html += '<div style="font-size:0.6rem; margin-bottom:0.5rem; color:var(--text-secondary);">Room 1 (Rack A)</div>';
        html += '<div style="display:flex; gap:0.5rem; justify-content:center; align-items:flex-end; flex-wrap:wrap;">';
        for (let i = 0; i < half; i++) html += renderNodeHtml(i);
        html += '</div></div>';

        // Room 2
        html += '<div style="border:1px dashed var(--glass-border); padding:0.5rem; border-radius:8px; text-align:center; width:100%; background:rgba(0,0,0,0.2);">';
        html += '<div style="font-size:0.6rem; margin-bottom:0.5rem; color:var(--text-secondary);">Room 2 (Rack B)</div>';
        html += '<div style="display:flex; gap:0.5rem; justify-content:center; align-items:flex-end; flex-wrap:wrap;">';
        for (let i = half; i < showN; i++) html += renderNodeHtml(i);
        html += '</div></div>';

        html += '</div>';

    } else {
        html += '<div style="display:flex; justify-content:center; gap:0.5rem; align-items:flex-end; flex-wrap:wrap;">';
        for (let i = 0; i < showN; i++) {
            html += renderNodeHtml(i);
        }
        html += '</div>';
    }

    // Legend
    if (intent) {
        html += `
        <div style="display:flex; justify-content:center; gap:0.5rem; margin-top:0.75rem; padding-top:0.5rem; border-top:1px solid rgba(255,255,255,0.05); font-size:0.6rem; color:var(--text-secondary);">
            <div style="display:flex; align-items:center; gap:3px;"><div style="width:6px; height:6px; background:var(--accent-blue); border-radius:50%;"></div>Mgmt</div>
            <div style="display:flex; align-items:center; gap:3px;"><div style="width:6px; height:6px; background:var(--accent-purple); border-radius:50%;"></div>Comp</div>
            <div style="display:flex; align-items:center; gap:3px;"><div style="width:6px; height:6px; background:var(--success); border-radius:50%;"></div>Stor</div>
        </div>
        `;
    }
    if (!isRackAware && n > 4) html += '<div style="text-align:center; font-size:0.7rem; color:var(--text-secondary); margin-top:0.5rem;">+ ' + (n - 4) + ' more nodes</div>';

    container.innerHTML = html;
}

// NOTE: Formatting functions moved to js/formatting.js:
// - getProxyLabel()
// - formatScenario()
// - formatScale()
// - formatOutbound()
// - formatIntent()
// - formatRegion()
// - formatLocalInstanceRegion()

// NOTE: capitalize() moved to js/utils.js

function getRequiredRdmaPortCount() {
    const n = parseInt(state.nodes, 10);

    // Standard (Hyperconverged) + Switchless topologies require more RDMA ports.
    if (state.scale === 'medium' && state.storage === 'switchless') {
        if (n === 3) return 4;
        if (n === 4) return 6;
    }

    // Default rule: require at least two RDMA-capable ports (including single-node).
    return 2;
}

/**
 * Get indices of ports that have duplicate adapter names.
 * Compares all port display names (custom or default) and returns indices of duplicates.
 * @returns {Set<number>} Set of 0-based port indices that have duplicate names
 */
function getDuplicateAdapterNameIndices() {
    const cfg = Array.isArray(state.portConfig) ? state.portConfig : [];
    const portCount = cfg.length;
    const nameToIndices = new Map();

    // Build map of name -> indices
    for (let i = 0; i < portCount; i++) {
        const name = getPortDisplayName(i + 1).toLowerCase();
        if (!nameToIndices.has(name)) {
            nameToIndices.set(name, []);
        }
        nameToIndices.get(name).push(i);
    }

    // Collect indices of duplicates
    const duplicateIndices = new Set();
    for (const indices of nameToIndices.values()) {
        if (indices.length > 1) {
            indices.forEach(idx => duplicateIndices.add(idx));
        }
    }

    return duplicateIndices;
}

function renderPortConfiguration(count) {
    const container = document.getElementById('port-config-grid');
    container.innerHTML = '';

    const isConfirmed = state.portConfigConfirmed === true;
    const duplicateIndices = getDuplicateAdapterNameIndices();

    for (let i = 0; i < count; i++) {
        const config = state.portConfig[i];
        const displayName = getPortDisplayName(i + 1);
        const hasCustomName = config.customName && config.customName.trim();
        const isDuplicate = duplicateIndices.has(i);

        // Determine border color: red for duplicate, blue for custom, default otherwise
        const borderColor = isDuplicate ? '#ef4444' : (hasCustomName ? 'var(--accent-blue)' : 'rgba(255,255,255,0.15)');
        // Determine label: 'duplicate' warning or 'custom' indicator
        const labelHtml = isDuplicate
            ? '<span style="font-size:10px; color:#ef4444; font-weight:600;">⚠ duplicate</span>'
            : (hasCustomName ? '<span style="font-size:10px; color:var(--accent-blue); opacity:0.7;">custom</span>' : '');

        const card = document.createElement('div');
        card.className = `port-config-card ${config.rdma ? 'rdma-active' : ''} ${isConfirmed ? 'confirmed' : ''}`;
        card.innerHTML = `
            <div class="port-name-row" style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px;">
                <div class="port-name-display" style="display:flex; align-items:center; gap:6px;">
                    <input type="text"
                        class="port-name-input"
                        value="${escapeHtml(displayName)}"
                        placeholder="Port ${i + 1}"
                        maxlength="30"
                        ${isConfirmed ? 'readonly' : ''}
                        data-port-index="${i}"
                        style="background:${isConfirmed ? 'transparent' : 'rgba(255,255,255,0.05)'}; border:1px solid ${borderColor}; color:var(--text-primary); font-size:1rem; font-weight:600; padding:4px 8px; border-radius:4px; width:140px; transition:all 0.2s; cursor:${isConfirmed ? 'default' : 'text'};"
                        onchange="updatePortConfig(${i}, 'customName', this.value);"
                        onkeydown="if(event.key==='Enter'){this.blur();}"
                        title="${isDuplicate ? 'Duplicate adapter name - each port must have a unique name' : (isConfirmed ? 'Edit configuration to rename' : 'Enter custom port name')}">
                    ${config.rdma ? '<span style="color:var(--accent-purple); font-size:16px;">⚡</span>' : ''}
                </div>
                ${labelHtml}
            </div>
            <div class="config-row">
                <span class="config-label">Speed</span>
                <select class="speed-select" onchange="updatePortConfig(${i}, 'speed', this.value)" ${isConfirmed ? 'disabled' : ''}>
                    <option value="1GbE" ${config.speed === '1GbE' ? 'selected' : ''}>1 GbE</option>
                    <option value="10GbE" ${config.speed === '10GbE' ? 'selected' : ''}>10 GbE</option>
                    <option value="25GbE" ${config.speed === '25GbE' ? 'selected' : ''}>25 GbE</option>
                    <option value="100GbE" ${config.speed === '100GbE' ? 'selected' : ''}>100 GbE</option>
                </select>
            </div>
            <div class="config-row">
                <label class="rdma-check-container">
                    <input type="checkbox" class="rdma-checkbox"
                        ${config.rdma ? 'checked' : ''}
                        ${isConfirmed ? 'disabled' : ''}
                        onchange="updatePortConfig(${i}, 'rdma', this.checked)">
                    <span class="rdma-label">RDMA Capable</span>
                </label>
            </div>
        `;
        container.appendChild(card);
    }

    // Show/hide confirm button and confirmed message
    const confirmContainer = document.getElementById('port-config-confirm-container');
    const confirmedMsg = document.getElementById('port-config-confirmed-msg');
    if (confirmContainer && confirmedMsg) {
        if (isConfirmed) {
            confirmContainer.classList.add('hidden');
            confirmedMsg.classList.remove('hidden');
        } else {
            confirmContainer.classList.remove('hidden');
            confirmedMsg.classList.add('hidden');
        }
    }
}

// Confirm port configuration
function confirmPortConfiguration() {
    state.portConfigConfirmed = true;
    updateUI();
    showToast('Port configuration confirmed', 'success');
}

// Edit port configuration (reset confirmed state)
function editPortConfiguration() {
    state.portConfigConfirmed = false;
    updateUI();
}

function updatePortConfig(index, key, value) {
    if (state.portConfig && state.portConfig[index]) {
        // Handle custom name update
        if (key === 'customName') {
            const trimmed = String(value || '').trim();
            // If user clears the field or sets it to default "Port N", remove custom name
            if (!trimmed || trimmed === `Port ${index + 1}`) {
                state.portConfig[index].customName = null;
            } else {
                state.portConfig[index].customName = trimmed;
            }
            updateUI();

            // Check for duplicates after UI update and show warning toast
            const duplicates = getDuplicateAdapterNameIndices();
            if (duplicates.size > 0) {
                showToast('Duplicate adapter names detected. Each port must have a unique name.', 'warning');
            }
            return;
        }

        // Guardrail: enforce minimum RDMA-enabled ports.
        // If the user attempts to disable RDMA and it would drop below the minimum, block the change.
        try {
            const requiredRdma = getRequiredRdmaPortCount();
            if (requiredRdma > 0 && (key === 'rdma' || key === 'rdmaMode')) {
                const cfg = Array.isArray(state.portConfig) ? state.portConfig : [];
                const currentRdmaEnabled = cfg.filter(p => p && p.rdma === true).length;

                const isDisablingRdma =
                    (key === 'rdma' && value === false && state.portConfig[index].rdma === true) ||
                    (key === 'rdmaMode' && String(value) === 'Disabled' && state.portConfig[index].rdma === true);

                if (isDisablingRdma && (currentRdmaEnabled - 1) < requiredRdma) {
                    state.rdmaGuardMessage = '⚠ Not supported: At least ' + String(requiredRdma) + ' port(s) must remain RDMA capable.';
                    updateUI();
                    return;
                }
            }
        } catch (e) {
            // ignore
        }

        state.portConfig[index][key] = value;

        // Keep RDMA fields coherent and treat Step 07 actions as authoritative.
        if (key === 'rdma') {
            state.portConfig[index].rdmaManual = true;
            if (value === false) {
                state.portConfig[index].rdmaMode = 'Disabled';
            } else {
                if (!state.portConfig[index].rdmaMode || state.portConfig[index].rdmaMode === 'Disabled') {
                    state.portConfig[index].rdmaMode = 'RoCEv2';
                }
            }
        }

        if (key === 'rdmaMode') {
            state.portConfig[index].rdmaManual = true;
            state.portConfig[index].rdma = (String(value) !== 'Disabled');
        }
        updateUI();
    }
}

updateUI();

const INFRA_POOL_MIN_IPS = 6;

function getMinimumInfraPoolEnd(startIp) {
    const octets = String(startIp || '').trim().split('.');
    if (octets.length !== 4 || octets.some(octet => !/^\d{1,3}$/.test(octet) || Number(octet) > 255)) {
        return null;
    }

    const start = octets.reduce((value, octet) => (value * 256) + Number(octet), 0);
    const end = start + INFRA_POOL_MIN_IPS - 1;
    if (end > 0xFFFFFFFF) return null;

    return [
        Math.floor(end / 0x1000000) % 256,
        Math.floor(end / 0x10000) % 256,
        Math.floor(end / 0x100) % 256,
        end % 256
    ].join('.');
}

function updateInfraPoolEndFromStart() {
    const startInput = document.getElementById('infra-ip-start');
    const endInput = document.getElementById('infra-ip-end');
    if (!startInput || !endInput) return;

    const endWasAutoGenerated = state.infraPoolEndAuto || endInput.dataset.autoMinimumEnd === 'true';
    if (!endInput.value.trim() || endWasAutoGenerated) {
        const minimumEnd = getMinimumInfraPoolEnd(startInput.value);
        endInput.value = minimumEnd || '';
        if (minimumEnd) {
            endInput.dataset.autoMinimumEnd = 'true';
            state.infraPoolEndAuto = true;
        } else {
            delete endInput.dataset.autoMinimumEnd;
            state.infraPoolEndAuto = false;
        }
    }

    markInfraPoolManual();
}

function markInfraPoolEndManual() {
    const endInput = document.getElementById('infra-ip-end');
    if (endInput) delete endInput.dataset.autoMinimumEnd;
    state.infraPoolEndAuto = false;
    markInfraPoolManual();
}

function updateInfraNetwork() {
    syncInfraProxyFromInput();
    validateInfraNetworkInputs();
    renderInfraProxyField();
    renderInfraReservedRangeNote();
    updateSummary();
    updateUI();
    if (typeof renderInfraSubnetBar === 'function') {
        renderInfraSubnetBar();
    }
    saveStateToLocalStorage();
}

function isProxyServerIpRequired(s) {
    return Boolean(s && s.proxy === 'proxy');
}

// Returns '' when no proxy IP is required or it is valid; otherwise a message.
function getProxyServerIpError(s) {
    if (!isProxyServerIpRequired(s)) return '';
    const label = s.outbound === 'private' ? 'Azure Firewall private IP' : 'Proxy server IP';
    const value = String(s.proxyServerIp || '').trim();
    if (!value) return `Enter the ${label} address.`;
    const ipv4Regex = /^((25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    if (!ipv4Regex.test(value)) {
        return `${label} must be an IPv4 address only, without http://, a port or a prefix length (for example 192.168.1.50).`;
    }
    const ipL = ipToLong(value);
    const overlap = getReservedRangeOverlap(ipL, ipL);
    if (overlap && overlap.tier === 'arb') {
        return `${label} ${value} is inside ${overlap.range}, which Arc Resource Bridge reserves in every Azure Local version. Use an address outside 10.96.0.0/24 and 10.244.0.0/16.`;
    }
    if (overlap && !isAksServiceRangeAcknowledged(s)) {
        const blocker = getAksServiceRangeAckBlocker(s);
        if (blocker === 'aks_workloads') {
            return `${label} ${value} is inside the AKS service range (10.96.0.0/12). This design includes AKS-based workloads from the Sizer; AKS on Azure Local always reserves 10.96.0.0/12 and inherits this proxy. Use an address outside 10.96.0.0/12.`;
        }
        if (blocker === 'disconnected') {
            return `${label} ${value} is inside the Kubernetes service range (10.96.0.0/12). Disconnected deployments still reserve 10.96.0.0/12. Use an address outside 10.96.0.0/12.`;
        }
        if (s.arbReservedRangeMode === 'pre_2610_or_aks') {
            return `${label} ${value} is inside 10.96.0.0/12, which clusters created before Azure Local 2610 and AKS on Azure Local reserve. Use an address outside 10.96.0.0/12, or change the deployment selection above.`;
        }
        return `${label} ${value} is inside the Kubernetes service range (10.96.0.0/12). Select the Azure Local deployment above to continue.`;
    }
    if (s.infra && s.infra.start && s.infra.end && ipv4Regex.test(s.infra.start) && ipv4Regex.test(s.infra.end)
        && ipL >= ipToLong(s.infra.start) && ipL <= ipToLong(s.infra.end)) {
        return `${label} ${value} can't be inside the Infrastructure IP Pool (${s.infra.start} - ${s.infra.end}).`;
    }
    const nodes = Array.isArray(s.nodeSettings) ? s.nodeSettings : [];
    for (let i = 0; i < nodes.length; i++) {
        const nodeIp = String((nodes[i] && nodes[i].ipCidr) || '').split('/')[0].trim();
        if (ipv4Regex.test(nodeIp) && ipToLong(nodeIp) === ipL) {
            return `${label} ${value} can't be the same as ${String(nodes[i].name || '').trim() || 'Node ' + (i + 1)}'s IP address.`;
        }
    }
    return '';
}

function syncInfraProxyFromInput() {
    const input = document.getElementById('infra-proxy-ip');
    if (input && isProxyServerIpRequired(state)) {
        state.proxyServerIp = input.value.trim() || null;
    }
}

function renderInfraProxyField() {
    const section = document.getElementById('infra-proxy-section');
    if (!section) return;
    const required = isProxyServerIpRequired(state);
    section.classList.toggle('hidden', !required);
    if (!required) return;
    const isPrivatePath = state.outbound === 'private';
    const label = document.getElementById('infra-proxy-label');
    if (label) label.textContent = isPrivatePath ? 'Azure Firewall Private IP (Explicit Proxy)' : 'Proxy Server IP Address';
    const privateNote = document.getElementById('infra-proxy-private-note');
    if (privateNote) privateNote.classList.toggle('hidden', !isPrivatePath);
    const publicHelp = document.getElementById('infra-proxy-public-help');
    if (publicHelp) publicHelp.classList.toggle('hidden', isPrivatePath);
    const input = document.getElementById('infra-proxy-ip');
    if (input && document.activeElement !== input) input.value = state.proxyServerIp || '';
    const error = getProxyServerIpError(state);
    const hasValue = Boolean(String(state.proxyServerIp || '').trim());
    const err = document.getElementById('infra-proxy-error');
    if (err) {
        err.textContent = hasValue ? error : '';
        err.classList.toggle('hidden', !hasValue || !error);
    }
    const succ = document.getElementById('infra-proxy-success');
    if (succ) succ.classList.toggle('hidden', !hasValue || Boolean(error));
}

// Returns null when the span is usable, '' when the Step 15 acknowledgement box
// explains the block, or an error message.
function getInfraReservedRangeError(subject, overlap) {
    if (!overlap) return null;
    if (overlap.tier === 'arb') {
        return `${subject} overlaps ${overlap.range}, which Arc Resource Bridge reserves in every Azure Local version. Choose a network outside 10.96.0.0/24 and 10.244.0.0/16.`;
    }
    if (isAksServiceRangeAcknowledged(state)) return null;
    const blocker = getAksServiceRangeAckBlocker(state);
    if (blocker === 'aks_workloads') {
        return `${subject} is inside the AKS service range (10.96.0.0/12). This design includes AKS-based workloads from the Sizer (AKS Arc, Foundry, Edge RAG or Video Indexer). AKS on Azure Local always reserves 10.96.0.0/12 and this can't be changed. Choose a network outside 10.96.0.0/12, for example 10.0–10.95.x, 172.16.x or 192.168.x.`;
    }
    if (blocker === 'disconnected') {
        return `${subject} is inside the Kubernetes service range (10.96.0.0/12). Disconnected deployments still reserve 10.96.0.0/12. Choose a network outside 10.96.0.0/12, for example 10.0–10.95.x, 172.16.x or 192.168.x.`;
    }
    if (state.arbReservedRangeMode === 'pre_2610_or_aks') {
        return `${subject} is inside 10.96.0.0/12, which clusters created before Azure Local 2610 and AKS on Azure Local reserve. Choose a network outside 10.96.0.0/12, for example 10.0–10.95.x, 172.16.x or 192.168.x, or change the deployment selection above.`;
    }
    return '';
}

function isInfraReservedRangeEligible() {
    const subnet = getIpv4SubnetInfo(state.infraCidr || '');
    if (subnet && getInfraReservedRangeError('Infrastructure Network CIDR', getReservedRangeOverlap(subnet.network, subnet.broadcast)) !== null) return false;
    const start = ipv4ToInt(state.infra && state.infra.start);
    const end = ipv4ToInt(state.infra && state.infra.end);
    return start === null || end === null || getInfraReservedRangeError('Infrastructure IP Pool', getReservedRangeOverlap(start, end)) === null;
}

function renderInfraReservedRangeNote() {
    const note = document.getElementById('infra-aks-range-note');
    if (!note) return;
    const inAksBand = (startL, endL) => {
        const overlap = getReservedRangeOverlap(startL, endL);
        return Boolean(overlap && overlap.tier === 'aks');
    };
    const ipv4Regex = /^((25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    const items = [];
    const subnet = getIpv4SubnetInfo(state.infraCidr || '');
    if (subnet && inAksBand(subnet.network, subnet.broadcast)) items.push(subnet.cidr + ' (infrastructure network)');
    const proxyIp = String(state.proxyServerIp || '').trim();
    if (isProxyServerIpRequired(state) && ipv4Regex.test(proxyIp) && inAksBand(ipToLong(proxyIp), ipToLong(proxyIp))) {
        items.push(proxyIp + (state.outbound === 'private' ? ' (Azure Firewall private IP)' : ' (proxy server)'));
    }
    (Array.isArray(state.dnsServers) ? state.dnsServers : []).forEach(server => {
        const ip = String(server || '').trim();
        if (ipv4Regex.test(ip) && inAksBand(ipToLong(ip), ipToLong(ip))) items.push(ip + ' (DNS server)');
    });
    const show = items.length > 0 && !getAksServiceRangeAckBlocker(state);
    note.classList.toggle('hidden', !show);
    note.classList.toggle('visible', show);
    const itemsLabel = document.getElementById('infra-aks-range-cidr');
    if (itemsLabel) {
        itemsLabel.textContent = items.length > 1
            ? items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1] + ' are'
            : (items[0] || '') + ' is';
    }
    note.querySelectorAll('[data-arb-range-mode]').forEach(card => {
        const selected = card.dataset.arbRangeMode === state.arbReservedRangeMode;
        card.classList.toggle('selected', selected);
        card.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
    const prompt = document.getElementById('arb-range-mode-prompt');
    if (prompt) prompt.classList.toggle('hidden', Boolean(state.arbReservedRangeMode));
}

function selectArbReservedRangeMode(mode) { // eslint-disable-line no-unused-vars -- called from index.html onclick
    state.arbReservedRangeMode = (mode === 'new_2610_no_aks' || mode === 'pre_2610_or_aks') ? mode : null;
    updateInfraNetwork();
    if (Array.isArray(state.dnsServers) && state.dnsServers.length > 0 && typeof validateAllDnsServers === 'function') {
        validateAllDnsServers();
    }
}

function validateInfraNetworkInputs() {
    const cidrInput = document.getElementById('infra-cidr');
    const startInput = document.getElementById('infra-ip-start');
    const endInput = document.getElementById('infra-ip-end');
    const gatewayInput = document.getElementById('infra-default-gateway');
    const err = document.getElementById('infra-ip-error');
    const succ = document.getElementById('infra-ip-success');
    const gwErr = document.getElementById('infra-gateway-error');
    const gwSucc = document.getElementById('infra-gateway-success');

    // Hide messages
    if (err) err.classList.add('hidden');
    if (succ) succ.classList.add('hidden');
    if (gwErr) gwErr.classList.add('hidden');
    if (gwSucc) gwSucc.classList.add('hidden');

    if (!startInput || !endInput) return;

    state.infra = null;
    state.infraGateway = null;
    const cidr = cidrInput ? cidrInput.value.trim() : '';
    state.infraCidr = cidr || null;

    // If the field is cleared, allow auto-fill to resume.
    if (!cidr) {
        state.infraCidrAuto = true;
    }

    // DHCP: gateway isn't required/used for hosts/cluster IPs in this flow.
    if (gatewayInput && state.ip === 'dhcp') {
        gatewayInput.value = '';
        gatewayInput.disabled = true;
        state.infraGateway = null;
    } else if (gatewayInput) {
        gatewayInput.disabled = false;
    }

    const start = startInput.value.trim();
    const end = endInput.value.trim();

    const ipToLong = (ip) => {
        return ip.split('.').reduce((acc, octet) => {
            return (acc << 8) + parseInt(octet, 10);
        }, 0) >>> 0;
    };
    const longToIp = (n) => {
        return [
            (n >>> 24) & 0xFF,
            (n >>> 16) & 0xFF,
            (n >>> 8) & 0xFF,
            n & 0xFF
        ].join('.');
    };
    const ipv4Regex = /^((25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    const hasRange = Boolean(start && end);
    let startL = null;
    let endL = null;
    let networkL = null;
    let broadcastL = null;

    // CIDR validation (if provided)
    if (cidr) {
        const cidrParts = cidr.split('/');
        const cidrIp = cidrParts[0];
        const prefixStr = cidrParts[1];

        const prefix = prefixStr !== undefined ? parseInt(prefixStr, 10) : NaN;
        if (cidrParts.length !== 2 || !ipv4Regex.test(cidrIp) || Number.isNaN(prefix) || prefix < 0 || prefix > 32) {
            if (err) {
                err.innerText = 'Invalid CIDR format. Example: 192.168.1.0/24';
                err.classList.remove('hidden');
            }
            state.infra = null;
            return;
        }

        const cidrIpL = ipToLong(cidrIp);
        const mask = prefix === 0 ? 0 : ((0xFFFFFFFF << (32 - prefix)) >>> 0);
        networkL = (cidrIpL & mask) >>> 0;
        broadcastL = (networkL | ((~mask) >>> 0)) >>> 0;

        const cidrReservedError = getInfraReservedRangeError('Infrastructure Network CIDR', getReservedRangeOverlap(networkL, broadcastL));
        if (cidrReservedError !== null) {
            if (err && cidrReservedError) {
                err.innerText = cidrReservedError;
                err.classList.remove('hidden');
            }
            state.infra = null;
            return;
        }

        // Node IP containment validation
        // Requirement: Infrastructure network must include the node IPs configured in Step 12.
        // Only enforce when node settings are complete/valid to avoid double-reporting errors.
        try {
            ensureNodeSettingsInitialized();
        } catch (e) {
            // ignore
        }
        try {
            const nodeReadiness = (typeof getNodeSettingsReadiness === 'function') ? getNodeSettingsReadiness() : { ready: false };
            if (nodeReadiness && nodeReadiness.ready && Array.isArray(state.nodeSettings) && state.nodeSettings.length > 0) {
                const outside = [];
                for (let i = 0; i < state.nodeSettings.length; i++) {
                    const node = state.nodeSettings[i] || {};
                    const ipCidr = String(node.ipCidr || '').trim();
                    if (!isValidIpv4Cidr(ipCidr)) continue;
                    const nodeIp = extractIpFromCidr(ipCidr);
                    if (!ipv4Regex.test(nodeIp)) continue;
                    const nodeL = ipToLong(nodeIp);
                    const inHostRange = (nodeL > networkL && nodeL < broadcastL);
                    if (!inHostRange) {
                        const nodeLabel = String(node.name || '').trim() || `Node ${i + 1}`;
                        outside.push(`${nodeLabel} (${nodeIp})`);
                    }
                }

                if (outside.length) {
                    if (err) {
                        err.innerText = `Infrastructure network must include the nodes IPs. Outside ${cidr}: ${outside.join('; ')}`;
                        err.classList.remove('hidden');
                    }
                    state.infra = null;
                    return;
                }
            }
        } catch (e) {
            // ignore
        }

        // Auto-suggest Default Gateway as the first usable host IP in the CIDR.
        // - Only when Static IP is selected
        // - Only when user hasn't manually edited the gateway
        // - Prefer a gateway outside the reserved infra IP pool if the pool is already defined
        if (gatewayInput && !gatewayInput.disabled && state.ip === 'static' && !state.infraGatewayManual) {
            const usableCount = broadcastL - networkL - 1;
            if (usableCount >= 1) {
                let candidate = (networkL + 1) >>> 0;

                // If infra pool is already known, avoid placing the gateway inside the reserved pool range.
                // We intentionally scan up from the first usable host address.
                const hasPool = Boolean(start && end && ipv4Regex.test(start) && ipv4Regex.test(end));
                if (hasPool) {
                    const poolStart = ipToLong(start);
                    const poolEnd = ipToLong(end);
                    const firstHost = (networkL + 1) >>> 0;
                    const lastHost = (broadcastL - 1) >>> 0;

                    // If the preferred gateway is inside the pool, move to the first host outside the pool.
                    if (candidate >= poolStart && candidate <= poolEnd) {
                        let found = null;
                        for (let ipL = firstHost; ipL <= lastHost; ipL++) {
                            if (ipL < poolStart || ipL > poolEnd) {
                                found = ipL;
                                break;
                            }
                        }
                        if (found !== null) candidate = found;
                    }
                }

                gatewayInput.value = longToIp(candidate);
            }
        }

        if (hasRange) {
            if (!ipv4Regex.test(start) || !ipv4Regex.test(end)) {
                if (err) {
                    err.innerText = 'Invalid IPv4 address format.';
                    err.classList.remove('hidden');
                }
                state.infra = null;
                return;
            }

            startL = ipToLong(start);
            endL = ipToLong(end);

            if (startL < networkL || endL > broadcastL) {
                if (err) {
                    err.innerText = `Starting/Ending IP must be within Infrastructure Network CIDR ${cidr}.`;
                    err.classList.remove('hidden');
                }
                state.infra = null;
                return;
            }
        }
    }

    // Read gateway after potential auto-fill
    const gateway = (gatewayInput && !gatewayInput.disabled) ? gatewayInput.value.trim() : '';

    if (!hasRange) {
        state.infra = null;
        return;
    }

    if (startL === null || endL === null) {
        if (!ipv4Regex.test(start) || !ipv4Regex.test(end)) {
            if (err) {
                err.innerText = 'Invalid IPv4 address format.';
                err.classList.remove('hidden');
            }
            state.infra = null;
            return;
        }
        startL = ipToLong(start);
        endL = ipToLong(end);
    }

    if (endL < startL) {
        if (err) {
            err.innerText = 'Ending IP must be greater than or equal to Starting IP.';
            err.classList.remove('hidden');
        }
        state.infra = null;
        return;
    }

    // Check minimum pool size
    const count = endL - startL + 1;
    if (count < INFRA_POOL_MIN_IPS) {
        if (err) {
            err.innerText = `Range too small. Minimum ${INFRA_POOL_MIN_IPS} IPs required (Current: ${count}).`;
            err.classList.remove('hidden');
        }
        state.infra = null;
        return;
    }

    // Infrastructure IP Pool must not include any node IPs (Step 12).
    // Only enforce when node settings are complete/valid to avoid noisy double-errors.
    try {
        const nodeReadiness = (typeof getNodeSettingsReadiness === 'function') ? getNodeSettingsReadiness() : { ready: false };
        if (nodeReadiness && nodeReadiness.ready && Array.isArray(state.nodeSettings) && state.nodeSettings.length > 0) {
            const offenders = [];
            for (let i = 0; i < state.nodeSettings.length; i++) {
                const node = state.nodeSettings[i] || {};
                const ipCidr = String(node.ipCidr || '').trim();
                if (!isValidIpv4Cidr(ipCidr)) continue;
                const nodeIp = extractIpFromCidr(ipCidr);
                if (!ipv4Regex.test(nodeIp)) continue;
                const nodeL = ipToLong(nodeIp);
                if (nodeL >= startL && nodeL <= endL) {
                    const nodeLabel = String(node.name || '').trim() || `Node ${i + 1}`;
                    offenders.push(`${nodeLabel} (${nodeIp})`);
                }
            }

            if (offenders.length) {
                if (err) {
                    err.innerText = `Infrastructure IP Pool range (${start} - ${end}) must not include any node IPs. Offenders: ${offenders.join('; ')}`;
                    err.classList.remove('hidden');
                }
                state.infra = null;
                return;
            }
        }
    } catch (e) {
        // ignore
    }

    // Check Overlaps
    const poolReservedOverlap = getReservedRangeOverlap(startL, endL);
    const poolReservedError = getInfraReservedRangeError('Infrastructure IP Pool', poolReservedOverlap);
    if (poolReservedError !== null) {
        if (err && poolReservedError) {
            err.innerText = poolReservedError;
            err.classList.remove('hidden');
        }
        state.infra = null;
        return;
    }

    // Valid
    state.infra = { start, end };
    if (succ) {
        const cidrReservedOverlap = networkL !== null ? getReservedRangeOverlap(networkL, broadcastL) : null;
        const usesAksServiceRange = Boolean(poolReservedOverlap || cidrReservedOverlap);
        succ.innerText = usesAksServiceRange
            ? `✓ Valid Range (${count} IPs) — allowed for new Azure Local 2610+ deployments without AKS`
            : `✓ Valid Range (${count} IPs)`;
        succ.classList.remove('hidden');
    }

    // Default Gateway validation
    // - valid IPv4
    // - within Infra CIDR (requires CIDR)
    // - outside the reserved infra IP pool (start-end)
    if (state.ip === 'static') {
        if (!gateway) {
            state.infraGateway = null;
            if (gwErr) {
                gwErr.innerText = 'Default Gateway is required for Static IP.';
                gwErr.classList.remove('hidden');
            }
        } else if (!ipv4Regex.test(gateway)) {
            state.infraGateway = null;
            if (gwErr) {
                const withoutPrefix = gateway.replace(/\/\d{1,2}$/, '');
                gwErr.innerText = (withoutPrefix !== gateway && ipv4Regex.test(withoutPrefix))
                    ? `Enter the Default Gateway without a prefix length, for example ${withoutPrefix}.`
                    : 'Invalid Default Gateway format. Example: 192.168.1.1';
                gwErr.classList.remove('hidden');
            }
        } else if (!cidr || networkL === null || broadcastL === null) {
            state.infraGateway = null;
            if (gwErr) {
                gwErr.innerText = 'Provide a valid Infrastructure Network (CIDR) to validate Default Gateway.';
                gwErr.classList.remove('hidden');
            }
        } else {
            const gwL = ipToLong(gateway);
            if (gwL < networkL || gwL > broadcastL) {
                state.infraGateway = null;
                if (gwErr) {
                    gwErr.innerText = `Default Gateway must be within Infrastructure Network CIDR ${cidr}.`;
                    gwErr.classList.remove('hidden');
                }
            } else if (gwL === networkL || gwL === broadcastL) {
                state.infraGateway = null;
                if (gwErr) {
                    gwErr.innerText = `Default Gateway cannot be the network or broadcast address for ${cidr} (for example .0 or .255 in a /24).`;
                    gwErr.classList.remove('hidden');
                }
            } else {
                const infraStartL = ipToLong(start);
                const infraEndL = ipToLong(end);
                if (gwL >= infraStartL && gwL <= infraEndL) {
                    state.infraGateway = null;
                    if (gwErr) {
                        gwErr.innerText = `Default Gateway must be outside the Infrastructure IP Pool range (${start} - ${end}).`;
                        gwErr.classList.remove('hidden');
                    }
                } else {
                    // Must not overlap with any node IPs.
                    try {
                        const nodeReadiness = (typeof getNodeSettingsReadiness === 'function') ? getNodeSettingsReadiness() : { ready: false };
                        if (nodeReadiness && nodeReadiness.ready && Array.isArray(state.nodeSettings) && state.nodeSettings.length > 0) {
                            const nodeIps = new Set();
                            for (let i = 0; i < state.nodeSettings.length; i++) {
                                const ipCidr = String((state.nodeSettings[i] || {}).ipCidr || '').trim();
                                if (!isValidIpv4Cidr(ipCidr)) continue;
                                const nodeIp = extractIpFromCidr(ipCidr);
                                if (nodeIp) nodeIps.add(nodeIp);
                            }
                            if (nodeIps.has(gateway)) {
                                state.infraGateway = null;
                                if (gwErr) {
                                    gwErr.innerText = 'Default Gateway must not be one of the node IP addresses.';
                                    gwErr.classList.remove('hidden');
                                }
                                return;
                            }
                        }
                    } catch (e) {
                        // ignore
                    }

                    state.infraGateway = gateway;
                    if (gwSucc) {
                        gwSucc.classList.remove('hidden');
                    }
                }
            }
        }
    } else {
        // DHCP or not selected
        state.infraGateway = null;
    }

}

function clearInfraNetworkInputs() {
    ['infra-cidr', 'infra-ip-start', 'infra-ip-end', 'infra-default-gateway'].forEach(id => {
        const input = document.getElementById(id);
        if (input) {
            input.value = '';
            delete input.dataset.autoMinimumEnd;
        }
    });
    ['infra-ip-error', 'infra-ip-success', 'infra-gateway-error', 'infra-gateway-success'].forEach(id => {
        const message = document.getElementById(id);
        if (message) message.classList.add('hidden');
    });
}

function markInfraCidrManual(value) {
    const v = String(value || '').trim();
    // If cleared, allow auto-fill to resume.
    state.infraCidrAuto = v.length === 0;
}

function markInfraGatewayManual(value) {
    // If the user clears the field, allow auto-fill again.
    const v = (value || '').trim();
    state.infraGatewayManual = v.length > 0;
}

// Track manual edits to the Infrastructure IP Pool start/end fields. Cleared
// only when BOTH inputs are empty so the auto-fill button can re-populate
// when the user explicitly resets the range.
function markInfraPoolManual() {
    const startInput = document.getElementById('infra-ip-start');
    const endInput = document.getElementById('infra-ip-end');
    const sv = startInput ? String(startInput.value || '').trim() : '';
    const ev = endInput ? String(endInput.value || '').trim() : '';
    state.infraPoolManual = (sv.length > 0 || ev.length > 0);
}

// ── Auto-fill: Infrastructure Network from Node IPs (Issue #221) ─────────
// Derives a complete Infrastructure Network configuration from the node IPs
// already entered in Step 12. Returns:
//   { cidr, gateway, poolStart, poolEnd, gatewayShifted, warnings[] }
// or null when the node IPs are missing/invalid/non-contiguous.
//
// Rules (per design discussion on issue #221):
//   - CIDR is derived by reusing deriveInfraCidrFromNodeIps().
//   - Gateway prefers the first usable host (.1). If a node already uses .1,
//     the gateway pivots to broadcast-1 (.254 in a /24).
//   - Pool start = max(lastNodeHost, firstHost + 9) + 1 (≥10 IPs of headroom
//     after the highest node IP, never below firstHost+10).
//   - Pool size = 6 (fixed — Cluster IP + 3 ARB IPs + 2 spare).
//   - Pool must end before broadcast-1 (excluding the gateway slot when the
//     gateway lives at broadcast-1).
function deriveInfraNetworkFromNodeIps() {
    try {
        if (!Array.isArray(state.nodeSettings) || state.nodeSettings.length === 0) return null;

        const cidr = deriveInfraCidrFromNodeIps();
        if (!cidr) return null;

        const cidrParts = String(cidr).split('/');
        const prefix = parseInt(cidrParts[1], 10);
        if (Number.isNaN(prefix) || prefix < 0 || prefix > 30) {
            // /31 and /32 cannot host gateway + pool + nodes.
            return null;
        }

        const ipv4Regex = /^((25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
        const ipToLong = (ip) => ip.split('.').reduce((a, o) => (a << 8) + parseInt(o, 10), 0) >>> 0;
        const longToIp = (n) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff].join('.');

        const networkL = ipToLong(cidrParts[0]);
        const mask = prefix === 0 ? 0 : ((0xFFFFFFFF << (32 - prefix)) >>> 0);
        const broadcastL = (networkL | ((~mask) >>> 0)) >>> 0;
        const firstHost = (networkL + 1) >>> 0;
        const lastHost = (broadcastL - 1) >>> 0;

        // Collect node host longs that fall inside this CIDR.
        const nodeLongs = [];
        for (let i = 0; i < state.nodeSettings.length; i++) {
            const node = state.nodeSettings[i] || {};
            const ipCidr = String(node.ipCidr || '').trim();
            if (!isValidIpv4Cidr(ipCidr)) continue;
            const nodeIp = extractIpFromCidr(ipCidr);
            if (!ipv4Regex.test(nodeIp)) continue;
            const nodeL = ipToLong(nodeIp);
            if (nodeL > networkL && nodeL < broadcastL) nodeLongs.push(nodeL);
        }
        if (!nodeLongs.length) return null;
        nodeLongs.sort((a, b) => a - b);

        const warnings = [];

        // Gateway: prefer .1, pivot to broadcast-1 if a node already uses .1.
        let gatewayL = firstHost;
        let gatewayShifted = false;
        if (nodeLongs.includes(gatewayL)) {
            gatewayL = lastHost;
            gatewayShifted = true;
            if (nodeLongs.includes(gatewayL)) {
                warnings.push('Could not place gateway: both .1 and the broadcast-1 address are in use by nodes.');
                return { cidr, gateway: null, poolStart: null, poolEnd: null, gatewayShifted, warnings };
            }
        }

        // Pool: minimum consecutive IPs starting at max(lastNodeHost, firstHost+9) + 1
        // — guarantees at least 10 IPs of node-growth headroom past the
        // highest currently-used node IP.
        const lastNodeHost = nodeLongs[nodeLongs.length - 1];
        let poolStartL = Math.max(lastNodeHost, firstHost + 9) + 1;
        let poolEndL = poolStartL + INFRA_POOL_MIN_IPS - 1;

        // Reserve the gateway slot — pool must not include it.
        const includesGateway = (gatewayL >= poolStartL && gatewayL <= poolEndL);
        if (includesGateway) {
            poolStartL = gatewayL + 1;
            poolEndL = poolStartL + INFRA_POOL_MIN_IPS - 1;
        }

        // Cap pool to lastHost; exclude broadcast-1 if gateway sits there.
        const poolCap = gatewayShifted ? (lastHost - 1) : lastHost;
        if (poolEndL > poolCap) {
            warnings.push('Subnet ' + cidr + ' is too small to fit ' + INFRA_POOL_MIN_IPS + ' pool IPs after the last node. Pool not auto-filled — please widen the subnet or set the pool manually.');
            return { cidr, gateway: longToIp(gatewayL), poolStart: null, poolEnd: null, gatewayShifted, warnings };
        }

        return {
            cidr: cidr,
            gateway: longToIp(gatewayL),
            poolStart: longToIp(poolStartL),
            poolEnd: longToIp(poolEndL),
            gatewayShifted: gatewayShifted,
            warnings: warnings
        };
    } catch (e) {
        return null;
    }
}

// User-facing entry point bound to the "🪄 Auto-fill from Node IPs" button on
// Step 15. Writes only into fields the user has not already edited; surfaces
// the result (and any skipped fields) via a notification toast.
function autoFillInfraNetworkFromNodes() {
    const result = deriveInfraNetworkFromNodeIps();
    if (!result) {
        if (typeof showNotification === 'function') {
            showNotification('Auto-fill needs a valid Node 1 IP first. Enter your node IPs in Step 12, then try again.', 'warning');
        }
        return;
    }

    const cidrInput = document.getElementById('infra-cidr');
    const startInput = document.getElementById('infra-ip-start');
    const endInput = document.getElementById('infra-ip-end');
    const gwInput = document.getElementById('infra-default-gateway');

    const filled = [];
    const skipped = [];
    let resetGatewayManualAfterValidation = false;

    // CIDR — auto-fill unless the user manually edited it.
    if (cidrInput && state.infraCidrAuto !== false && result.cidr) {
        cidrInput.value = result.cidr;
        state.infraCidr = result.cidr;
        state.infraCidrAuto = true;
        filled.push('CIDR');
    } else if (cidrInput && cidrInput.value && cidrInput.value.trim() !== result.cidr) {
        skipped.push('CIDR (kept your manual value)');
    } else if (cidrInput && result.cidr && !cidrInput.value) {
        cidrInput.value = result.cidr;
        state.infraCidr = result.cidr;
        filled.push('CIDR');
    }

    // Manual gateway/pool values are kept only while they still fit the CIDR in
    // effect after the step above; stale values (e.g. from a template) are replaced.
    const targetSubnet = getIpv4SubnetInfo(cidrInput ? cidrInput.value.trim() : result.cidr);
    const fitsTargetCidr = (ip) => {
        const value = String(ip || '').trim();
        if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) return false;
        const ipL = ipv4ToInt(value);
        return Boolean(targetSubnet && ipL !== null && ipL > targetSubnet.network && ipL < targetSubnet.broadcast);
    };

    // Gateway — auto-fill unless the user manually edited it.
    if (gwInput && !gwInput.disabled && state.ip === 'static' && result.gateway) {
        if (state.infraGatewayManual && fitsTargetCidr(gwInput.value)) {
            skipped.push('gateway (kept your manual value)');
        } else if (fitsTargetCidr(result.gateway)) {
            const replacedManual = state.infraGatewayManual && gwInput.value.trim();
            gwInput.value = result.gateway;
            if (replacedManual) resetGatewayManualAfterValidation = true;
            filled.push(replacedManual
                ? 'gateway (replaced ' + replacedManual + ', which is not a valid address in ' + targetSubnet.cidr + ')'
                : 'gateway' + (result.gatewayShifted ? ' (shifted to broadcast-1 — .1 was in use by a node)' : ''));
        } else {
            skipped.push('gateway (derived gateway is outside your Infrastructure CIDR)');
        }
    }

    // Pool — auto-fill unless the user manually edited either field.
    if (startInput && endInput && result.poolStart && result.poolEnd) {
        if (state.infraPoolManual && fitsTargetCidr(startInput.value) && fitsTargetCidr(endInput.value)) {
            skipped.push('IP Pool (kept your manual values)');
        } else if (fitsTargetCidr(result.poolStart) && fitsTargetCidr(result.poolEnd)) {
            const replacedManual = state.infraPoolManual;
            startInput.value = result.poolStart;
            endInput.value = result.poolEnd;
            endInput.dataset.autoMinimumEnd = 'true';
            state.infraPoolEndAuto = true;
            state.infraPoolManual = false;
            filled.push(replacedManual ? 'IP Pool (replaced values that are not valid in ' + targetSubnet.cidr + ')' : 'IP Pool');
        } else {
            skipped.push('IP Pool (derived pool is outside your Infrastructure CIDR)');
        }
    }

    // Re-run validation to refresh state.infra, gateway state, and the
    // success / error banners.
    updateInfraNetwork();
    if (resetGatewayManualAfterValidation) state.infraGatewayManual = false;

    // Toast the outcome.
    if (typeof showNotification === 'function') {
        const parts = [];
        if (filled.length) parts.push('Filled: ' + filled.join(', '));
        if (skipped.length) parts.push('Skipped: ' + skipped.join(', '));
        if (result.warnings && result.warnings.length) parts.push(result.warnings.join(' '));
        const msg = parts.length ? parts.join(' · ') : 'No fields needed updating.';
        const kind = (result.warnings && result.warnings.length) ? 'warning' : 'success';
        showNotification('Infrastructure auto-fill: ' + msg, kind);
    }
}

// Renders the live "Infrastructure Subnet Utilisation" bar inside Step 15.
// Uses the shared SVG builder in js/subnet-utilization.js so the wizard, the
// configuration report and the PPT export all share the same visualisation.
function renderInfraSubnetBar() {
    const wrap = document.getElementById('infra-subnet-bar-wrap');
    const target = document.getElementById('infra-subnet-bar');
    if (!wrap || !target) return;
    if (!window.OdinSubnetUtil || typeof window.OdinSubnetUtil.buildInfraSubnetBarSvg !== 'function') return;

    const svg = window.OdinSubnetUtil.buildInfraSubnetBarSvg(state, {
        // Slightly shorter than PPT defaults for in-page rendering.
        width: 1600, height: 320
    });
    if (!svg) {
        wrap.classList.add('hidden');
        target.innerHTML = '';
        return;
    }
    wrap.classList.remove('hidden');
    target.innerHTML = svg;
}

function updateInfraVlanId() {
    const input = document.getElementById('infra-vlan-id');
    if (!input) return;

    const raw = input.value.trim();
    if (!raw) {
        state.infraVlanId = null;
        input.setCustomValidity('');
        updateSummary();
        return;
    }

    const value = Number(raw);
    if (!Number.isInteger(value) || value < 1 || value > 4096) {
        state.infraVlanId = null;
        input.setCustomValidity('Enter a VLAN ID between 1 and 4096.');
    } else {
        state.infraVlanId = value;
        input.setCustomValidity('');
    }
    input.reportValidity();
    updateSummary();
}

function applyInfraVlanVisibility() {
    const vlanInfo = document.getElementById('infra-vlan-info');
    const vlanCustom = document.getElementById('infra-vlan-custom');
    const vlanInput = document.getElementById('infra-vlan-id');

    if (!state.ip || !state.infraVlan) {
        if (vlanInfo) {
            vlanInfo.classList.add('hidden');
            vlanInfo.classList.remove('visible');
        }
        if (vlanCustom) {
            vlanCustom.classList.add('hidden');
            vlanCustom.classList.remove('visible');
        }
        if (vlanInput) {
            vlanInput.value = '';
            vlanInput.setCustomValidity('');
        }
        state.infraVlanId = null;
        return;
    }

    if (state.infraVlan === 'custom') {
        if (vlanInfo) {
            vlanInfo.classList.remove('hidden');
            vlanInfo.classList.add('visible');
        }
        if (vlanCustom) {
            vlanCustom.classList.remove('hidden');
            vlanCustom.classList.add('visible');
        }
    } else {
        if (vlanInfo) {
            vlanInfo.classList.add('hidden');
            vlanInfo.classList.remove('visible');
        }
        if (vlanCustom) {
            vlanCustom.classList.add('hidden');
            vlanCustom.classList.remove('visible');
        }
        if (vlanInput) {
            vlanInput.value = '';
            vlanInput.setCustomValidity('');
        }
        state.infraVlanId = null;
    }
}

function resetAll() {
    // Reset every state field to its default in one shot via the factory
    // (single source of truth). Preserves only user-preference fields
    // (theme, fontSize) so a Start Over doesn't flip the user's UI back to
    // dark / medium against their will.
    const preservedTheme = state.theme;
    const preservedFontSize = state.fontSize;
    const fresh = getInitialWizardState();
    // Drop any keys that aren't in the canonical defaults (e.g. legacy keys
    // from older saved state that have since been removed). This prevents
    // "leftover" data from surviving a reset.
    Object.keys(state).forEach(function(k) {
        if (!Object.prototype.hasOwnProperty.call(fresh, k)) delete state[k];
    });
    Object.assign(state, fresh);
    state.theme = preservedTheme;
    state.fontSize = preservedFontSize;
    document.getElementById('sizer-import-banner')?.remove();

    // Clear input fields
    clearInfraNetworkInputs();

    const localDnsZoneInput = document.getElementById('local-dns-zone-input');
    if (localDnsZoneInput) localDnsZoneInput.value = '';

    try {
        const yes = document.querySelector('input[name="dns-service-existing"][value="yes"]');
        const no = document.querySelector('input[name="dns-service-existing"][value="no"]');
        if (yes) yes.checked = true;
        if (no) no.checked = false;
    } catch (e) {
        // ignore
    }

    const adDomainInput = document.getElementById('ad-domain');
    const adOuPathInput = document.getElementById('ad-ou-path');
    const adfsServerInput = document.getElementById('adfs-server-name');
    const adDomainSection = document.getElementById('ad-domain-section');
    if (adDomainInput) adDomainInput.value = '';
    if (adOuPathInput) adOuPathInput.value = '';
    if (adfsServerInput) adfsServerInput.value = '';
    if (adDomainSection) adDomainSection.classList.add('hidden');

    const infraVlanIdInput = document.getElementById('infra-vlan-id');
    if (infraVlanIdInput) infraVlanIdInput.value = '';

    const dnsSection = document.getElementById('dns-config-section');
    if (dnsSection) dnsSection.classList.add('hidden');

    const dnsTitle = document.getElementById('dns-config-title');
    if (dnsTitle) dnsTitle.classList.remove('hidden');

    const sdnSection = document.getElementById('sdn-management-section');
    if (sdnSection) sdnSection.classList.add('hidden');

    const sdnFeaturesSection = document.getElementById('sdn-features-section');
    if (sdnFeaturesSection) sdnFeaturesSection.classList.add('hidden');

    document.querySelectorAll('.sdn-feature-card input[type="checkbox"]').forEach(cb => cb.checked = false);

    // Reset PE checkboxes
    document.querySelectorAll('#pe-options-grid input[type="checkbox"]').forEach(cb => cb.checked = false);

    renderDnsServers();

    const ids = ['infra-ip-error', 'infra-ip-success', 'infra-gateway-error', 'infra-gateway-success', 'china-warning', 'disconnected-region-info', 'disconnected-cloud-context', 'proxy-warning', 'dhcp-warning', 'ip-subnet-warning', 'rackscale-message'];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.classList.add('hidden');
            el.classList.remove('visible');
        }
    });

    // Remove selected state from all option cards
    document.querySelectorAll('.option-card.selected').forEach(card => {
        card.classList.remove('selected');
    });

    // Clear localStorage
    clearSavedState();

    // Start Over must also remove any stale prompt created during page load.
    dismissResumeBanner(true);

    // Update UI to reflect clean state
    updateUI();

    showToast('Started fresh - all previous data cleared', 'info');
}

async function requestDesignerReset() { // eslint-disable-line no-unused-vars
    const confirmed = await window.showConfirmDialog({
        title: 'Start over?',
        message: 'This clears the current Designer configuration and returns every step to its default. Theme and text-size preferences are preserved.',
        confirmLabel: 'Start over',
        cancelLabel: 'Keep configuration',
        danger: true
    });
    if (confirmed) resetAll();
}

// NOTE: DNS management functions moved to js/dns.js
// - addDnsServer, removeDnsServer, updateDnsServer, renderDnsServers
// - updateDnsServiceExistingNote, updateDnsServiceExisting
// - validateAllDnsServers, updateLocalDnsZone

function updateAdDomain() {
    const input = document.getElementById('ad-domain');
    if (!input) return;

    const value = input.value.trim();
    state.adDomain = value || null;

    // Revalidate OU path when domain changes
    const ouPathInput = document.getElementById('ad-ou-path');
    if (ouPathInput && ouPathInput.value.trim() !== '') {
        updateAdOuPath();
    }

    updateSummary();
}

function validateAdOuPath(ouPath, domainName) {
    if (!ouPath || ouPath.trim() === '') {
        return { valid: true, error: '' }; // Empty is valid (optional field)
    }

    const trimmedPath = ouPath.trim();

    // Must start with "OU="
    if (!trimmedPath.toUpperCase().startsWith('OU=')) {
        return {
            valid: false,
            error: 'OU path must start with "OU=" (e.g., OU=Cluster1,OU=AzureLocal,DC=contoso,DC=com)'
        };
    }

    // Basic OU path validation: must contain OU= and DC= components
    const ouPathPattern = /^(OU=[^,]+,)+(CN=[^,]+,)*(OU=[^,]+,)*DC=[^,]+(,DC=[^,]+)*$/i;

    if (!ouPathPattern.test(trimmedPath)) {
        return {
            valid: false,
            error: 'Invalid OU path format. Must follow pattern: OU=...,DC=...,DC=... (e.g., OU=Cluster1,OU=AzureLocal,DC=contoso,DC=com)'
        };
    }

    // Validate that OU path matches the domain name
    if (domainName && domainName.trim() !== '') {
        // Convert domain name to DC components (e.g., "contoso.com" -> "DC=contoso,DC=com")
        const domainParts = domainName.trim().split('.');
        const expectedDcSuffix = domainParts.map(part => `DC=${part}`).join(',');

        // Extract DC components from OU path (everything after the last OU= or CN=)
        const ouPathUpper = ouPath.trim().toUpperCase();
        const dcMatch = ouPathUpper.match(/DC=[^,]+(,DC=[^,]+)*$/i);

        if (dcMatch) {
            const actualDcSuffix = dcMatch[0];
            if (actualDcSuffix.toUpperCase() !== expectedDcSuffix.toUpperCase()) {
                return {
                    valid: false,
                    error: `OU path does not match the domain name. Expected to end with: ${expectedDcSuffix}`
                };
            }
        }
    }

    return { valid: true, error: '' };
}

function updateAdOuPath() {
    const input = document.getElementById('ad-ou-path');
    const errorDiv = document.getElementById('ad-ou-path-error');
    if (!input) return;

    const value = input.value.trim();
    const domainName = state.adDomain || '';
    const validation = validateAdOuPath(value, domainName);

    if (validation.valid) {
        state.adOuPath = value || null;
        if (errorDiv) {
            errorDiv.classList.add('hidden');
            errorDiv.textContent = '';
        }
    } else {
        state.adOuPath = null;
        if (errorDiv) {
            errorDiv.classList.remove('hidden');
            errorDiv.textContent = validation.error;
        }
    }

    updateSummary();
}

function updateAdfsServerName() {
    const input = document.getElementById('adfs-server-name');
    if (!input) return;

    const value = input.value.trim();
    state.adfsServerName = value || null;
    updateSummary();
}

// SAN LUN ID handlers — Step 16 "Storage Pool Configuration" only shows these
// inputs when storagePoolConfiguration === 'InfraOnly' (auto-locked for
// Disaggregated). Both fields are required for ARM generation when the
// architecture is Disaggregated; readiness in getArmReadiness() gates the
// Generate ARM button, and validateSanLunInputs() provides inline visual
// feedback (red border + error message) directly on the Step 16 inputs.
function validateSanLunInputs() {
    // Only apply visual validation when the section is actually active — i.e.
    // Disaggregated architecture on InfraOnly. Outside that path, clear any
    // previous error state so stale red borders don't persist after a reset.
    const isActive = state.architecture === 'disaggregated'
        && state.storagePoolConfiguration === 'InfraOnly';

    const errorBorder = '1px solid var(--danger, #ef4444)';
    const defaultBorder = '1px solid var(--glass-border)';

    // Uniqueness check — the two LUN IDs must point to two different SAN
    // volumes, so matching values are a deployment-breaking misconfiguration.
    // Compare case-insensitively since LUN/NAA identifiers are hex and many
    // SAN vendors accept mixed case.
    const vol = state.infraVolLunId ? String(state.infraVolLunId).trim() : '';
    const perf = state.infraPerfLunId ? String(state.infraPerfLunId).trim() : '';
    const duplicate = isActive && vol && perf && vol.toLowerCase() === perf.toLowerCase();

    const applyState = (inputId, errorId, value, emptyMsg) => {
        const input = document.getElementById(inputId);
        const err = document.getElementById(errorId);
        if (!input || !err) return;
        let errorText = '';
        if (isActive && !value) {
            errorText = emptyMsg;
        } else if (duplicate) {
            errorText = 'Infrastructure_1 and Cluster Performance History must reference different SAN LUNs.';
        }
        if (errorText) {
            input.style.border = errorBorder;
            input.setAttribute('aria-invalid', 'true');
            err.textContent = errorText;
            err.classList.remove('hidden');
        } else {
            input.style.border = defaultBorder;
            input.removeAttribute('aria-invalid');
            err.classList.add('hidden');
        }
    };
    applyState('infra-vol-lun-id', 'infra-vol-lun-id-error',
        state.infraVolLunId, 'Infrastructure_1 Volume SAN LUN ID is required.');
    applyState('infra-perf-lun-id', 'infra-perf-lun-id-error',
        state.infraPerfLunId, 'Cluster Performance History Volume SAN LUN ID is required.');
}

function diskWitnessError() {
    if (state.witnessType !== 'Disk') return '';
    const id = (state.diskWitnessLunId || '').trim().toLowerCase();
    if (!id) return 'Disk witness LUN ID is required (Step 16).';
    if ([state.infraVolLunId, state.infraPerfLunId].some(other => String(other || '').trim().toLowerCase() === id)) {
        return 'Disk witness requires a separate 1 GB LUN (Step 16).';
    }
    return '';
}

function iscsiPlanError() {
    if (!state.daIscsiAuth) return '';
    if (!state.daIscsiNodes.length || state.daIscsiNodes.length !== Number(state.nodes)) return 'iSCSI requires one address pair per machine (DA8).';
    const seen = new Set();
    for (const path of ['A', 'B']) {
        const subnet = getIpv4SubnetInfo(state.disaggSubnets?.['iscsi' + path]);
        if (!subnet) return `iSCSI Path ${path} requires a valid subnet in DA8 overrides.`;
        for (const [i, node] of state.daIscsiNodes.entries()) {
            const ip = node['ip' + path];
            const address = getIpv4SubnetInfo(ip + '/32')?.address;
            if (address == null || address <= subnet.network || address >= subnet.broadcast || seen.has(address)) {
                return `iSCSI machine ${i + 1}, Path ${path}: enter a unique host IPv4 address in ${subnet.cidr} (DA8).`;
            }
            seen.add(address);
        }
    }
    return '';
}

function syncSanPlanUi() {
    const san = state.architecture === 'disaggregated';
    const rackAware = state.daRackAware;
    document.getElementById('da-rack-aware-options').classList.toggle('hidden', !san || state.scenario !== 'connected' || state.disaggStorageType !== 'fc_san');
    document.getElementById('da-rack-aware').checked = rackAware;
    const perRack = Number(state.disaggNodesPerRack);
    document.getElementById('da-zone-plan').textContent = rackAware
        ? `Zone A (rack 1): machines 1-${perRack}. Zone B (rack 2): machines ${perRack + 1}-${2 * perRack}.` : '';
    document.querySelectorAll('#step-da3 .option-card[data-value]').forEach(card => {
        const disabled = rackAware && card.dataset.value !== '2';
        card.classList.toggle('disabled', disabled);
        card.setAttribute('aria-disabled', String(disabled));
    });
    const disk = state.witnessType === 'Disk';
    document.getElementById('disk-witness-plan').classList.toggle('hidden', !disk);
    const lun = document.getElementById('disk-witness-lun-id');
    lun.required = disk;
    if (lun.value.trim() !== (state.diskWitnessLunId || '')) lun.value = state.diskWitnessLunId || '';
    lun.setAttribute('aria-invalid', String(Boolean(diskWitnessError())));
    document.getElementById('disk-witness-error').textContent = diskWitnessError();

    document.getElementById('da-iscsi-plan').classList.toggle('hidden', !san || state.disaggStorageType !== 'iscsi_6nic');
    document.getElementById('da-iscsi-auth').value = state.daIscsiAuth || '';
    const rows = document.getElementById('da-iscsi-nodes');
    if (rows.children.length !== state.daIscsiNodes.length) {
        rows.replaceChildren();
        state.daIscsiNodes.forEach((node, i) => {
            const row = document.createElement('div');
            for (const path of ['A', 'B']) {
                const label = document.createElement('label');
                label.textContent = `Machine ${i + 1} Path ${path} `;
                const input = document.createElement('input');
                input.id = `iscsi-${i}-${path}`;
                input.required = true;
                input.setAttribute('aria-describedby', 'da-iscsi-error');
                input.oninput = () => {
                    state.daIscsiNodes[i]['ip' + path] = input.value.trim();
                    updateUI();
                    saveStateToLocalStorage();
                };
                label.append(input);
                row.append(label);
            }
            rows.append(row);
        });
    }
    state.daIscsiNodes.forEach((node, i) => {
        for (const path of ['A', 'B']) {
            const input = document.getElementById(`iscsi-${i}-${path}`);
            if (input.value.trim() !== node['ip' + path]) input.value = node['ip' + path];
        }
    });
    document.getElementById('da-iscsi-error').textContent = iscsiPlanError();
}

function updateInfraVolLunId() {
    const input = document.getElementById('infra-vol-lun-id');
    if (!input) return;
    const value = input.value.trim();
    state.infraVolLunId = value || null;
    if (state.witnessType === 'Disk') updateUI();
    validateSanLunInputs();
    updateSummary();
    saveStateToLocalStorage();
}

function updateInfraPerfLunId() {
    const input = document.getElementById('infra-perf-lun-id');
    if (!input) return;
    const value = input.value.trim();
    state.infraPerfLunId = value || null;
    if (state.witnessType === 'Disk') updateUI();
    validateSanLunInputs();
    updateSummary();
    saveStateToLocalStorage();
}

function updateSecuritySetting(settingName, value) {
    if (state.securitySettings && settingName in state.securitySettings) {
        state.securitySettings[settingName] = value;
        updateSummary();
        saveStateToLocalStorage();
    }
}

function isUnsupportedDisconnectedDisaggTotal(s = state) {
    return s.scenario === 'disconnected' && s.architecture === 'disaggregated'
        && Number(s.disaggRackCount) * Number(s.disaggNodesPerRack) === 2;
}

function isWitnessTypeLocked(s = state) {
    if (s.scenario === 'disconnected') return false;
    // Rack Aware clusters must use Cloud witness
    if (s.scale === 'rack_aware') {
        return true;
    }

    // Two connected machines cannot select No Witness. SAN also permits Disk.
    if (s.nodes === '2' && (s.scale === 'medium' || s.architecture === 'disaggregated')) {
        return true;
    }

    return false;
}

function getDefaultWitnessType(s = state) {
    if (s.daRackAware) return 'Disk';
    if (isUnsupportedDisconnectedDisaggTotal(s)) return null;
    if (s.architecture === 'disaggregated' && s.witnessType === 'Disk') return 'Disk';
    if (isWitnessTypeLocked(s)) return 'Cloud';
    return s.nodes ? 'NoWitness' : null;
}

function updateWitnessType() {
    state.witnessType = getDefaultWitnessType();

    updateUI();
}

function toggleSdnFeature(feature, checked) {
    if (checked) {
        if (!state.sdnFeatures.includes(feature)) {
            state.sdnFeatures.push(feature);
        }
    } else {
        state.sdnFeatures = state.sdnFeatures.filter(f => f !== feature);
    }

    updateSdnManagementOptions();
    updateSummary();
    updateUI();

    // Auto-save state after any update
    saveStateToLocalStorage();
}

function updateSdnManagementOptions() {
    const managementSection = document.getElementById('sdn-management-section');

    if (!managementSection) return;

    // Show management info and auto-select Arc when any features are selected
    if (state.sdnFeatures.length > 0) {
        managementSection.classList.remove('hidden');
        state.sdnManagement = 'arc_managed';
    } else {
        managementSection.classList.add('hidden');
        state.sdnManagement = null;
    }
}

// ============================================================================
// ENHANCED FEATURES - Export/Import, Validation, Help, etc.
// ============================================================================

// Export configuration as JSON
async function exportConfiguration() {
    try {
        const defaultFilename = `azure-local-config-${new Date().toISOString().split('T')[0]}.json`;

        const filename = await window.showTextInputDialog({
            title: 'Export Designer configuration',
            message: 'Choose a filename for the JSON configuration file.',
            confirmLabel: 'Export JSON',
            cancelLabel: 'Cancel',
            input: {
                label: 'Filename',
                value: defaultFilename,
                maxLength: 120,
                required: true,
                hint: 'The .json extension is added automatically when needed.'
            }
        });

        // User cancelled
        if (filename === null) return;

        // Use default if empty, then sanitize for safe filename
        const rawFilename = filename.trim() || defaultFilename;
        const sanitizedFilename = sanitizeInput(rawFilename, 'filename');
        // Ensure .json extension
        const safeFilename = sanitizedFilename.endsWith('.json') ? sanitizedFilename : sanitizedFilename + '.json';

        // Inform user if filename was changed during sanitization
        const intendedFilename = rawFilename.endsWith('.json') ? rawFilename : rawFilename + '.json';
        if (safeFilename !== intendedFilename) {
            const proceed = await window.showConfirmDialog({
                title: 'Use adjusted filename?',
                message: `Some characters were adjusted for safety. The configuration will be saved as ${safeFilename}.`,
                confirmLabel: 'Use filename',
                cancelLabel: 'Cancel'
            });
            if (!proceed) {
                showToast('Export cancelled', 'info');
                return;
            }
        }

        const config = {
            version: WIZARD_VERSION,
            exportedAt: new Date().toISOString(),
            state: state
        };
        const json = JSON.stringify(config, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = safeFilename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
        showToast('Configuration exported successfully!', 'success');
    } catch (e) {
        showToast('Failed to export configuration', 'error');
        console.error('Export error:', e);
    }
}

// Parse an Azure ARM template and convert it to Odin wizard state
function parseArmTemplateToState(armTemplate) {
    const result = {};

    // Check if this is an ARM template
    const isArmTemplate = armTemplate.$schema &&
        (armTemplate.$schema.includes('deploymentTemplate') || armTemplate.$schema.includes('deploymentParameters'));

    if (!isArmTemplate) {
        return null;
    }

    // Get parameters - could be in 'parameters' directly or in nested structure
    let params = armTemplate.parameters || {};

    // If this is a parameters file, extract values
    const isParametersFile = armTemplate.$schema && armTemplate.$schema.includes('deploymentParameters');
    if (isParametersFile) {
        // Parameters file format: { "paramName": { "value": actualValue } }
        const extractedParams = {};
        Object.keys(params).forEach(key => {
            if (params[key] && params[key].value !== undefined) {
                extractedParams[key] = params[key].value;
            } else if (params[key] && params[key].defaultValue !== undefined) {
                extractedParams[key] = params[key].defaultValue;
            }
        });
        params = extractedParams;
    } else {
        // Template file format: { "paramName": { "defaultValue": actualValue } }
        const extractedParams = {};
        Object.keys(params).forEach(key => {
            if (params[key] && params[key].defaultValue !== undefined) {
                extractedParams[key] = params[key].defaultValue;
            }
        });
        params = extractedParams;
    }

    // Map ARM parameters to Odin state

    // Scenario - detect from template structure
    result.scenario = 'connected'; // Default

    // Node count from arcNodeResourceIds or physicalNodesSettings
    if (params.arcNodeResourceIds && Array.isArray(params.arcNodeResourceIds)) {
        const nodeCount = params.arcNodeResourceIds.length;
        result.nodes = String(nodeCount);
    } else if (params.physicalNodesSettings && Array.isArray(params.physicalNodesSettings)) {
        const nodeCount = params.physicalNodesSettings.length;
        result.nodes = String(nodeCount);
    }

    // Node settings from physicalNodesSettings
    if (params.physicalNodesSettings && Array.isArray(params.physicalNodesSettings)) {
        result.nodeSettings = params.physicalNodesSettings.map(node => ({
            name: node.name || '',
            ipCidr: node.ipv4Address ? `${node.ipv4Address}/24` : ''
        }));
    }

    // Witness type (templates use 'No Witness'; the Designer stores 'NoWitness')
    if (params.witnessType) {
        result.witnessType = params.witnessType === 'No Witness' ? 'NoWitness' : params.witnessType;
    }

    // Domain FQDN
    if (params.domainFqdn) {
        result.adDomain = params.domainFqdn;
        result.activeDirectory = 'azure_ad';
    }

    // DNS servers
    if (params.dnsServers && Array.isArray(params.dnsServers)) {
        result.dnsServers = params.dnsServers.filter(d => d && d.trim());
    }

    // Network settings
    if (params.subnetMask) {
        // Convert subnet mask to CIDR
        const maskToCidr = {
            '255.255.255.0': '/24',
            '255.255.254.0': '/23',
            '255.255.252.0': '/22',
            '255.255.248.0': '/21',
            '255.255.240.0': '/20',
            '255.255.0.0': '/16'
        };
        const cidrSuffix = maskToCidr[params.subnetMask] || '/24';
        if (params.startingIPAddress) {
            const ipParts = params.startingIPAddress.split('.');
            if (ipParts.length === 4) {
                ipParts[3] = '0';
                result.infraCidr = ipParts.join('.') + cidrSuffix;
            }
        }
    }

    // IP pool
    if (params.startingIPAddress && params.endingIPAddress) {
        result.infra = {
            start: params.startingIPAddress,
            end: params.endingIPAddress
        };
    }

    // Default gateway
    if (params.defaultGateway) {
        result.infraGateway = params.defaultGateway;
    }

    // DHCP or static
    if (params.useDhcp !== undefined) {
        result.ip = params.useDhcp ? 'dhcp' : 'static';
    }

    // Storage configuration
    if (params.configurationMode) {
        result.storagePoolConfiguration = params.configurationMode;
    }

    // Networking type - switchless or switched
    if (params.networkingType) {
        if (params.networkingType.toLowerCase().includes('switchless')) {
            result.storage = 'switchless';
        } else {
            result.storage = 'switched';
        }
    }

    if (params.storageConnectivitySwitchless !== undefined) {
        result.storage = params.storageConnectivitySwitchless ? 'switchless' : 'switched';
    }

    // Storage auto IP
    if (params.enableStorageAutoIp !== undefined) {
        result.storageAutoIp = params.enableStorageAutoIp ? 'enabled' : 'disabled';
    }

    // Networking pattern to intent - use as initial hint, then override from actual intentList
    if (params.networkingPattern) {
        const patternToIntent = {
            'hyperConverged': 'all_traffic',
            'convergedManagementCompute': 'mgmt_compute',
            'convergedComputeStorage': 'compute_storage',
            'custom': 'custom'
        };
        result.intent = patternToIntent[params.networkingPattern] || 'compute_storage';
    }

    // Override intent from actual intentList traffic types (more reliable than networkingPattern)
    if (params.intentList && Array.isArray(params.intentList) && params.intentList.length > 0) {
        const trafficSets = params.intentList.map(intent => {
            const types = (intent.trafficType || []).map(t => t.toLowerCase()).sort();
            return types.join('+');
        });
        const allTypes = new Set();
        params.intentList.forEach(intent => {
            (intent.trafficType || []).forEach(t => allTypes.add(t.toLowerCase()));
        });
        const hasManagement = allTypes.has('management');
        const hasCompute = allTypes.has('compute');
        const hasStorage = allTypes.has('storage');

        if (params.intentList.length === 1 && hasManagement && hasCompute && hasStorage) {
            result.intent = 'all_traffic';
        } else if (params.intentList.length === 2) {
            const hasMgmtComputeIntent = trafficSets.some(s => s === 'compute+management');
            const hasStorageOnlyIntent = trafficSets.some(s => s === 'storage');
            const hasComputeStorageIntent = trafficSets.some(s => s === 'compute+storage');
            const hasMgmtOnlyIntent = trafficSets.some(s => s === 'management');

            if (hasMgmtComputeIntent && hasStorageOnlyIntent) {
                result.intent = 'mgmt_compute';
            } else if (hasComputeStorageIntent && hasMgmtOnlyIntent) {
                result.intent = 'compute_storage';
            } else {
                result.intent = 'custom';
            }
        } else if (params.intentList.length >= 3) {
            result.intent = 'custom';
        }
    }

    // Port count and custom adapter names from intentList
    if (params.intentList && Array.isArray(params.intentList)) {
        const nicAdapters = [];  // Non-storage adapters (NIC1, NIC2, or custom names)
        const smbAdapters = [];  // Storage adapters (SMB1, SMB2, or custom names)

        params.intentList.forEach(intent => {
            if (intent.adapter && Array.isArray(intent.adapter)) {
                const isStorageIntent = intent.trafficType &&
                    Array.isArray(intent.trafficType) &&
                    intent.trafficType.length === 1 &&
                    intent.trafficType[0] === 'Storage';

                intent.adapter.forEach(a => {
                    if (isStorageIntent) {
                        // Storage-only intent uses SMB adapters
                        if (!smbAdapters.includes(a)) {
                            smbAdapters.push(a);
                        }
                    } else {
                        // Non-storage intents use NIC adapters
                        if (!nicAdapters.includes(a)) {
                            nicAdapters.push(a);
                        }
                    }
                });
            }
        });

        // Determine port count from NIC adapters (primary port count indicator)
        const portCount = nicAdapters.length || smbAdapters.length;
        result.ports = String(portCount);

        // Build portConfig with adapter names from imported template
        // Always preserve adapter names from the template - they are meaningful identifiers
        if (nicAdapters.length > 0 || smbAdapters.length > 0) {
            result.portConfig = [];

            // Map NIC adapters to ports - always preserve adapter names from template
            nicAdapters.forEach((name, idx) => {
                result.portConfig.push({
                    speed: '25GbE',  // Default speed, will be adjusted by updateUI based on scale
                    rdma: true,      // Default RDMA enabled
                    rdmaMode: 'RoCEv2',
                    rdmaManual: false,
                    customName: name  // Always use the adapter name from the template
                });
            });

            // Add SMB adapter names to storage ports (ports after NIC adapters)
            // For typical config: ports 1-2 are NIC, ports 3+ are SMB
            if (smbAdapters.length > 0 && nicAdapters.length > 0) {
                smbAdapters.forEach((name, idx) => {
                    result.portConfig.push({
                        speed: '25GbE',
                        rdma: true,
                        rdmaMode: 'RoCEv2',
                        rdmaManual: false,
                        customName: name  // Always use the adapter name from the template
                    });
                });
                // Update port count to include storage ports
                result.ports = String(nicAdapters.length + smbAdapters.length);

                // Build adapter mapping from intent list
                // NIC adapters (1-based indices) go to 'mgmt_compute' zone, SMB adapters go to 'storage'
                // Note: zone key must be 'mgmt_compute' (not 'mgmt') to match the intent zones for mgmt_compute intent
                result.adapterMapping = {};
                for (let i = 1; i <= nicAdapters.length; i++) {
                    result.adapterMapping[i] = 'mgmt_compute';
                }
                for (let i = 1; i <= smbAdapters.length; i++) {
                    result.adapterMapping[nicAdapters.length + i] = 'storage';
                }
            }

            // If no NIC adapters but we have SMB adapters, create ports from SMB count
            if (nicAdapters.length === 0 && smbAdapters.length > 0) {
                for (let i = 0; i < smbAdapters.length; i++) {
                    const name = smbAdapters[i];
                    result.portConfig.push({
                        speed: '25GbE',
                        rdma: true,
                        rdmaMode: 'RoCEv2',
                        rdmaManual: false,
                        customName: name  // Always use the adapter name from the template
                    });
                }
            }
        }
    }

    // Import storage VLANs and custom storage subnets from storageNetworkList
    if (params.storageNetworkList && Array.isArray(params.storageNetworkList) && params.storageNetworkList.length > 0) {
        // Determine the override key based on the detected intent
        const vlanOverrideKey = (() => {
            if (result.intent === 'all_traffic') return 'all';
            if (result.intent === 'custom') return 'custom_storage';
            if (result.intent === 'compute_storage') return 'compute_storage';
            return 'storage'; // mgmt_compute default
        })();

        if (!result.intentOverrides) result.intentOverrides = {};
        if (!result.intentOverrides[vlanOverrideKey]) result.intentOverrides[vlanOverrideKey] = {};

        // Import VLANs for all N storage networks
        for (let i = 0; i < params.storageNetworkList.length; i++) {
            const storageNet = params.storageNetworkList[i];
            if (storageNet && storageNet.vlanId) {
                result.intentOverrides[vlanOverrideKey][`storageNetwork${i + 1}VlanId`] = Number(storageNet.vlanId);
            }
        }

        // Import custom storage subnets from storageNetworkList IP/mask info
        if (result.storageAutoIp === 'disabled' || params.enableStorageAutoIp === false) {
            const maskToCidr = new Map(Array.from({ length: 33 }, (_, prefix) =>
                [window.intToIpv4(window.prefixToMask(prefix)), prefix]));
            const uniqueSubnets = new Set();
            const endpointSubnets = new Map();
            params.storageNetworkList.forEach(net => {
                if (!net || !Array.isArray(net.storageAdapterIPInfo)) return;
                net.storageAdapterIPInfo.forEach(endpoint => {
                    if (!endpoint) return;
                    const prefix = maskToCidr.get(endpoint.subnetMask || '255.255.255.0');
                    if (prefix === undefined) return;
                    const subnet = window.getIpv4SubnetInfo((endpoint.ipv4Address || '') + '/' + prefix);
                    if (!subnet) return;
                    uniqueSubnets.add(subnet.cidr);
                    const key = JSON.stringify([
                        String(endpoint.physicalNode || '').trim().toLowerCase(),
                        String(net.networkAdapterName || '').trim().toLowerCase()
                    ]);
                    endpointSubnets.set(key, subnet.cidr);
                });
            });
            if (result.storage === 'switchless' && result.nodes === '3' && result.ports === '4') {
                result.switchlessLinkMode = 'single_link';
            }
            const topology = window.getSwitchlessStorageTopology({ ...result, adapterMappingConfirmed: true });
            if (topology && Array.isArray(result.nodeSettings) && Array.isArray(result.portConfig)) {
                const getEndpointSubnet = endpoint => {
                    const node = result.nodeSettings[endpoint.n];
                    const port = result.portConfig[topology.storagePorts[endpoint.p] - 1];
                    if (!node || !port) return null;
                    return endpointSubnets.get(JSON.stringify([
                        String(node.name || '').trim().toLowerCase(),
                        String(port.customName || '').trim().toLowerCase()
                    ]));
                };
                result.customStorageSubnets = topology.links.map(link => {
                    const firstSubnet = getEndpointSubnet(link.a);
                    const secondSubnet = getEndpointSubnet(link.b);
                    return firstSubnet && firstSubnet === secondSubnet ? firstSubnet : '';
                });
            } else {
                result.customStorageSubnets = Array.from(uniqueSubnets);
            }
            const hostCount = result.storage === 'switchless' ? 2 : Math.max(1, parseInt(result.nodes, 10) || 0);
            result.customStorageSubnetsConfirmed = result.customStorageSubnets.length > 0 &&
                window.getStorageSubnetErrors(result.customStorageSubnets, hostCount).every(error => !error);
        }
    }

    // Import RDMA and adapter property overrides from intentList
    if (params.intentList && Array.isArray(params.intentList)) {
        params.intentList.forEach(intent => {
            if (intent.adapterPropertyOverrides) {
                const props = intent.adapterPropertyOverrides;
                // Detect RDMA mode from storage intent
                const isStorageIntent = intent.trafficType &&
                    Array.isArray(intent.trafficType) &&
                    intent.trafficType.length === 1 &&
                    intent.trafficType[0] === 'Storage';
                if (isStorageIntent || (intent.trafficType && intent.trafficType.includes('Storage'))) {
                    if (props.networkDirect === 'Enabled' && props.networkDirectTechnology) {
                        // Apply RDMA mode to portConfig for storage ports
                        if (result.portConfig) {
                            result.portConfig.forEach(pc => {
                                pc.rdma = true;
                                pc.rdmaMode = props.networkDirectTechnology;
                            });
                        }
                    } else if (props.networkDirect === 'Disabled') {
                        if (result.portConfig) {
                            result.portConfig.forEach(pc => {
                                pc.rdma = false;
                            });
                        }
                    }
                }
            }
        });
    }

    // Security settings
    if (params.securityLevel) {
        result.securityConfiguration = params.securityLevel.toLowerCase() === 'recommended' ? 'recommended' : 'customized';
    }

    result.securitySettings = {
        driftControlEnforced: params.driftControlEnforced !== undefined ? params.driftControlEnforced : true,
        credentialGuardEnforced: params.credentialGuardEnforced !== undefined ? params.credentialGuardEnforced : true,
        smbSigningEnforced: params.smbSigningEnforced !== undefined ? params.smbSigningEnforced : true,
        smbClusterEncryption: params.smbClusterEncryption !== undefined ? params.smbClusterEncryption : true,
        bitlockerBootVolume: params.bitlockerBootVolume !== undefined ? params.bitlockerBootVolume : true,
        bitlockerDataVolumes: params.bitlockerDataVolumes !== undefined ? params.bitlockerDataVolumes : true,
        wdacEnforced: params.wdacEnforced !== undefined ? params.wdacEnforced : true
    };

    // OU Path
    if (params.adouPath) {
        result.adOuPath = params.adouPath;
    }

    // Cluster pattern - Rack Aware and Local Availability Zones
    if (params.clusterPattern && params.clusterPattern === 'RackAware') {
        result.scale = 'rack_aware';

        // Parse localAvailabilityZones into rackAwareZones state
        if (params.localAvailabilityZones && Array.isArray(params.localAvailabilityZones) && params.localAvailabilityZones.length >= 2) {
            const zone1 = params.localAvailabilityZones[0];
            const zone2 = params.localAvailabilityZones[1];
            const assignments = {};

            // Build node name to index mapping from physicalNodesSettings
            const nodeNames = (params.physicalNodesSettings || []).map(n => n.name);

            // Assign nodes to zones based on their index in physicalNodesSettings
            if (zone1.nodes && Array.isArray(zone1.nodes)) {
                zone1.nodes.forEach(nodeName => {
                    const idx = nodeNames.indexOf(nodeName);
                    if (idx >= 0) assignments[idx + 1] = 1; // 1-based index, zone 1
                });
            }
            if (zone2.nodes && Array.isArray(zone2.nodes)) {
                zone2.nodes.forEach(nodeName => {
                    const idx = nodeNames.indexOf(nodeName);
                    if (idx >= 0) assignments[idx + 1] = 2; // 1-based index, zone 2
                });
            }

            result.rackAwareZones = {
                zone1Name: zone1.localAvailabilityZoneName || 'Zone1',
                zone2Name: zone2.localAvailabilityZoneName || 'Zone2',
                assignments: assignments,
                nodeCount: nodeNames.length
            };
            result.rackAwareZonesConfirmed = true;
        }
    }

    // Set defaults for fields not in ARM template
    if (!result.region) result.region = 'azure_commercial';
    if (!result.localInstanceRegion) result.localInstanceRegion = 'east_us';
    if (!result.scale) {
        // Always default to Hyperconverged (medium) (Issue #74)
        result.scale = 'medium';
    }
    if (!result.outbound) result.outbound = 'public';
    if (!result.arc) result.arc = 'yes';
    if (!result.proxy) result.proxy = 'no_proxy';
    if (!result.infraVlan) result.infraVlan = 'default';

    return result;
}

/**
 * Show dialog to ask about settings not present in ARM templates (Issue #90)
 * This includes Arc Gateway, Proxy, SDN, and Private Endpoints settings which are not part of the ARM template schema
 */
function showArmImportOptionsDialog(armState) {
    const overlay = document.createElement('div');
    overlay.id = 'arm-import-options-overlay';
    overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;z-index:10000;padding:20px;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);';

    overlay.innerHTML = `
        <div style="background:var(--card-bg);border:2px solid var(--accent-blue);border-radius:16px;padding:28px;max-width:650px;width:100%;max-height:90vh;overflow-y:auto;box-shadow:0 8px 32px rgba(0,0,0,0.4);">
            <div style="text-align:center;margin-bottom:24px;">
                <div style="font-size:48px;margin-bottom:12px;">📥</div>
                <h2 style="margin:0 0 8px 0;color:var(--accent-blue);font-size:22px;">ARM Template Import Options</h2>
                <p style="color:var(--text-secondary);font-size:14px;margin:0;">
                    The following settings are not included in ARM templates.<br>Please specify them for your imported deployment.
                </p>
            </div>

            <!-- Arc Gateway -->
            <div style="margin-bottom:20px;padding:16px;background:rgba(255,255,255,0.03);border:1px solid var(--glass-border);border-radius:8px;">
                <label style="display:block;margin-bottom:10px;font-weight:600;color:var(--text-primary);">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle;margin-right:6px;">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                        <polyline points="22 4 12 14.01 9 11.01"/>
                    </svg>
                    Is this deployment using Arc Gateway?
                </label>
                <div style="display:flex;gap:12px;">
                    <label style="flex:1;padding:12px;background:rgba(255,255,255,0.02);border:1px solid var(--glass-border);border-radius:6px;cursor:pointer;text-align:center;transition:all 0.2s;">
                        <input type="radio" name="import-arc-gateway" value="yes" style="margin-right:6px;">
                        <span style="color:var(--text-primary);">Yes, Arc Gateway enabled</span>
                    </label>
                    <label style="flex:1;padding:12px;background:rgba(255,255,255,0.02);border:1px solid var(--glass-border);border-radius:6px;cursor:pointer;text-align:center;transition:all 0.2s;">
                        <input type="radio" name="import-arc-gateway" value="no" checked style="margin-right:6px;">
                        <span style="color:var(--text-primary);">No, not using Arc Gateway</span>
                    </label>
                </div>
            </div>

            <!-- Enterprise Proxy -->
            <div style="margin-bottom:20px;padding:16px;background:rgba(255,255,255,0.03);border:1px solid var(--glass-border);border-radius:8px;">
                <label style="display:block;margin-bottom:10px;font-weight:600;color:var(--text-primary);">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle;margin-right:6px;">
                        <rect x="2" y="2" width="20" height="8" rx="2" ry="2"/>
                        <rect x="2" y="14" width="20" height="8" rx="2" ry="2"/>
                        <line x1="6" y1="6" x2="6.01" y2="6"/>
                        <line x1="6" y1="18" x2="6.01" y2="18"/>
                    </svg>
                    Is this deployment using Enterprise Proxy?
                </label>
                <div style="display:flex;gap:12px;">
                    <label style="flex:1;padding:12px;background:rgba(255,255,255,0.02);border:1px solid var(--glass-border);border-radius:6px;cursor:pointer;text-align:center;transition:all 0.2s;">
                        <input type="radio" name="import-proxy" value="yes" style="margin-right:6px;">
                        <span style="color:var(--text-primary);">Yes, Proxy enabled</span>
                    </label>
                    <label style="flex:1;padding:12px;background:rgba(255,255,255,0.02);border:1px solid var(--glass-border);border-radius:6px;cursor:pointer;text-align:center;transition:all 0.2s;">
                        <input type="radio" name="import-proxy" value="no" checked style="margin-right:6px;">
                        <span style="color:var(--text-primary);">No, direct internet</span>
                    </label>
                </div>
            </div>

            <!-- Private Endpoints -->
            <div style="margin-bottom:20px;padding:16px;background:rgba(255,255,255,0.03);border:1px solid var(--glass-border);border-radius:8px;">
                <label style="display:block;margin-bottom:10px;font-weight:600;color:var(--text-primary);">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle;margin-right:6px;">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                    </svg>
                    Is this deployment using Private Endpoints (Private Link)?
                </label>
                <div style="display:flex;gap:12px;margin-bottom:12px;">
                    <label style="flex:1;padding:12px;background:rgba(255,255,255,0.02);border:1px solid var(--glass-border);border-radius:6px;cursor:pointer;text-align:center;transition:all 0.2s;">
                        <input type="radio" name="import-private-endpoints" value="yes" style="margin-right:6px;">
                        <span style="color:var(--text-primary);">Yes, Private Endpoints enabled</span>
                    </label>
                    <label style="flex:1;padding:12px;background:rgba(255,255,255,0.02);border:1px solid var(--glass-border);border-radius:6px;cursor:pointer;text-align:center;transition:all 0.2s;">
                        <input type="radio" name="import-private-endpoints" value="no" checked style="margin-right:6px;">
                        <span style="color:var(--text-primary);">No, public endpoints</span>
                    </label>
                </div>
                <!-- Private Endpoints Services List (hidden by default) -->
                <div id="import-pe-services" style="display:none;margin-top:12px;padding:12px;background:rgba(16,185,129,0.05);border:1px solid rgba(16,185,129,0.2);border-radius:6px;">
                    <p style="color:var(--text-secondary);font-size:13px;margin:0 0 12px 0;">Select the Azure services configured with Private Endpoints:</p>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                        <label style="display:flex;align-items:center;padding:10px;background:rgba(255,255,255,0.02);border:1px solid var(--glass-border);border-radius:6px;cursor:pointer;transition:all 0.2s;">
                            <input type="checkbox" name="import-pe-service" value="keyvault" style="margin-right:10px;">
                            <span style="color:var(--text-primary);font-size:13px;">🔐 Key Vault</span>
                        </label>
                        <label style="display:flex;align-items:center;padding:10px;background:rgba(255,255,255,0.02);border:1px solid var(--glass-border);border-radius:6px;cursor:pointer;transition:all 0.2s;">
                            <input type="checkbox" name="import-pe-service" value="storage" style="margin-right:10px;">
                            <span style="color:var(--text-primary);font-size:13px;">📦 Storage Account</span>
                        </label>
                        <label style="display:flex;align-items:center;padding:10px;background:rgba(255,255,255,0.02);border:1px solid var(--glass-border);border-radius:6px;cursor:pointer;transition:all 0.2s;">
                            <input type="checkbox" name="import-pe-service" value="acr" style="margin-right:10px;">
                            <span style="color:var(--text-primary);font-size:13px;">🐳 Container Registry</span>
                        </label>
                        <label style="display:flex;align-items:center;padding:10px;background:rgba(255,255,255,0.02);border:1px solid var(--glass-border);border-radius:6px;cursor:pointer;transition:all 0.2s;">
                            <input type="checkbox" name="import-pe-service" value="asr" style="margin-right:10px;">
                            <span style="color:var(--text-primary);font-size:13px;">🔄 Site Recovery</span>
                        </label>
                        <label style="display:flex;align-items:center;padding:10px;background:rgba(255,255,255,0.02);border:1px solid var(--glass-border);border-radius:6px;cursor:pointer;transition:all 0.2s;">
                            <input type="checkbox" name="import-pe-service" value="backup" style="margin-right:10px;">
                            <span style="color:var(--text-primary);font-size:13px;">💾 Azure Backup</span>
                        </label>
                        <label style="display:flex;align-items:center;padding:10px;background:rgba(255,255,255,0.02);border:1px solid var(--glass-border);border-radius:6px;cursor:pointer;transition:all 0.2s;">
                            <input type="checkbox" name="import-pe-service" value="sql" style="margin-right:10px;">
                            <span style="color:var(--text-primary);font-size:13px;">🗄️ SQL Managed Instance</span>
                        </label>
                        <label style="display:flex;align-items:center;padding:10px;background:rgba(255,255,255,0.02);border:1px solid var(--glass-border);border-radius:6px;cursor:pointer;transition:all 0.2s;">
                            <input type="checkbox" name="import-pe-service" value="defender" style="margin-right:10px;">
                            <span style="color:var(--text-primary);font-size:13px;">🛡️ Microsoft Defender</span>
                        </label>
                    </div>
                </div>
            </div>

            <!-- SDN -->
            <div style="margin-bottom:24px;padding:16px;background:rgba(255,255,255,0.03);border:1px solid var(--glass-border);border-radius:8px;">
                <label style="display:block;margin-bottom:10px;font-weight:600;color:var(--text-primary);">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle;margin-right:6px;">
                        <polygon points="12 2 2 7 12 12 22 7 12 2"/>
                        <polyline points="2 17 12 22 22 17"/>
                        <polyline points="2 12 12 17 22 12"/>
                    </svg>
                    Is this deployment using SDN (Software Defined Networking)?
                </label>
                <div style="display:flex;flex-direction:column;gap:10px;">
                    <label style="padding:12px;background:rgba(255,255,255,0.02);border:1px solid var(--glass-border);border-radius:6px;cursor:pointer;transition:all 0.2s;">
                        <input type="radio" name="import-sdn" value="none" checked style="margin-right:8px;">
                        <span style="color:var(--text-primary);">No SDN</span>
                    </label>
                    <label style="padding:12px;background:rgba(255,255,255,0.02);border:1px solid var(--glass-border);border-radius:6px;cursor:pointer;transition:all 0.2s;">
                        <input type="radio" name="import-sdn" value="arc_lnet_nsg" style="margin-right:8px;">
                        <span style="color:var(--text-primary);">SDN Managed by Arc - Logical Networks & NSGs</span>
                    </label>
                </div>
            </div>

            <!-- Buttons -->
            <div style="display:flex;gap:12px;">
                <button id="arm-import-cancel-btn" type="button" style="flex:1;padding:14px;background:rgba(255,255,255,0.05);border:1px solid var(--glass-border);color:var(--text-primary);border-radius:8px;cursor:pointer;font-size:15px;font-weight:600;transition:all 0.2s;">
                    Cancel
                </button>
                <button id="arm-import-apply-btn" type="button" style="flex:2;padding:14px;background:linear-gradient(135deg,var(--accent-blue) 0%,var(--accent-purple) 100%);border:none;color:white;border-radius:8px;cursor:pointer;font-size:15px;font-weight:600;transition:all 0.2s;">
                    Import Template
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    // Add event listener for Private Endpoints toggle
    const peRadios = overlay.querySelectorAll('input[name="import-private-endpoints"]');
    const peServicesDiv = document.getElementById('import-pe-services');
    peRadios.forEach(radio => {
        radio.addEventListener('change', () => {
            const isYes = document.querySelector('input[name="import-private-endpoints"]:checked')?.value === 'yes';
            peServicesDiv.style.display = isYes ? 'block' : 'none';
        });
    });

    // Add event listeners
    document.getElementById('arm-import-cancel-btn').addEventListener('click', () => {
        overlay.remove();
        showToast('Import cancelled', 'info');
    });

    document.getElementById('arm-import-apply-btn').addEventListener('click', () => {
        // Get selected values
        const arcGateway = document.querySelector('input[name="import-arc-gateway"]:checked')?.value;
        const proxy = document.querySelector('input[name="import-proxy"]:checked')?.value;
        const privateEndpoints = document.querySelector('input[name="import-private-endpoints"]:checked')?.value;
        const sdn = document.querySelector('input[name="import-sdn"]:checked')?.value;

        // Apply selections to armState using correct state values
        // Arc: 'arc_gateway' or 'no_arc'
        // Proxy: 'proxy' or 'no_proxy'
        armState.arc = arcGateway === 'yes' ? 'arc_gateway' : 'no_arc';
        armState.proxy = proxy === 'yes' ? 'proxy' : 'no_proxy';

        // Private Endpoints: 'pe_enabled' or 'pe_disabled'
        if (privateEndpoints === 'yes') {
            armState.privateEndpoints = 'pe_enabled';
            // Get selected services
            const selectedServices = [];
            document.querySelectorAll('input[name="import-pe-service"]:checked').forEach(cb => {
                selectedServices.push(cb.value);
            });
            armState.privateEndpointsList = selectedServices;
        } else {
            armState.privateEndpoints = 'pe_disabled';
            armState.privateEndpointsList = [];
        }

        // Map SDN selection to state properties
        if (sdn === 'none') {
            armState.sdnEnabled = 'no';
            armState.sdnFeatures = [];
            armState.sdnManagement = null;
        } else if (sdn === 'arc_lnet_nsg') {
            armState.sdnEnabled = 'yes';
            armState.sdnFeatures = ['lnet', 'nsg'];
            armState.sdnManagement = 'arc_managed';
        }

        overlay.remove();

        // Now apply the ARM state with user selections
        applyArmImportState(armState);
    });

    // Close on overlay click
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
            overlay.remove();
            showToast('Import cancelled', 'info');
        }
    });
}

/**
 * Apply ARM import state to the wizard (extracted from original inline code)
 */
function applyArmImportState(armState) {
    showToast('Importing ARM template...', 'info', 2000);

    setTimeout(() => {
        try {
            // Apply ARM state
            Object.keys(armState).forEach(key => {
                if (Object.prototype.hasOwnProperty.call(state, key) || key === 'nodeSettings' || key === 'infra') {
                    state[key] = armState[key];
                }
            });

            // Auto-confirm port configuration since this is from an existing deployment
            // The ARM template has complete port/adapter information
            if (state.ports && parseInt(state.ports, 10) > 0) {
                state.portConfigConfirmed = true;
            }

            // Auto-confirm adapter mapping for mgmt_compute intent
            // Build adapter mapping from intent list if not already present
            if (state.intent === 'mgmt_compute' && state.ports) {
                const portCount = parseInt(state.ports, 10) || 0;
                if (portCount >= 2) {
                    // Default mapping: first 2 ports for mgmt_compute zone, remaining for storage zone
                    // Note: zone key must be 'mgmt_compute' (not 'mgmt') to match intent zones
                    if (!state.adapterMapping || Object.keys(state.adapterMapping).length === 0) {
                        state.adapterMapping = {};
                        for (let i = 1; i <= portCount; i++) {
                            state.adapterMapping[i] = (i <= 2) ? 'mgmt_compute' : 'storage';
                        }
                    }
                    state.adapterMappingConfirmed = true;
                }
            }

            // Auto-confirm overrides since ARM template has complete configuration
            state.overridesConfirmed = true;

            // Auto-confirm custom storage subnets if present
            if (state.customStorageSubnets && state.customStorageSubnets.length > 0) {
                state.customStorageSubnetsConfirmed = true;
            }

            // Restore SDN UI elements based on imported state
            const sdnFeaturesSection = document.getElementById('sdn-features-section');
            if (sdnFeaturesSection) {
                if (state.sdnEnabled === 'yes') {
                    sdnFeaturesSection.classList.remove('hidden');
                } else {
                    sdnFeaturesSection.classList.add('hidden');
                }
            }

            // Restore SDN feature checkboxes
            if (state.sdnFeatures && state.sdnFeatures.length > 0) {
                state.sdnFeatures.forEach(feature => {
                    const checkbox = document.querySelector(`.sdn-feature-card[data-feature="${feature}"] input[type="checkbox"]`);
                    if (checkbox) checkbox.checked = true;
                });
            }

            // Update SDN management options
            updateSdnManagementOptions();

            // Update UI
            try {
                updateUI();
                // Render DNS servers if imported (fixes Issue #64)
                if (state.dnsServers && state.dnsServers.length > 0) {
                    renderDnsServers();
                }
            } catch (uiErr) {
                console.error('UI update error during ARM import:', uiErr);
            }

            saveStateToLocalStorage();
            showToast('ARM template imported! Review and complete any missing fields.', 'success', 5000);
        } catch (applyErr) {
            showToast('Error applying ARM template', 'error');
            console.error('ARM import error:', applyErr);
        }
    }, 100);
}

// Import configuration from JSON
function showDesignerImportModal() { // eslint-disable-line no-unused-vars
    const modal = document.getElementById('designer-import-modal');
    if (modal) modal.style.display = 'flex';
}

function closeDesignerImportModal() { // eslint-disable-line no-unused-vars
    const modal = document.getElementById('designer-import-modal');
    if (modal) modal.style.display = 'none';
}

function applyKnownDesignerState(importedState) {
    const safeKeys = new Set(Object.keys(getInitialWizardState()));
    const skippedKeys = [];
    Object.keys(importedState).forEach(key => {
        if (safeKeys.has(key)) {
            state[key] = importedState[key];
        } else {
            skippedKeys.push(key);
        }
    });
    return skippedKeys;
}

function isSizerExportPayload(imported) {
    if (!imported || typeof imported !== 'object' || Array.isArray(imported)) return false;
    const data = imported.data && typeof imported.data === 'object' && !Array.isArray(imported.data)
        ? imported.data
        : imported;
    const tool = imported._meta && typeof imported._meta.tool === 'string' ? imported._meta.tool : '';
    return /ODIN Sizer/i.test(tool) || Array.isArray(data.workloads) || typeof data.clusterType === 'string';
}

function migrateDesignerState(candidate) {
    const migrations = [];
    if (candidate.scenario === 'hyperconverged') {
        candidate.scenario = 'connected';
        candidate.architecture = candidate.architecture || 'hyperconverged';
        migrations.push('legacy Hyperconverged deployment type');
    } else if (candidate.scenario === 'multirack') {
        candidate.scenario = 'rackscale';
        migrations.push('legacy Multi-Rack deployment type');
    }
    if ((candidate.scenario === 'connected' || candidate.scenario === 'disconnected') && !candidate.architecture) {
        candidate.architecture = 'hyperconverged';
        migrations.push('default Hyperconverged architecture');
    }
    if (candidate.disaggStorageType === 'iscsi_4nic') {
        candidate.disaggStorageType = 'iscsi_6nic';
        migrations.push('retired 4-NIC iSCSI layout');
    }
    if (candidate.witnessType === 'No Witness') {
        candidate.witnessType = 'NoWitness';
        migrations.push('ARM-format witness type');
    }
    const san = candidate.architecture === 'disaggregated';
    candidate.daRackAware = candidate.daRackAware === true && san && candidate.scenario === 'connected' && candidate.disaggStorageType === 'fc_san';
    if (candidate.daRackAware) {
        candidate.disaggRackCount = 2;
        candidate.disaggNodesPerRack = Math.max(1, Math.min(8, parseInt(candidate.disaggNodesPerRack, 10) || 1));
        candidate.witnessType = 'Disk';
    }
    if (!san && candidate.witnessType === 'Disk') candidate.witnessType = getDefaultWitnessType(candidate);
    if (candidate.witnessType !== 'Disk' || typeof candidate.diskWitnessLunId !== 'string') candidate.diskWitnessLunId = null;
    if (!san || candidate.disaggStorageType !== 'iscsi_6nic' || !['None', 'CHAP'].includes(candidate.daIscsiAuth)) candidate.daIscsiAuth = null;
    const count = candidate.daIscsiAuth ? Math.min(64, candidate.disaggRackCount * candidate.disaggNodesPerRack) : 0;
    candidate.daIscsiNodes = Array.from({ length: count }, (_, i) => {
        const node = candidate.daIscsiNodes?.[i];
        return { ipA: typeof node?.ipA === 'string' ? node.ipA.trim() : '', ipB: typeof node?.ipB === 'string' ? node.ipB.trim() : '' };
    });
    if (san) {
        const total = (candidate.disaggRackCount || 0) * (candidate.disaggNodesPerRack || 0);
        if (total > 0) candidate.nodes = String(total);
        const topology = Object.assign({}, candidate, { nodes: String(total) });
        if (total > 0 && !isUnsupportedDisconnectedDisaggTotal(topology) && candidate.witnessType !== 'Disk' && (!candidate.witnessType || (isWitnessTypeLocked(topology) && candidate.witnessType !== 'Cloud'))) {
            candidate.witnessType = getDefaultWitnessType(topology);
            migrations.push('default witness type for disaggregated design');
        }
    }
    if (candidate.scenario === 'disconnected' && candidate.witnessType === 'Cloud') {
        candidate.witnessType = null;
        migrations.push('unsupported Cloud witness for disconnected operations');
    }
    if (candidate.arbReservedRangeMode !== null
        && candidate.arbReservedRangeMode !== 'new_2610_no_aks'
        && candidate.arbReservedRangeMode !== 'pre_2610_or_aks') {
        candidate.arbReservedRangeMode = null;
        migrations.push('unrecognised Step 15 deployment selection');
    }
    if (Array.isArray(candidate.sdnFeatures)) {
        const supportedSdnFeatures = candidate.sdnFeatures.filter(feature => feature === 'lnet' || feature === 'nsg');
        if (supportedSdnFeatures.length !== candidate.sdnFeatures.length) {
            candidate.sdnFeatures = supportedSdnFeatures;
            candidate.sdnEnabled = supportedSdnFeatures.length > 0 ? candidate.sdnEnabled : 'no';
            candidate.sdnManagement = supportedSdnFeatures.length > 0 ? 'arc_managed' : null;
            migrations.push('retired SDN features');
        }
    }
    if (candidate.sdnManagement && candidate.sdnManagement !== 'arc_managed') {
        candidate.sdnManagement = Array.isArray(candidate.sdnFeatures) && candidate.sdnFeatures.length > 0
            ? 'arc_managed'
            : null;
        migrations.push('legacy SDN management mode');
    }
    return migrations;
}

function prepareDesignerImport(imported) {
    if (isSizerExportPayload(imported)) {
        return {
            ok: false,
            message: 'This is an ODIN Sizer configuration. Import it from the Sizer using Import JSON.'
        };
    }
    if (!imported || typeof imported !== 'object' || Array.isArray(imported) ||
        !imported.state || typeof imported.state !== 'object' || Array.isArray(imported.state)) {
        return { ok: false, message: 'Invalid configuration file. Expected Odin export or Azure ARM template.' };
    }

    const candidate = getInitialWizardState();
    const safeKeys = new Set(Object.keys(candidate));
    const skippedKeys = [];
    Object.keys(imported.state).forEach(key => {
        if (safeKeys.has(key)) candidate[key] = imported.state[key];
        else skippedKeys.push(key);
    });
    if (candidate.daRackAware && (candidate.daRackAware !== true || candidate.scenario !== 'connected'
        || candidate.architecture !== 'disaggregated' || candidate.disaggStorageType !== 'fc_san'
        || Number(candidate.disaggRackCount) !== 2 || !Number.isInteger(Number(candidate.disaggNodesPerRack))
        || candidate.disaggNodesPerRack < 1 || candidate.disaggNodesPerRack > 8)) {
        return { ok: false, message: 'Rack-aware SAN requires a connected Fibre Channel design with two racks and 1-8 machines per rack.' };
    }
    if (candidate.daIscsiAuth != null && !['None', 'CHAP'].includes(candidate.daIscsiAuth)) {
        return { ok: false, message: 'Unsupported iSCSI authentication type. Choose None or CHAP.' };
    }
    const migrations = migrateDesignerState(candidate);

    const supportedScenarios = new Set(['connected', 'disconnected', 'rackscale', 'm365local']);
    const supportedArchitectures = new Set(['hyperconverged', 'disaggregated']);
    if (candidate.scenario !== null && !supportedScenarios.has(candidate.scenario)) {
        return {
            ok: false,
            message: 'This Designer configuration uses an unsupported deployment type and was not imported.'
        };
    }
    if (candidate.architecture !== null && !supportedArchitectures.has(candidate.architecture)) {
        return {
            ok: false,
            message: 'This Designer configuration uses an unsupported architecture and was not imported.'
        };
    }
    if (candidate.outbound === 'private' && !isPrivatePathAvailableForRegion(candidate.region)) {
        return {
            ok: false,
            message: 'This Designer configuration uses Private Path in an Azure cloud where Arc Gateway is unavailable.'
        };
    }
    if (!Array.isArray(candidate.sdnFeatures) || !Array.isArray(candidate.dnsServers) ||
        !Array.isArray(candidate.nodeSettings) || !Array.isArray(candidate.privateEndpointsList)) {
        return { ok: false, message: 'This Designer configuration has an incompatible data structure and was not imported.' };
    }

    return { ok: true, state: candidate, skippedKeys: skippedKeys, migrations: migrations };
}

function importConfiguration() {
    try {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'application/json,.json';
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;
            if (file.size > MAX_DESIGNER_IMPORT_FILE_BYTES) {
                showToast('The selected JSON file is too large. The maximum supported size is 5 MB.', 'error');
                return;
            }

            const reader = new FileReader();
            reader.onload = async (event) => {
                try {
                    const imported = JSON.parse(event.target.result);

                    // Check if this is an Azure ARM template
                    const armState = parseArmTemplateToState(imported);
                    if (armState) {
                        // This is an ARM template - show dialog to ask about settings not in ARM templates (Issue #90)
                        showArmImportOptionsDialog(armState);
                        return;
                    }

                    const prepared = prepareDesignerImport(imported);
                    if (!prepared.ok) {
                        if (isSizerExportPayload(imported)) {
                            const openSizer = await window.showConfirmDialog({
                                title: 'Sizer configuration detected',
                                message: 'This file was exported from ODIN Sizer and cannot be imported into Designer. Open Sizer, then use its Import button to load this file.',
                                confirmLabel: 'Open Sizer',
                                cancelLabel: 'Stay in Designer'
                            });
                            if (openSizer) window.location.href = 'sizer/index.html';
                        } else {
                            showToast(prepared.message, 'error', 7000);
                        }
                        return;
                    }

                    // Show loading indicator
                    showToast('Importing configuration...', 'info', 2000);

                    // Track changes if there was previous state
                    const hadPreviousState = Object.keys(state).some(k => state[k] != null);
                    const changes = [];
                    const safeKeys = Object.keys(prepared.state);

                    if (hadPreviousState) {
                        safeKeys.forEach(key => {
                            if (JSON.stringify(state[key]) !== JSON.stringify(prepared.state[key])) {
                                changes.push(key);
                            }
                        });
                    }

                    // Use setTimeout to prevent blocking and allow UI to update
                    setTimeout(() => {
                        try {
                            Object.keys(state).forEach(key => { delete state[key]; });
                            Object.assign(state, prepared.state);

                            if (prepared.skippedKeys.length > 0) {
                                console.warn('Import: skipped unknown or unsafe key(s):', prepared.skippedKeys.join(', '));
                            }

                            // Update UI with error handling
                            try {
                                if (typeof restoreDisaggregatedUI === 'function') restoreDisaggregatedUI();
                                updateUI();
                                // Render DNS servers if imported (fixes Issue #64)
                                if (state.dnsServers && state.dnsServers.length > 0) {
                                    renderDnsServers();
                                }
                            } catch (uiErr) {
                                console.error('UI update error during import:', uiErr);
                            }

                            saveStateToLocalStorage();

                            if (prepared.migrations.length > 0) {
                                showToast(`Configuration imported and updated for this version (${prepared.migrations.length} migration${prepared.migrations.length === 1 ? '' : 's'}).`, 'success', 6000);
                            } else if (changes.length > 0) {
                                showToast(`Configuration imported! Changed: ${changes.length} fields`, 'success', 5000);
                            } else {
                                showToast('Configuration imported successfully!', 'success');
                            }
                        } catch (applyErr) {
                            showToast('Error applying imported configuration', 'error');
                            console.error('Apply import error:', applyErr);
                        }
                    }, 100);

                } catch (err) {
                    showToast('Failed to parse configuration file', 'error');
                    console.error('Import error:', err);
                }
            };
            reader.onerror = () => {
                showToast('Failed to read configuration file', 'error');
            };
            reader.readAsText(file);
        };
        input.click();
    } catch (e) {
        showToast('Failed to import configuration', 'error');
        console.error('Import error:', e);
    }
}

function normalizeSizerSizingNotes(notes) {
    if (!Array.isArray(notes)) return [];
    return notes
        .filter(note => typeof note === 'string')
        .map(note => note.trim().slice(0, 2000))
        .filter(Boolean)
        .slice(0, 50);
}

// Check for and apply Sizer-to-Designer payload
function checkForSizerImport() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('from') !== 'sizer') return false;

    try {
        const raw = localStorage.getItem('odinSizerToDesigner');
        if (!raw) return false;

        const payload = JSON.parse(raw);
        if (!payload || payload.source !== 'sizer') return false;

        // Store hardware details as hidden state property
        if (payload.sizerHardware) {
            state.sizerHardware = Object.assign({}, payload.sizerHardware);
            if (Object.prototype.hasOwnProperty.call(payload.sizerHardware, 'sizingNotes')) {
                state.sizerHardware.sizingNotes = normalizeSizerSizingNotes(payload.sizerHardware.sizingNotes);
            }
        }

        // Store individual workload details (transparent pass-through to Report)
        if (payload.sizerWorkloads) {
            state.sizerWorkloads = payload.sizerWorkloads;
        }

        // Cluster name (pass-through Sizer → Designer → ARM). Optional.
        if (typeof payload.clusterName === 'string' && payload.clusterName) {
            state.clusterName = payload.clusterName;
        }

        // Step 01: Scenario (Disconnected for ALDO, Connected for others)
        const scenario = payload.scenario === 'disconnected' ? 'disconnected' : 'connected';
        selectOption('scenario', scenario);

        // Set architecture (default to hyperconverged for imported configs)
        const architecture = payload.architecture || 'hyperconverged';
        selectOption('architecture', architecture);

        // Disconnected operations: set cluster role and FQDN
        if (scenario === 'disconnected' && payload.clusterRole) {
            // Set loading flag to prevent auto-scroll during import
            window.__loadingTemplate = true;

            if (typeof selectDisconnectedOption === 'function') {
                selectDisconnectedOption('clusterRole', payload.clusterRole);
            } else {
                state.clusterRole = payload.clusterRole;
            }

            // Restore FQDN + confirmed state AFTER selectDisconnectedOption (which resets them)
            if (payload.autonomousCloudFqdn) {
                state.autonomousCloudFqdn = payload.autonomousCloudFqdn;
                const fqdnInput = document.getElementById('autonomous-cloud-fqdn');
                if (fqdnInput) fqdnInput.value = payload.autonomousCloudFqdn;
            }
            if (payload.fqdnConfirmed) {
                state.fqdnConfirmed = true;
            }

            window.__loadingTemplate = false;
        }

        // Step 02: Cloud type from sizer (default: Azure Commercial)
        const cloud = payload.cloud || 'azure_commercial';
        selectOption('region', cloud);

        // Step 03: Region from sizer (user selected before navigating)
        const selectedRegion = payload.region || 'east_us';
        selectOption('localInstanceRegion', selectedRegion);

        // Step 04: Cluster Configuration based on sizer input
        if (payload.scale) {
            selectOption('scale', payload.scale);
        } else {
            selectOption('scale', 'medium');
        }

        // Step 05: Cluster Size from sizer
        if (payload.nodes) selectOption('nodes', String(payload.nodes));

        // Disaggregated-specific fields from Sizer
        if (payload.architecture === 'disaggregated') {
            if (payload.disaggStorageType) {
                // iSCSI 4-NIC retired in v0.22.70 — remap legacy Sizer payloads to 6-NIC.
                state.disaggStorageType = payload.disaggStorageType === 'iscsi_4nic' ? 'iscsi_6nic' : payload.disaggStorageType;
            }
            if (payload.disaggRackCount) state.disaggRackCount = payload.disaggRackCount;
            if (payload.disaggNodesPerRack) state.disaggNodesPerRack = payload.disaggNodesPerRack;
            if (payload.disaggSpineCount) state.disaggSpineCount = payload.disaggSpineCount;
            state.daRackAware = payload.daRackAware === true;
            migrateDesignerState(state);
        }

        // Update UI to reflect imported values
        updateUI();

        // Disaggregated: re-select DA1/DA2/DA3 option-cards + explanations + slider.
        // updateUI() alone doesn't repaint the disaggregated wizard cards — only
        // restoreDisaggregatedUI() does. Without this, state.disaggStorageType
        // (and rack/node counts) is set in state but DA1 "Storage Type" and the
        // downstream DA2/DA3 cards visually appear unselected.
        if (payload.architecture === 'disaggregated' && typeof restoreDisaggregatedUI === 'function') {
            restoreDisaggregatedUI();
            if (state.disaggRackCount && state.disaggNodesPerRack) updateWitnessType();
        }

        saveStateToLocalStorage();

        // Clean up: remove the payload so it doesn't re-apply on next load
        localStorage.removeItem('odinSizerToDesigner');

        // Clean URL
        window.history.replaceState({}, document.title, window.location.pathname);

        // Show confirmation banner
        const banner = document.createElement('div');
        banner.id = 'sizer-import-banner';
        banner.style.cssText = `
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            z-index: 10000;
            padding: 16px 24px;
            background: linear-gradient(135deg, rgba(139, 92, 246, 0.95), rgba(59, 130, 246, 0.95));
            color: white;
            border-radius: 12px;
            box-shadow: 0 8px 24px rgba(0,0,0,0.3);
            font-size: 14px;
            font-weight: 500;
            display: flex;
            align-items: center;
            gap: 16px;
            animation: slideDown 0.3s ease;
            max-width: 600px;
        `;

        const hw = payload.sizerHardware || {};
        const details = `${hw.nodeCount || '?'} node(s) • ${hw.cpu ? hw.cpu.totalCores + ' cores' : ''} • ${hw.memory ? hw.memory.perNodeGB + ' GB memory' : ''} per node`;

        const regionLabels = {
            'east_us': 'East US', 'west_europe': 'West Europe', 'australia_east': 'Australia East',
            'canada_central': 'Canada Central', 'india_central': 'India Central', 'japan_east': 'Japan East',
            'south_central_us': 'South Central US', 'southeast_asia': 'Southeast Asia',
            'us_gov_arizona': 'US Gov Arizona (Preview)', 'us_gov_virginia': 'US Gov Virginia'
        };
        const regionLabel = regionLabels[selectedRegion] || selectedRegion;

        banner.innerHTML = `
            <div style="flex: 1;">
                <div style="font-weight: 700; margin-bottom: 4px;">Sizer Configuration Imported</div>
                <div style="font-size: 12px; opacity: 0.9;">${escapeHtml(details)}</div>
                <div style="font-size: 11px; opacity: 0.8; margin-top: 4px;">📍 Azure region: ${escapeHtml(regionLabel)}</div>
            </div>
            <button onclick="this.parentElement.remove()" style="padding: 8px 16px; background: rgba(255,255,255,0.2); color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600;">Dismiss</button>
        `;

        document.body.appendChild(banner);

        // Scroll to Step 05 (Cluster Size)
        setTimeout(() => {
            navigateToStep('step-3');
        }, 500);

        return true;
    } catch (e) {
        console.warn('Failed to import sizer configuration:', e);
        return false;
    }
}

// ============================================================================
// DESIGNER-TO-SIZER TRANSFER
// ============================================================================
// Transfers deployment type and node count from the Designer to the Sizer,
// allowing users to add workloads to the cluster they have designed.
// ============================================================================

/**
 * Map Designer state (scenario + scale) to Sizer cluster-type dropdown value.
 * This is the reverse of mapSizerToDesignerScale() in sizer.js.
 */
function mapDesignerToSizerClusterType() {
    // Disconnected scenarios: ALDO management cluster
    if (state.scenario === 'disconnected') {
        if (state.clusterRole === 'management') return 'aldo-mgmt';
        return 'standard';
    }
    // Disaggregated architecture
    if (state.architecture === 'disaggregated') return state.daRackAware ? 'rack-aware-san' : 'disaggregated';
    // Rack-aware scale
    if (state.scale === 'rack_aware') return 'rack-aware';
    // Single node
    if (state.nodes === '1') return 'single';
    // Default: standard cluster
    return 'standard';
}

/**
 * Transfer deployment type and cluster size from the Designer to the Sizer.
 * Stores the payload in localStorage and navigates to the Sizer page.
 */
function transferToSizer() {
    if (!state.scenario || !state.nodes) {
        alert('Please select a Deployment Type and Node count before transferring to the Sizer.');
        return;
    }

    const payload = {
        source: 'designer',
        timestamp: new Date().toISOString(),
        clusterType: mapDesignerToSizerClusterType(),
        nodeCount: String(state.nodes),
        // Disaggregated rack and spine count
        disaggRackCount: state.disaggRackCount || null,
        spineCount: state.disaggSpineCount || null,
        disaggStorageType: state.disaggStorageType || null,
        // Pass through scenario details for context
        scenario: state.scenario,
        scale: state.scale,
        clusterRole: state.clusterRole || null,
        // Pass physical port count for 3D rack visualization
        ports: state.ports ? parseInt(state.ports, 10) : 4
    };

    try {
        localStorage.setItem('odinDesignerToSizer', JSON.stringify(payload));
    } catch (e) {
        console.warn('Failed to store designer-to-sizer payload:', e);
    }

    // Navigate to Sizer page in a new tab
    window.open('sizer/index.html?from=designer', '_blank');
}

/**
 * Open the ToR Switch Config page directly from the summary panel.
 * Transfers whatever Designer state is available (partial or complete).
 * Can be used before the Designer is fully completed — the switch config page
 * will work with whatever data is provided, and the QoS validator is always available.
 */
function openSwitchConfigDirect() { // eslint-disable-line no-unused-vars
    const payload = {
        source: 'designer',
        timestamp: new Date().toISOString(),
        scenario: state.scenario || null,
        architecture: state.architecture || null,
        nodes: state.nodes || null,
        ports: state.ports ? parseInt(state.ports, 10) : null,
        storage: state.storage || null,
        intent: state.intent || null,
        scale: state.scale || null,
        clusterRole: state.clusterRole || null,
        infraVlanId: state.infraVlanId || null,
        infraVlan: state.infraVlan || null,
        infraCidr: state.infraCidr || null,
        infraGateway: state.infraGateway || null,
        intentOverrides: state.intentOverrides || null,
        disaggVlans: state.disaggVlans || null,
        disaggTenantNetworks: state.disaggTenantNetworks || null,
        disaggStorageType: state.disaggStorageType || null,
        disaggClusterNetworkNames: state.disaggClusterNetworkNames || null,
        disaggRackCount: state.disaggRackCount || null,
        disaggNodesPerRack: state.disaggNodesPerRack || null,
        disaggSpineCount: state.disaggSpineCount || null
    };

    try {
        localStorage.setItem('odinDesignerToSwitchConfig', JSON.stringify(payload));
    } catch (e) {
        console.warn('Failed to store designer-to-switch-config payload:', e);
    }

    window.open('switch-config/?from=designer', '_blank');
}

/**
 * Transfer deployment state from the Designer to the TOR Switch Config page.
 * Stores the full state in localStorage and navigates to the switch-config page.
 */
function transferToSwitchConfig() {
    if (!state.scenario || !state.nodes) {
        alert('Please complete the Designer wizard before generating switch configs.');
        return;
    }

    const payload = {
        source: 'designer',
        timestamp: new Date().toISOString(),
        scenario: state.scenario,
        architecture: state.architecture || null,
        nodes: state.nodes,
        ports: state.ports ? parseInt(state.ports, 10) : 4,
        storage: state.storage,
        intent: state.intent,
        scale: state.scale,
        clusterRole: state.clusterRole || null,
        infraVlanId: state.infraVlanId || null,
        infraVlan: state.infraVlan || null,
        infraCidr: state.infraCidr || null,
        infraGateway: state.infraGateway || null,
        intentOverrides: state.intentOverrides || null,
        disaggVlans: state.disaggVlans || null,
        disaggTenantNetworks: state.disaggTenantNetworks || null,
        disaggStorageType: state.disaggStorageType || null,
        disaggClusterNetworkNames: state.disaggClusterNetworkNames || null,
        disaggRackCount: state.disaggRackCount || null,
        disaggNodesPerRack: state.disaggNodesPerRack || null,
        disaggSpineCount: state.disaggSpineCount || null
    };

    try {
        localStorage.setItem('odinDesignerToSwitchConfig', JSON.stringify(payload));
    } catch (e) {
        console.warn('Failed to store designer-to-switch-config payload:', e);
    }

    window.open('switch-config/?from=designer', '_blank');
}

// Show resume prompt on page load if saved state exists
function checkForSavedState() {
    // Skip on test page
    if (window.location.pathname.includes('/tests/') || window.location.pathname.includes('/tests')) {
        return;
    }

    // Skip when Knowledge tab is active (no Designer session banner needed)
    const activeTab = sessionStorage.getItem('odinActiveTab');
    if (activeTab === 'knowledge') {
        return;
    }

    const saved = loadStateFromLocalStorage();
    if (!saved || !saved.data) return;

    const timestamp = saved.timestamp ? new Date(saved.timestamp).toLocaleString() : 'Unknown time';
    const banner = document.createElement('div');
    banner.id = 'resume-banner';
    banner.style.cssText = `
        position: fixed;
        top: 20px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 10000;
        padding: 16px 24px;
        background: linear-gradient(135deg, rgba(59, 130, 246, 0.95), rgba(37, 99, 235, 0.95));
        color: white;
        border-radius: 12px;
        box-shadow: 0 8px 24px rgba(0,0,0,0.3);
        font-size: 14px;
        font-weight: 500;
        display: flex;
        align-items: center;
        gap: 16px;
        animation: slideDown 0.3s ease;
    `;

    banner.innerHTML = `
        <div style="flex: 1;">
            <div style="font-weight: 700; margin-bottom: 4px;">Previous Session Found</div>
            <div style="font-size: 12px; opacity: 0.9;">Last saved: ${escapeHtml(timestamp)}</div>
        </div>
        <button onclick="resumeSavedState()" style="padding: 8px 16px; background: white; color: #2563eb; border: none; border-radius: 6px; cursor: pointer; font-weight: 600;">Resume</button>
        <button onclick="startFresh()" style="padding: 8px 16px; background: rgba(255,255,255,0.2); color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600;">Start Fresh</button>
    `;

    document.body.appendChild(banner);
}

function resumeSavedState() {
    const saved = loadStateFromLocalStorage();
    if (saved && saved.data) {
        Object.assign(state, saved.data);

        migrateDesignerState(state);

        // Restore SDN enabled card selection
        if (state.sdnEnabled) {
            const sdnEnabledCard = document.getElementById(state.sdnEnabled === 'yes' ? 'sdn-enabled-yes' : 'sdn-enabled-no');
            if (sdnEnabledCard) {
                // Remove selected from both cards first
                const yesCard = document.getElementById('sdn-enabled-yes');
                const noCard = document.getElementById('sdn-enabled-no');
                if (yesCard) yesCard.classList.remove('selected');
                if (noCard) noCard.classList.remove('selected');
                sdnEnabledCard.classList.add('selected');
            }
        }

        // Restore SDN enabled state and features section visibility
        const sdnFeaturesSection = document.getElementById('sdn-features-section');
        if (sdnFeaturesSection) {
            if (state.sdnEnabled === 'yes') {
                sdnFeaturesSection.classList.remove('hidden');
            } else {
                sdnFeaturesSection.classList.add('hidden');
            }
        }

        // Restore SDN feature checkboxes
        if (state.sdnFeatures && state.sdnFeatures.length > 0) {
            state.sdnFeatures.forEach(feature => {
                const checkbox = document.querySelector(`.sdn-feature-card[data-feature="${feature}"] input[type="checkbox"]`);
                if (checkbox) checkbox.checked = true;
            });
        }

        // Update SDN management options visibility (must be BEFORE restoring selection)
        updateSdnManagementOptions();

        // Restore SDN management selection AFTER updateSdnManagementOptions
        // Arc management is now auto-selected when features are present
        updateUI();

        // Restore disaggregated UI state (card selections, slider, explanations)
        if (typeof restoreDisaggregatedUI === 'function') restoreDisaggregatedUI();

        // Render DNS servers if present (fixes Issue #64)
        if (state.dnsServers && state.dnsServers.length > 0) {
            renderDnsServers();
        }

        // Preserve manual gateway flag so auto-suggest doesn't overwrite restored value
        if (state.infraGateway) {
            state.infraGatewayManual = true;
        }

        // Re-run infrastructure network validation after UI is restored
        // This ensures gateway and IP pool validations run with restored values
        if (state.infraCidr || state.infra || state.infraGateway) {
            setTimeout(() => {
                updateInfraNetwork();
            }, 100);
        }

        // Re-run DNS validation after restore
        if (state.dnsServers && state.dnsServers.length > 0) {
            validateAllDnsServers();
        }

        showToast('Session resumed successfully!', 'success');
    }
    dismissResumeBanner(false); // Don't scroll to top when resuming
}

function dismissResumeBanner(scrollToTop) {
    const banner = document.getElementById('resume-banner');
    if (banner) {
        banner.style.animation = 'slideUp 0.3s ease';
        setTimeout(() => banner.remove(), 300);
    }
    // Scroll to top of page only when starting fresh
    if (scrollToTop !== false) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

// Start fresh - clear saved state and reset all inputs
function startFresh() {
    // Clear localStorage
    clearSavedState();

    // Reset the global state object to initial values
    Object.keys(state).forEach(key => {
        if (key === 'theme' || key === 'fontSize') return; // Keep theme/font preferences
        if (Array.isArray(state[key])) {
            state[key] = [];
        } else if (key === 'securitySettings') {
            state[key] = {
                driftControlEnforced: true,
                bitlockerBootVolume: true,
                bitlockerDataVolumes: true,
                wdacEnforced: true,
                credentialGuardEnforced: true,
                smbSigningEnforced: true,
                smbClusterEncryption: true
            };
        } else if (key === 'infra' || key === 'intentOverrides' || key === 'customIntents' || key === 'adapterMapping' || key === 'disaggSubnets' || key === 'disaggPortConfig' || key === 'disaggAdapterMapping' || key === 'disaggIntentOverrides') {
            // These object properties should be null or empty object initially
            state[key] = (key === 'infra') ? null : {};
        } else if (key === 'disaggVlans') {
            state[key] = { mgmt: 7, cluster1: 711, cluster2: 712, iscsiA: 300, iscsiB: 400, backup: 800 };
        } else if (key === 'disaggVnis') {
            state[key] = { mgmt: 10007, cluster1: 10711, cluster2: 10712, iscsiA: 10300, iscsiB: 10400, backup: 10800 };
        } else if (key === 'disaggVrfName') {
            state[key] = 'AZLOCALINFRA';
        } else if (key === 'disaggNicNames') {
            state[key] = {
                ocp1: 'OCP-NIC1', ocp2: 'OCP-NIC2',
                cluster1: 'PCIe1-NIC3', cluster2: 'PCIe1-NIC4',
                iscsi1: 'PCIe2-NIC5', iscsi2: 'PCIe2-NIC6',
                backup1: 'Backup-NIC7', backup2: 'Backup-NIC8',
                bmc: 'BMC'
            };
        } else if (key === 'disaggPortSpeeds') {
            state[key] = { ocp: '25GbE', pcie1: '25GbE', pcie2: '25GbE', backup: '25GbE', bmc: '1GbE' };
        } else if (key === 'disaggIntentMapping') {
            state[key] = { mgmt_compute: ['ocp_p1', 'ocp_p2'] };
        } else if (key === 'disaggClusterPortMapping') {
            state[key] = { pcie1_p1: '711', pcie1_p2: '712', pcie2_p1: '500', pcie2_p2: '600' };
        } else if (typeof state[key] === 'boolean') {
            state[key] = key === 'infraCidrAuto' ? true : false;
        } else {
            state[key] = null;
        }
    });

    // Dismiss the banner and scroll to top
    dismissResumeBanner(true);

    // Update UI to reflect clean state
    updateUI();

    // Clear all input fields AFTER updateUI to ensure they stay cleared
    const infraCidrInput = document.getElementById('infra-cidr');
    const infraStartInput = document.getElementById('infra-ip-start');
    const infraEndInput = document.getElementById('infra-ip-end');
    const infraGatewayInput = document.getElementById('infra-default-gateway');
    const adDomainInput = document.getElementById('ad-domain');
    const adOuPathInput = document.getElementById('ad-ou-path');
    const adfsServerInput = document.getElementById('adfs-server-name');
    const infraVlanIdInput = document.getElementById('infra-vlan-id');
    const localDnsZoneInput = document.getElementById('local-dns-zone-input');

    if (infraCidrInput) infraCidrInput.value = '';
    if (infraStartInput) infraStartInput.value = '';
    if (infraEndInput) infraEndInput.value = '';
    if (infraGatewayInput) infraGatewayInput.value = '';
    if (adDomainInput) adDomainInput.value = '';
    if (adOuPathInput) adOuPathInput.value = '';
    if (adfsServerInput) adfsServerInput.value = '';
    if (infraVlanIdInput) infraVlanIdInput.value = '';
    if (localDnsZoneInput) localDnsZoneInput.value = '';

    // Hide sections that should only show after selections are made
    const adDomainSection = document.getElementById('ad-domain-section');
    const dnsConfigSection = document.getElementById('dns-config-section');
    const localDnsZone = document.getElementById('local-dns-zone');
    const adfsSection = document.getElementById('adfs-server-section');

    if (adDomainSection) adDomainSection.classList.add('hidden');
    if (dnsConfigSection) dnsConfigSection.classList.add('hidden');
    if (localDnsZone) localDnsZone.classList.add('hidden');
    if (adfsSection) adfsSection.classList.add('hidden');

    // Remove selected state from all option cards
    document.querySelectorAll('.option-card.selected').forEach(card => {
        card.classList.remove('selected');
    });

    showToast('Started fresh - all previous data cleared', 'info');
}

// NOTE: Validation functions moved to js/validation.js:
// - validateFieldRealtime()
// - addValidationFeedback()

// NOTE: IP conversion utilities (ipToLong, longToIp) have been moved to js/utils.js

// CIDR Calculator Helper
function showCidrCalculator() {
    const overlay = document.createElement('div');
    overlay.id = 'cidr-calculator-overlay';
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
    `;

    const calculator = document.createElement('div');
    calculator.style.cssText = `
        background: var(--card-bg);
        border: 1px solid var(--glass-border);
        border-radius: 16px;
        padding: 24px;
        max-width: 500px;
        width: 90%;
        max-height: 80vh;
        overflow-y: auto;
    `;

    calculator.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
            <h3 style="margin: 0; color: var(--accent-blue);">CIDR Calculator</h3>
            <button onclick="document.getElementById('cidr-calculator-overlay').remove()" style="background: transparent; border: none; color: var(--text-secondary); font-size: 24px; cursor: pointer;">&times;</button>
        </div>

        <div style="margin-bottom: 16px;">
            <label style="display: block; margin-bottom: 8px; color: var(--text-primary); font-weight: 600;">IP Address / CIDR</label>
            <input type="text" id="cidr-input" placeholder="e.g., 192.168.1.0/24" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.05); border: 1px solid var(--glass-border); border-radius: 8px; color: var(--text-primary); font-family: 'Courier New', monospace;">
        </div>

        <div id="cidr-results" style="padding: 16px; background: rgba(255,255,255,0.03); border: 1px solid var(--glass-border); border-radius: 8px; font-family: 'Courier New', monospace; font-size: 13px; line-height: 1.6;"></div>
    `;

    overlay.appendChild(calculator);
    document.body.appendChild(overlay);

    const input = document.getElementById('cidr-input');
    const results = document.getElementById('cidr-results');

    input.addEventListener('input', () => {
        const value = input.value.trim();
        if (!isValidIpv4Cidr(value)) {
            results.innerHTML = '<div style="color: var(--text-secondary);">Enter a valid CIDR notation</div>';
            return;
        }

        const [ip, prefixStr] = value.split('/');
        const prefix = parseInt(prefixStr, 10);
        const ipLong = ipToLong(ip);
        const mask = (0xFFFFFFFF << (32 - prefix)) >>> 0;
        const network = (ipLong & mask) >>> 0;
        const broadcast = (network | (~mask & 0xFFFFFFFF)) >>> 0;
        const firstHost = (network + 1) >>> 0;
        const lastHost = (broadcast - 1) >>> 0;
        const hostCount = broadcast - network - 1;

        results.innerHTML = `
            <div style="margin-bottom: 8px;"><strong style="color: var(--accent-blue);">Network:</strong> ${longToIp(network)}</div>
            <div style="margin-bottom: 8px;"><strong style="color: var(--accent-blue);">Netmask:</strong> ${longToIp(mask)}</div>
            <div style="margin-bottom: 8px;"><strong style="color: var(--accent-blue);">Broadcast:</strong> ${longToIp(broadcast)}</div>
            <div style="margin-bottom: 8px;"><strong style="color: var(--accent-blue);">First Host:</strong> ${longToIp(firstHost)}</div>
            <div style="margin-bottom: 8px;"><strong style="color: var(--accent-blue);">Last Host:</strong> ${longToIp(lastHost)}</div>
            <div><strong style="color: var(--accent-blue);">Usable Hosts:</strong> ${hostCount.toLocaleString()}</div>
        `;
    });

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.remove();
    });
}

// Help tooltip system
function showHelp(topic) {
    const helpContent = {
        'netbios': {
            title: 'NetBIOS Computer Name',
            content: 'A NetBIOS name is used to identify computers on a local network. It must be 1-15 characters long and can contain letters, numbers, and hyphens (but cannot start or end with a hyphen).'
        },
        'rdma': {
            title: 'RDMA (Remote Direct Memory Access)',
            content: 'RDMA allows direct memory access from one computer to another without involving the CPU or operating system, enabling high-throughput, low-latency networking. Essential for storage traffic in Azure Local.'
        },
        'tor': {
            title: 'ToR Switches (Top-of-Rack)',
            content: 'Physical network switches typically located at the top of a server rack. They provide network connectivity for all devices in that rack and connect to the core network infrastructure.'
        },
        'vlan': {
            title: 'VLAN (Virtual Local Area Network)',
            content: 'VLANs segment network traffic at Layer 2. VLAN IDs range from 1-4094, with some reserved ranges. Azure Local uses VLANs to separate management, storage, and compute traffic.'
        },
        'cidr': {
            title: 'CIDR Notation',
            content: 'Classless Inter-Domain Routing notation represents IP addresses and their routing prefix. Format: xxx.xxx.xxx.xxx/yy where /yy is the prefix length (1-32). Example: 192.168.1.0/24'
        },
        'sdn': {
            title: 'SDN (Software-Defined Networking)',
            content: 'SDN separates the network control plane from the data plane, enabling centralized network management through software. Azure Local SDN provides features like virtual networks, load balancing, and network security groups.'
        }
    };

    const info = helpContent[topic];
    if (!info) return;

    const overlay = document.createElement('div');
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
    `;

    overlay.innerHTML = `
        <div style="background: var(--card-bg); border: 1px solid var(--glass-border); border-radius: 16px; padding: 24px; max-width: 500px; width: 90%;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                <h3 style="margin: 0; color: var(--accent-blue);">${escapeHtml(info.title)}</h3>
                <button onclick="this.closest('div[style*=&quot;position: fixed&quot;]').remove()" style="background: transparent; border: none; color: var(--text-secondary); font-size: 24px; cursor: pointer;">&times;</button>
            </div>
            <p style="color: var(--text-primary); line-height: 1.6; margin: 0;">${escapeHtml(info.content)}</p>
        </div>
    `;

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.remove();
    });

    document.body.appendChild(overlay);
}

// Show comparison view for different options
function showComparison(category) {
    const comparisons = {
        'storage': {
            title: 'Storage Connectivity Comparison',
            options: [
                {
                    name: 'Switched Storage',
                    pros: ['Scalable to 16+ nodes', 'Standard ToR switch infrastructure', 'Flexible network topology', 'Easier to troubleshoot'],
                    cons: ['Requires ToR switches', 'Higher initial cost', 'More complex cabling'],
                    useCases: ['Large clusters (5+ nodes)', 'Production environments', 'Growth planned'],
                    recommended: 'For most deployments'
                },
                {
                    name: 'Switchless Storage',
                    pros: ['Lower cost (no storage switches)', 'Simpler cabling', 'Direct node-to-node connections', 'Reduced latency'],
                    cons: ['Limited to 2-4 nodes', 'Point-to-point cabling complexity', 'Less flexible for expansion'],
                    useCases: ['Small clusters (2-4 nodes)', 'Edge deployments', 'Cost-sensitive projects'],
                    recommended: 'For small, stable deployments'
                }
            ]
        },
        'intent': {
            title: 'Network Intent Comparison',
            options: [
                {
                    name: 'Compute + Management',
                    pros: ['Simplest configuration', 'Minimal adapters (2)', 'Lower cost', 'Easy to manage'],
                    cons: ['Shared bandwidth', 'No storage isolation', 'Limited performance'],
                    useCases: ['Small workloads', 'Non-production', 'Budget-constrained'],
                    recommended: 'For testing and development'
                },
                {
                    name: 'Compute + Storage',
                    pros: ['Balanced approach', 'Dedicated storage', 'Good performance', '4+ adapters'],
                    cons: ['More complex than Compute+Mgmt', 'More adapters required', 'Higher cost than basic'],
                    useCases: ['Production workloads', 'Most deployments', 'Performance-sensitive apps'],
                    recommended: 'For most production environments'
                },
                {
                    name: 'All Traffic (Converged)',
                    pros: ['All traffic types', 'Single intent', 'Simplified config'],
                    cons: ['Shared bandwidth', 'Contention possible', 'Less isolation'],
                    useCases: ['Small clusters', 'Simple deployments', 'Testing'],
                    recommended: 'For simple, small deployments'
                }
            ]
        },
        'outbound': state.scenario === 'disconnected' ? {
            title: 'Disconnected Outbound Connectivity Comparison',
            options: [
                {
                    name: '🚫 Air Gapped',
                    pros: ['Complete network isolation from the internet', 'Highest security posture for sensitive environments', 'No risk of external data exfiltration', 'Meets strictest regulatory and compliance requirements'],
                    useCases: ['Classified or top-secret environments', 'Critical infrastructure with strict isolation mandates', 'Regulatory requirements prohibiting any internet connectivity', 'Environments where zero external communication is required'],
                    recommended: 'For environments requiring complete network isolation'
                },
                {
                    name: 'ℹ️ Limited Connectivity',
                    pros: ['Restricted internet access with controlled endpoints', 'Enables log collection from disconnected operations appliance', 'Balances security with operational flexibility'],
                    useCases: ['Government and regulated industries with controlled egress', 'Environments allowing limited, approved internet access', 'Organizations needing remote management capabilities', 'Deployments requiring periodic cloud sync for updates'],
                    recommended: 'For disconnected environments that allow restricted internet access'
                }
            ]
        } : {
            title: 'Outbound Connectivity Comparison',
            options: [
                {
                    name: '🌐 Public Path',
                    pros: ['Simpler initial setup', 'Lower cost (no ExpressRoute/VPN required)', 'Uses existing on-premises proxy/firewall infrastructure', 'Multiple configuration options (4 scenarios)'],
                    cons: ['Requires public internet egress', 'Traffic routes through public endpoints', 'More firewall rules if not using Arc Gateway'],
                    useCases: ['Standard deployments with reliable internet', 'Existing on-premises proxy/firewall infrastructure', 'Cost-sensitive environments', 'Public internet egress acceptable per security policy'],
                    recommended: 'For most deployments with internet connectivity'
                },
                {
                    name: '🔐 Private Path (ExpressRoute)',
                    pros: ['Zero public internet exposure', 'Traffic stays on private network', 'Azure Firewall provides centralized security', 'Highest security posture', 'Compliance-friendly for regulated industries'],
                    cons: ['Higher cost (ExpressRoute + Azure Firewall)', 'More complex initial setup', 'Requires Arc Gateway + Azure Firewall Explicit Proxy', 'ExpressRoute or Site-to-Site VPN required'],
                    useCases: ['Zero public internet exposure required', 'Government, healthcare, financial industries', 'Existing ExpressRoute or Site-to-Site VPN', 'Regulatory/compliance requirements mandate private connectivity'],
                    recommended: 'For high-security environments requiring no public internet'
                }
            ]
        },
        'arc': {
            title: 'Azure Arc Gateway Comparison',
            options: [
                {
                    name: 'Arc Gateway Enabled',
                    pros: ['Reduces firewall rules from hundreds to fewer than 30 endpoints', 'Enhanced security posture', 'Simpler firewall management', 'Required for Private Path (ExpressRoute)'],
                    cons: ['Additional Arc Gateway resource required', 'Slightly more complex initial setup'],
                    useCases: ['Security-focused deployments', 'Limited internet egress policies', 'Private Path (ExpressRoute) deployments', 'Simplified firewall rule management'],
                    recommended: 'Recommended for all deployments'
                },
                {
                    name: 'Arc Gateway Disabled',
                    pros: ['Simpler initial configuration', 'One less Azure resource to manage'],
                    cons: ['Hundreds of firewall rules required', 'More endpoints to manage and troubleshoot', 'Not supported for Private Path (ExpressRoute)'],
                    useCases: ['Simple deployments with unrestricted internet', 'Testing and development environments'],
                    recommended: 'For simple deployments only'
                }
            ]
        }
    };

    const comparison = comparisons[category];
    if (!comparison) return;

    const overlay = document.createElement('div');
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
        overflow-y: auto;
        padding: 20px;
    `;

    let optionsHtml = '';
    comparison.options.forEach(option => {
        optionsHtml += `
            <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--glass-border); border-radius: 12px; padding: 20px; margin-bottom: 16px;">
                <h4 style="color: var(--accent-purple); margin: 0 0 12px 0;">${escapeHtml(option.name)}</h4>

                <div style="margin-bottom: 12px;">
                    <strong style="color: #10b981;">✓ Pros:</strong>
                    <ul style="margin: 6px 0 0 20px; padding: 0;">
                        ${option.pros.map(pro => `<li style="margin: 4px 0; color: var(--text-primary);">${escapeHtml(pro)}</li>`).join('')}
                    </ul>
                </div>

                ${option.cons && option.cons.length ? `<div style="margin-bottom: 12px;">
                    <strong style="color: #ef4444;">✗ Cons:</strong>
                    <ul style="margin: 6px 0 0 20px; padding: 0;">
                        ${option.cons.map(con => `<li style="margin: 4px 0; color: var(--text-primary);">${escapeHtml(con)}</li>`).join('')}
                    </ul>
                </div>` : ''}

                <div style="margin-bottom: 12px;">
                    <strong style="color: var(--accent-blue);">📌 Use Cases:</strong>
                    <ul style="margin: 6px 0 0 20px; padding: 0;">
                        ${option.useCases.map(uc => `<li style="margin: 4px 0; color: var(--text-primary);">${escapeHtml(uc)}</li>`).join('')}
                    </ul>
                </div>

                <div style="padding: 10px; background: rgba(59, 130, 246, 0.1); border-radius: 6px; color: var(--accent-blue); font-size: 13px;">
                    <strong>💡 Recommended:</strong> ${escapeHtml(option.recommended)}
                </div>
            </div>
        `;
    });

    overlay.innerHTML = `
        <div style="background: var(--card-bg); border: 1px solid var(--glass-border); border-radius: 16px; padding: 24px; max-width: 900px; width: 100%; max-height: 90vh; overflow-y: auto;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; position: sticky; top: 0; background: var(--card-bg); padding-bottom: 12px; border-bottom: 1px solid var(--glass-border);">
                <h3 style="margin: 0; color: var(--accent-blue);">${escapeHtml(comparison.title)}</h3>
                <button onclick="this.parentElement.parentElement.parentElement.remove()" style="background: rgba(255,255,255,0.1); border: 1px solid var(--glass-border); color: var(--text-primary); font-size: 20px; cursor: pointer; width: 36px; height: 36px; border-radius: 8px; display: flex; align-items: center; justify-content: center; transition: all 0.2s;" onmouseover="this.style.background='rgba(239,68,68,0.2)'; this.style.borderColor='#ef4444'; this.style.color='#ef4444';" onmouseout="this.style.background='rgba(255,255,255,0.1)'; this.style.borderColor='var(--glass-border)'; this.style.color='var(--text-primary)';">&times;</button>
            </div>

            <div style="color: var(--text-primary); line-height: 1.6;">
                ${optionsHtml}
            </div>
        </div>
    `;

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.remove();
    });

    document.body.appendChild(overlay);
}

function showTemplates() {
    const previousFocus = document.activeElement;
    const templates = [
        {
            name: '64-Node Disaggregated Storage Cluster',
            description: 'Large-scale disaggregated deployment with Fibre Channel SAN across 4 racks, Clos leaf-spine fabric, 2 spine switches',
            config: {
                scenario: 'connected',
                architecture: 'disaggregated',
                region: 'azure_commercial',
                localInstanceRegion: 'east_us',
                nodes: '64',
                outbound: 'public',
                arc: 'arc_gateway',
                proxy: 'proxy',
                proxyServerIp: '192.168.1.250',
                ip: 'static',
                infraCidr: '192.168.1.0/24',
                infra: { start: '192.168.1.66', end: '192.168.1.71' },
                infraGateway: '192.168.1.1',
                infraGatewayManual: true,
                infraCidrAuto: true,
                nodeSettings: Array.from({ length: 64 }, function(_, i) {
                    return { name: 'node' + (i + 1), ipCidr: '192.168.1.' + (i + 2) + '/24' };
                }),
                infraVlan: 'default',
                activeDirectory: 'azure_ad',
                adDomain: 'datacenter.local',
                adOuPath: 'OU=AzureLocal,DC=datacenter,DC=local',
                dnsServers: ['192.168.1.254'],
                privateEndpoints: 'pe_disabled',
                securityConfiguration: 'recommended',
                disaggStorageType: 'fc_san',
                disaggBackupEnabled: false,
                disaggPortCount: 4,
                disaggRackCount: 4,
                disaggNodesPerRack: 16,
                disaggSpineCount: 2,
                disaggVlans: { mgmt: 7, cluster1: 1711, cluster2: 1712, iscsiA: 300, iscsiB: 400, backup: 800 },
                disaggVnis: { mgmt: 10007, cluster1: 10711, cluster2: 10712, iscsiA: 10300, iscsiB: 10400, backup: 10800 },
                disaggMgmtVlanMode: 'access',
                disaggClusterVlanMode: { cluster1: 'access', cluster2: 'access' },
                disaggVrfName: 'AZLOCALINFRA',
                disaggVrfMode: 'single',
                disaggSubnets: { cluster1: '10.71.1.0/24', cluster2: '10.71.2.0/24', iscsiA: '10.30.30.0/24', iscsiB: '10.40.40.0/24' },
                disaggQosCustomized: false,
                disaggPortSpeeds: { ocp: '25GbE', pcie1: '25GbE', pcie2: '25GbE', backup: '25GbE', bmc: '1GbE' },
                disaggIntentMapping: { mgmt_compute: ['ocp_p1', 'ocp_p2'] },
                disaggClusterPortMapping: { pcie1_p1: '1711', pcie1_p2: '1712', pcie2_p1: '500', pcie2_p2: '600' },
                disaggNicNames: { ocp1: 'OCP-NIC1', ocp2: 'OCP-NIC2', cluster1: 'PCIe1-NIC3', cluster2: 'PCIe1-NIC4', iscsi1: 'PCIe2-NIC5', iscsi2: 'PCIe2-NIC6', backup1: 'Backup-NIC7', backup2: 'Backup-NIC8', bmc: 'BMC' },
                disaggNicNamesConfirmed: true,
                disaggNicConfigConfirmed: true,
                disaggPortConfig: {
                    ocp_p1: { customName: null, speed: '25GbE', rdma: true },
                    ocp_p2: { customName: null, speed: '25GbE', rdma: true },
                    pcie1_p1: { customName: null, speed: '25GbE', rdma: true },
                    pcie1_p2: { customName: null, speed: '25GbE', rdma: true },
                    bmc_p1: { customName: null, speed: '1GbE', rdma: false }
                },
                disaggPortConfigConfirmed: true,
                disaggAdapterMapping: { ocp_p1: 'mgmt_compute', ocp_p2: 'mgmt_compute', pcie1_p1: 'cluster_1', pcie1_p2: 'cluster_2', bmc_p1: 'pool' },
                disaggAdapterMappingConfirmed: true,
                disaggIntentOverrides: {
                    mgmt_compute: { rdmaMode: 'Disabled', jumboFrames: '1514', enableIov: '' },
                    backup: { rdmaMode: 'Disabled', jumboFrames: '1514', enableIov: '' }
                },
                disaggOverridesConfirmed: true,
                disaggVlanConfigConfirmed: true,
                disaggIpConfigConfirmed: true,
                disaggTenantNetworks: [],
                // Step 16: Disaggregated uses create-cluster-san (InfraOnly) — LUN IDs
                // identify the Infrastructure and Cluster-Performance volumes pre-provisioned
                // on the SAN array and map to infraVolLunId / infraPerfLunId ARM params.
                // Example (non-vendor-specific) values that illustrate the expected shape —
                // operators must replace with the real LUN / NAA identifiers from their array.
                storagePoolConfiguration: 'InfraOnly',
                infraVolLunId: 'LUN1234567890ABCDEF',
                infraPerfLunId: 'LUN0987654321MNOPQR'
            }
        },
        {
            name: '2-Node Standard Cluster',
            description: 'Small production cluster with cloud witness, ideal for branch offices',
            config: {
                scenario: 'connected',
                architecture: 'hyperconverged',
                region: 'azure_commercial',
                localInstanceRegion: 'east_us',
                scale: 'medium',
                nodes: '2',
                witnessType: 'Cloud',
                ports: '4',
                portConfig: [
                    { speed: '10GbE', rdma: false, rdmaMode: 'Disabled', rdmaManual: true },
                    { speed: '10GbE', rdma: false, rdmaMode: 'Disabled', rdmaManual: true },
                    { speed: '25GbE', rdma: true, rdmaMode: 'RoCEv2', rdmaManual: true },
                    { speed: '25GbE', rdma: true, rdmaMode: 'RoCEv2', rdmaManual: true }
                ],
                storage: 'switched',
                storagePoolConfiguration: 'Express',
                intent: 'compute_storage',
                storageAutoIp: 'enabled',
                outbound: 'public',
                arc: 'arc_gateway',
                proxy: 'no_proxy',
                ip: 'static',
                infraCidr: '192.168.1.0/24',
                infra: { start: '192.168.1.10', end: '192.168.1.20' },
                nodeSettings: [
                    { name: 'node1', ipCidr: '192.168.1.2/24' },
                    { name: 'node2', ipCidr: '192.168.1.3/24' }
                ],
                infraGateway: '192.168.1.1',
                infraVlan: 'default',
                activeDirectory: 'azure_ad',
                adDomain: 'contoso.local',
                adOuPath: 'OU=AzureLocal,DC=contoso,DC=local',
                dnsServers: ['192.168.1.254'],
                privateEndpoints: 'pe_disabled',
                securityConfiguration: 'recommended',
                sdnEnabled: 'no'
            }
        },
        {
            name: '4-Node High Performance',
            description: 'Medium cluster with dedicated storage network for production workloads',
            config: {
                scenario: 'connected',
                architecture: 'hyperconverged',
                region: 'azure_commercial',
                localInstanceRegion: 'east_us',
                scale: 'medium',
                nodes: '4',
                witnessType: 'Cloud',
                ports: '4',
                portConfig: [
                    { speed: '10GbE', rdma: false, rdmaMode: 'Disabled', rdmaManual: true },
                    { speed: '10GbE', rdma: false, rdmaMode: 'Disabled', rdmaManual: true },
                    { speed: '25GbE', rdma: true, rdmaMode: 'RoCEv2', rdmaManual: true },
                    { speed: '25GbE', rdma: true, rdmaMode: 'RoCEv2', rdmaManual: true }
                ],
                storage: 'switched',
                storagePoolConfiguration: 'Express',
                intent: 'mgmt_compute',
                storageAutoIp: 'enabled',
                outbound: 'public',
                arc: 'arc_gateway',
                proxy: 'no_proxy',
                ip: 'static',
                infraCidr: '10.0.1.0/24',
                infra: { start: '10.0.1.50', end: '10.0.1.60' },
                nodeSettings: [
                    { name: 'hcinode1', ipCidr: '10.0.1.11/24' },
                    { name: 'hcinode2', ipCidr: '10.0.1.12/24' },
                    { name: 'hcinode3', ipCidr: '10.0.1.13/24' },
                    { name: 'hcinode4', ipCidr: '10.0.1.14/24' }
                ],
                infraGateway: '10.0.1.1',
                infraVlan: 'default',
                activeDirectory: 'azure_ad',
                adDomain: 'corp.contoso.com',
                adOuPath: 'OU=AzureLocal,DC=corp,DC=contoso,DC=com',
                dnsServers: ['10.0.1.2', '10.0.1.3'],
                privateEndpoints: 'pe_disabled',
                securityConfiguration: 'recommended',
                sdnEnabled: 'yes',
                sdnFeatures: ['lnet', 'nsg'],
                sdnManagement: 'arc_managed'
            }
        },
        {
            name: '8-Node Rack Aware',
            description: 'Large rack-aware cluster for production with high availability',
            config: {
                scenario: 'connected',
                architecture: 'hyperconverged',
                region: 'azure_commercial',
                localInstanceRegion: 'east_us',
                scale: 'rack_aware',
                nodes: '8',
                rackAwareZones: {
                    zone1Name: 'RackA',
                    zone2Name: 'RackB',
                    assignments: { '1': 1, '2': 1, '3': 1, '4': 1, '5': 2, '6': 2, '7': 2, '8': 2 },
                    nodeCount: 8
                },
                rackAwareZonesConfirmed: true,
                rackAwareTorsPerRoom: '2',
                rackAwareTorArchitecture: 'option_a',
                witnessType: 'Cloud',
                ports: '4',
                portConfig: [
                    { speed: '10GbE', rdma: false, rdmaMode: 'Disabled', rdmaManual: true },
                    { speed: '10GbE', rdma: false, rdmaMode: 'Disabled', rdmaManual: true },
                    { speed: '25GbE', rdma: true, rdmaMode: 'RoCEv2', rdmaManual: true },
                    { speed: '25GbE', rdma: true, rdmaMode: 'RoCEv2', rdmaManual: true }
                ],
                storage: 'switched',
                storagePoolConfiguration: 'Express',
                intent: 'mgmt_compute',
                storageAutoIp: 'enabled',
                outbound: 'public',
                arc: 'arc_gateway',
                proxy: 'no_proxy',
                privateEndpoints: 'pe_disabled',
                ip: 'static',
                infraCidr: '172.16.0.0/24',
                infra: { start: '172.16.0.100', end: '172.16.0.120' },
                nodeSettings: [
                    { name: 'rack1node1', ipCidr: '172.16.0.11/24' },
                    { name: 'rack1node2', ipCidr: '172.16.0.12/24' },
                    { name: 'rack1node3', ipCidr: '172.16.0.13/24' },
                    { name: 'rack1node4', ipCidr: '172.16.0.14/24' },
                    { name: 'rack2node1', ipCidr: '172.16.0.21/24' },
                    { name: 'rack2node2', ipCidr: '172.16.0.22/24' },
                    { name: 'rack2node3', ipCidr: '172.16.0.23/24' },
                    { name: 'rack2node4', ipCidr: '172.16.0.24/24' }
                ],
                infraGateway: '172.16.0.1',
                infraVlan: 'default',
                activeDirectory: 'azure_ad',
                adDomain: 'datacenter.local',
                adOuPath: 'OU=AzureLocal,DC=datacenter,DC=local',
                dnsServers: ['172.16.0.2', '172.16.0.3'],
                securityConfiguration: 'recommended',
                sdnEnabled: 'no'
            }
        },
        {
            name: 'Disconnected - Management Cluster 3-Node',
            description: 'Air-gapped management cluster (3 nodes) with Autonomous Cloud endpoint for disconnected operations',
            config: {
                scenario: 'disconnected',
                architecture: 'hyperconverged',
                clusterRole: 'management',
                autonomousCloudFqdn: 'azurelocal.airgap.contoso.com',
                fqdnConfirmed: true,
                region: 'azure_commercial',
                localInstanceRegion: 'east_us',
                scale: 'medium',
                nodes: '3',
                witnessType: 'NoWitness',
                ports: '4',
                portConfig: [
                    { speed: '10GbE', rdma: false, rdmaMode: 'Disabled', rdmaManual: true },
                    { speed: '10GbE', rdma: false, rdmaMode: 'Disabled', rdmaManual: true },
                    { speed: '25GbE', rdma: true, rdmaMode: 'RoCEv2', rdmaManual: true },
                    { speed: '25GbE', rdma: true, rdmaMode: 'RoCEv2', rdmaManual: true }
                ],
                storage: 'switched',
                storagePoolConfiguration: 'Express',
                intent: 'compute_storage',
                storageAutoIp: 'enabled',
                outbound: 'air_gapped',
                arc: 'no_arc',
                proxy: 'no_proxy',
                ip: 'static',
                infraCidr: '10.10.10.0/24',
                infra: { start: '10.10.10.50', end: '10.10.10.60' },
                nodeSettings: [
                    { name: 'secnode1', ipCidr: '10.10.10.11/24' },
                    { name: 'secnode2', ipCidr: '10.10.10.12/24' },
                    { name: 'secnode3', ipCidr: '10.10.10.13/24' }
                ],
                infraGateway: '10.10.10.1',
                infraVlan: 'default',
                activeDirectory: 'azure_ad',
                adDomain: 'airgap.contoso.com',
                adOuPath: 'OU=AzureLocal,DC=airgap,DC=contoso,DC=com',
                adfsServerName: 'adfs.airgap.contoso.com',
                localDnsZone: 'airgap.local',
                dnsServers: ['10.10.10.2'],
                privateEndpoints: 'pe_disabled',
                securityConfiguration: 'recommended',
                sdnEnabled: 'no'
            }
        }
    ];

    const overlay = document.createElement('div');
    overlay.id = 'templates-overlay';
    overlay.style.cssText = 'position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0, 0, 0, 0.8); display: flex; align-items: center; justify-content: center; z-index: 10000; padding: 20px; -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px);';

    const templatesHtml = templates.map((template, index) => `
        <button type="button" onclick="loadTemplate(${index})" style="display: block; width: 100%; padding: 16px; background: rgba(255, 255, 255, 0.03); border: 1px solid var(--glass-border); border-radius: 8px; color: inherit; font: inherit; text-align: left; cursor: pointer; transition: all 0.2s;" onmouseover="this.style.background='rgba(59, 130, 246, 0.1)'; this.style.borderColor='rgba(59, 130, 246, 0.3)'" onmouseout="this.style.background='rgba(255, 255, 255, 0.03)'; this.style.borderColor='var(--glass-border)'">
            <h4 style="margin: 0 0 8px 0; color: var(--accent-blue);">${escapeHtml(template.name)}</h4>
            <p style="margin: 0; color: var(--text-secondary); font-size: 13px;">${escapeHtml(template.description)}</p>
            <div style="margin-top: 8px; display: flex; flex-wrap: wrap; gap: 6px; font-size: 11px;">
                <span style="padding: 2px 8px; background: rgba(59, 130, 246, 0.2); border-radius: 4px; color: var(--accent-blue);">${template.config.nodes} nodes</span>
                <span style="padding: 2px 8px; background: rgba(139, 92, 246, 0.2); border-radius: 4px; color: var(--accent-purple);">${template.config.architecture === 'disaggregated' ? 'disaggregated' : (template.config.scale || 'standard')}</span>
                <span style="padding: 2px 8px; background: rgba(16, 185, 129, 0.2); border-radius: 4px; color: var(--success);">${template.config.architecture === 'disaggregated' ? (template.config.disaggStorageType || 'external SAN') : (template.config.storage || 'S2D')}</span>
            </div>
        </button>
    `).join('');

    overlay.innerHTML = `
        <div role="dialog" aria-modal="true" aria-labelledby="templates-dialog-title" style="background: var(--card-bg); border: 1px solid var(--glass-border); border-radius: 16px; padding: 24px; max-width: 700px; width: 100%; max-height: 80vh; overflow-y: auto;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                <h3 id="templates-dialog-title" style="margin: 0; color: var(--accent-blue);">📋 Example Configuration Templates</h3>
                <button type="button" data-action="close-templates" aria-label="Close dialog" style="background: transparent; border: none; color: var(--text-secondary); font-size: 24px; cursor: pointer;">&times;</button>
            </div>

            <p style="color: var(--text-secondary); margin-bottom: 20px; font-size: 14px;">
                Select a pre-configured example template to quickly set up common deployment scenarios. These templates include all required settings.
            </p>

            <div style="display: flex; flex-direction: column; gap: 12px;">
                ${templatesHtml}
            </div>
        </div>
    `;

    const closeTemplates = () => {
        overlay.remove();
        if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
    };
    overlay.querySelector('[data-action="close-templates"]').addEventListener('click', closeTemplates);
    overlay.addEventListener('odin-close', closeTemplates);
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeTemplates();
    });
    overlay.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            closeTemplates();
            return;
        }
        if (e.key !== 'Tab') return;
        const focusable = Array.from(overlay.querySelectorAll('button:not([disabled])'));
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    });

    document.body.appendChild(overlay);
    overlay.querySelector('[data-action="close-templates"]').focus();

    // Store templates globally for loadTemplate function
    window.configTemplates = templates;
}

function loadTemplate(templateIndex) {
    if (!window.configTemplates || !window.configTemplates[templateIndex]) return;

    const template = window.configTemplates[templateIndex];
    const config = template.config;

    // Suppress updateUI() during template loading.
    // Without this, each selectOption() call triggers updateUI(), which:
    // 1. Auto-defaults intent to 'mgmt_compute' when ports are set but intent is null
    // 2. Auto-defaults storageAutoIp based on transient state
    // 3. Recalculates disabled card states between calls, potentially blocking later selections
    // By suppressing updateUI during loading and calling it once at the end, the template
    // loading sequence works identically to how the CI tests operate.
    window.__loadingTemplate = true;

    try {

        // Remove disabled from all option cards and node chips so selectOption calls
        // won't be blocked by disabled states from the initial page load or previous state
        document.querySelectorAll('.option-card').forEach(c => c.classList.remove('disabled'));
        document.querySelectorAll('.node-chip').forEach(c => c.classList.remove('disabled'));

        // Apply configuration
        Object.keys(config).forEach(key => {
            if (Object.prototype.hasOwnProperty.call(state, key)) {
                state[key] = config[key];
            }
        });

        // Trigger UI updates for each selection in logical step order
        if (config.scenario) selectOption('scenario', config.scenario);

        // Disconnected operations: set cluster role and Autonomous Cloud FQDN
        if (config.scenario === 'disconnected' && config.clusterRole) {
            if (typeof selectDisconnectedOption === 'function') {
                selectDisconnectedOption('clusterRole', config.clusterRole);
            } else {
                state.clusterRole = config.clusterRole;
            }
            // Restore FQDN + confirmed state AFTER selectDisconnectedOption (which resets them)
            if (config.autonomousCloudFqdn) {
                state.autonomousCloudFqdn = config.autonomousCloudFqdn;
            }
            if (config.fqdnConfirmed !== undefined) {
                state.fqdnConfirmed = config.fqdnConfirmed;
            }
        }

        // Restore architecture after scenario selection (scenario resets it to null)
        if (config.architecture) {
            state.architecture = config.architecture;
            if (config.architecture === 'disaggregated') {
                selectOption('architecture', 'disaggregated');
            }
        }

        if (config.region) selectOption('region', config.region);
        if (config.localInstanceRegion) selectOption('localInstanceRegion', config.localInstanceRegion);

        if (config.scale) selectOption('scale', config.scale);
        if (config.nodes) selectOption('nodes', config.nodes);
        if (config.witnessType) selectOption('witnessType', config.witnessType);

        // Storage must be set BEFORE ports, because selectOption('storage') resets ports
        if (config.storage) selectOption('storage', config.storage);
        if (config.switchlessLinkMode) selectOption('switchlessLinkMode', config.switchlessLinkMode);

        // Now set ports (after storage, so it won't be reset)
        if (config.ports) selectOption('ports', config.ports);

        // Apply portConfig after ports selection (since selectOption may reset it)
        if (config.portConfig && Array.isArray(config.portConfig)) {
            state.portConfig = config.portConfig;
            state.portConfigConfirmed = true;
        }

        if (config.storagePoolConfiguration) selectOption('storagePoolConfiguration', config.storagePoolConfiguration);
        // Restore SAN LUN IDs (only meaningful when storagePoolConfiguration === 'InfraOnly')
        if (config.infraVolLunId) state.infraVolLunId = config.infraVolLunId;
        if (config.infraPerfLunId) state.infraPerfLunId = config.infraPerfLunId;
        if (config.intent) selectOption('intent', config.intent);
        // storageAutoIp must come AFTER outbound (outbound handler resets storageAutoIp to null)
        if (config.outbound) selectOption('outbound', config.outbound);
        if (config.arc) selectOption('arc', config.arc);
        if (config.proxy) selectOption('proxy', config.proxy);
        if (config.privateEndpoints) selectOption('privateEndpoints', config.privateEndpoints);
        if (config.ip) selectOption('ip', config.ip);
        if (config.storageAutoIp) selectOption('storageAutoIp', config.storageAutoIp);

        // Apply infrastructure settings
        if (config.infraCidr) {
            state.infraCidr = config.infraCidr;
        }
        if (config.infra) {
            state.infra = config.infra;
        }

        // Apply nodeSettings and infraGateway after ip selection (since selectOption may reset them)
        if (config.nodeSettings && Array.isArray(config.nodeSettings)) {
            state.nodeSettings = config.nodeSettings;
        }
        if (config.infraGateway) {
            state.infraGateway = config.infraGateway;
            state.infraGatewayManual = true;
        }
        if (config.proxyServerIp) state.proxyServerIp = config.proxyServerIp;

        if (config.infraVlan) selectOption('infraVlan', config.infraVlan);
        if (config.activeDirectory) selectOption('activeDirectory', config.activeDirectory);

        // Apply AD-related settings
        // These must be re-applied after selectOption('activeDirectory') which resets them
        if (config.adDomain) {
            state.adDomain = config.adDomain;
        }
        if (config.adOuPath) {
            state.adOuPath = config.adOuPath;
        }
        if (config.adfsServerName) {
            state.adfsServerName = config.adfsServerName;
        }
        if (config.localDnsZone) {
            state.localDnsZone = config.localDnsZone;
        }
        if (config.dnsServers && Array.isArray(config.dnsServers)) {
            state.dnsServers = config.dnsServers;
        }

        // Render DNS server inputs from restored state (selectOption('activeDirectory') renders empty ones)
        if (state.dnsServers && state.dnsServers.length > 0) {
            renderDnsServers();
        }
        // Restore AD domain input value (selectOption('activeDirectory') clears it)
        const adDomainInputEl = document.getElementById('ad-domain');
        if (adDomainInputEl && state.adDomain) {
            adDomainInputEl.value = state.adDomain;
        }
        // Restore AD OU Path input value
        const adOuPathInputEl = document.getElementById('ad-ou-path');
        if (adOuPathInputEl && state.adOuPath) {
            adOuPathInputEl.value = state.adOuPath;
        }
        // Restore ADFS Server Name input value
        const adfsServerInputEl = document.getElementById('adfs-server-name');
        if (adfsServerInputEl && state.adfsServerName) {
            adfsServerInputEl.value = state.adfsServerName;
        }
        // Restore local DNS zone input value
        const localDnsZoneInputEl = document.getElementById('local-dns-zone-input');
        if (localDnsZoneInputEl && state.localDnsZone) {
            localDnsZoneInputEl.value = state.localDnsZone;
        }

        // Apply rack-aware settings
        if (config.rackAwareZones) {
            state.rackAwareZones = config.rackAwareZones;
        }
        if (config.rackAwareZonesConfirmed !== undefined) {
            state.rackAwareZonesConfirmed = config.rackAwareZonesConfirmed;
        }
        if (config.rackAwareTorsPerRoom) {
            state.rackAwareTorsPerRoom = config.rackAwareTorsPerRoom;
        }
        if (config.rackAwareTorArchitecture) {
            state.rackAwareTorArchitecture = config.rackAwareTorArchitecture;
        }

        if (config.securityConfiguration) selectOption('securityConfiguration', config.securityConfiguration);

        // Re-apply disaggregated state fields (selectOption calls may have reset them)
        if (config.architecture === 'disaggregated') {
            const disaggKeys = Object.keys(config).filter(function(k) { return k.indexOf('disagg') === 0; });
            disaggKeys.forEach(function(k) { state[k] = config[k]; });
        }

        // Apply SDN settings
        if (config.sdnEnabled) selectOption('sdnEnabled', config.sdnEnabled);
        if (config.sdnFeatures && Array.isArray(config.sdnFeatures)) {
            state.sdnFeatures = config.sdnFeatures;
            // Check SDN feature checkboxes in the DOM
            state.sdnFeatures.forEach(function(feature) {
                const checkbox = document.querySelector('.sdn-feature-card[data-feature="' + feature + '"] input[type="checkbox"]');
                if (checkbox) checkbox.checked = true;
            });
            // Show management section and enable correct cards based on selected features
            updateSdnManagementOptions();
        }
        if (config.sdnManagement) {
            state.sdnManagement = config.sdnManagement;
            // Select the correct SDN management card in the DOM
            const arcCard = document.getElementById('sdn-arc-card');
            const onpremCard = document.getElementById('sdn-onprem-card');
            if (arcCard) arcCard.classList.remove('selected');
            if (onpremCard) onpremCard.classList.remove('selected');
            const sdnMgmtCard = document.getElementById(config.sdnManagement === 'arc_managed' ? 'sdn-arc-card' : 'sdn-onprem-card');
            if (sdnMgmtCard && !sdnMgmtCard.classList.contains('disabled')) {
                sdnMgmtCard.classList.add('selected');
            }
        }

        // Re-enable updateUI and run it once to apply all visual updates,
        // disabled states, and auto-defaults from the final state
    } finally {
        window.__loadingTemplate = false;
    }

    // Final UI update to reflect all state changes
    updateUI();

    // Restore disaggregated UI state (card selections, slider, explanations)
    if (config.architecture === 'disaggregated' && typeof restoreDisaggregatedUI === 'function') {
        restoreDisaggregatedUI();
    }

    // Close the modal and restore focus to its trigger.
    const templatesOverlay = document.getElementById('templates-overlay');
    if (templatesOverlay) templatesOverlay.dispatchEvent(new Event('odin-close'));

    // Re-run infrastructure network validation with restored values
    if (state.infraCidr || state.infra || state.infraGateway) {
        setTimeout(() => {
            updateInfraNetwork();
            validateAllDnsServers();
        }, 100);
    }

    // Show success message
    showNotification('✅ Template loaded successfully!', 'success');

    // Save state
    saveStateToLocalStorage();
}

// NOTE: showNotification has been moved to js/notifications.js

function showM365LocalInfo() {
    const m365Msg = document.getElementById('m365local-message');
    const steps = Array.from(document.querySelectorAll('.step')).filter(s => s.id !== 'step-1');
    const summaryPanel = document.getElementById('summary-panel');

    // Hide all steps except step-1
    steps.forEach(s => s && s.classList.add('hidden'));

    // Show M365 Local message
    if (m365Msg) {
        m365Msg.classList.remove('hidden');
        m365Msg.classList.add('visible');
    }

    // Hide summary panel
    if (summaryPanel) summaryPanel.classList.add('hidden');

    // Keep M365 Local option visually selected
    document.querySelectorAll('.option-card').forEach(card => {
        const clickFn = card.getAttribute('onclick') || '';
        if (!clickFn.includes("selectOption('scenario'")) return;
        const value = card.getAttribute('data-value');
        if (value === 'm365local') card.classList.add('selected');
        else card.classList.remove('selected');
    });
}

// Initialize enhanced features on page load
document.addEventListener('DOMContentLoaded', function() {
    // Initialize Firebase Analytics
    initializeAnalytics();

    // Track page view
    trackPageView();

    // Sync theme from shared localStorage key (for cross-page consistency)
    const sharedTheme = localStorage.getItem('odin-theme');
    if (sharedTheme && (sharedTheme === 'light' || sharedTheme === 'dark')) {
        state.theme = sharedTheme;
    }

    // Apply saved theme and font size
    applyTheme();
    applyFontSize();

    // Initialize UI state (ensure AD cards are disabled until infra is set)
    updateUI();

    // Check for sizer import first, then check for saved state
    setTimeout(function() {
        if (!checkForSizerImport()) {
            checkForSavedState();
        }
    }, 500);

    // Add CSS animations
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideIn {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }
        @keyframes slideOut {
            from { transform: translateX(0); opacity: 1; }
            to { transform: translateX(100%); opacity: 0; }
        }
        @keyframes fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
        }
        @keyframes slideDown {
            from { transform: translate(-50%, -100%); opacity: 0; }
            to { transform: translate(-50%, 0); opacity: 1; }
        }
        @keyframes slideUp {
            from { transform: translate(-50%, 0); opacity: 1; }
            to { transform: translate(-50%, -100%); opacity: 0; }
        }

        .help-icon {
            display: inline-block;
            width: 16px;
            height: 16px;
            background: var(--accent-blue);
            color: white;
            border-radius: 50%;
            text-align: center;
            line-height: 16px;
            font-size: 12px;
            font-weight: 700;
            cursor: pointer;
            margin-left: 6px;
            transition: all 0.2s ease;
        }

        .help-icon:hover {
            background: var(--accent-purple);
            transform: scale(1.1);
        }

        .comparison-table {
            width: 100%;
            border-collapse: collapse;
            margin: 16px 0;
        }

        .comparison-table th,
        .comparison-table td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid var(--glass-border);
        }

        .comparison-table th {
            background: rgba(59, 130, 246, 0.1);
            color: var(--accent-blue);
            font-weight: 600;
        }

        .comparison-table td {
            color: var(--text-primary);
        }

        .validation-feedback {
            font-size: 12px;
            margin-top: 4px;
            min-height: 16px;
        }
    `;
    document.head.appendChild(style);

    // Initialize keyboard shortcuts
    initKeyboardShortcuts();

    // Initialize breadcrumb navigation
    updateBreadcrumbs();

    // Check if first time user for onboarding
    setTimeout(() => {
        if (!localStorage.getItem('odin_onboarding_v0_20_06')) {
            showOnboarding();
        }
    }, 2000);
});

// ============================================
// BREADCRUMB NAVIGATION
// ============================================

function navigateToStep(stepId) {
    const step = document.getElementById(stepId);
    if (step && !step.classList.contains('hidden')) {
        step.scrollIntoView({ behavior: 'smooth', block: 'start' });
        // Add highlight effect
        step.style.boxShadow = '0 0 0 2px var(--accent-blue)';
        setTimeout(() => {
            step.style.boxShadow = '';
        }, 2000);
    }
}

function updateBreadcrumbs() {
    const breadcrumbNav = document.getElementById('breadcrumb-nav');
    const breadcrumbNavDa = document.getElementById('breadcrumb-nav-da');
    if (!breadcrumbNav) return;

    const isDisagg = state.architecture === 'disaggregated';

    // Show the correct breadcrumb bar based on architecture
    if (state.scenario && !isDisagg) {
        breadcrumbNav.classList.remove('hidden');
        if (breadcrumbNavDa) breadcrumbNavDa.classList.add('hidden');
    } else if (state.scenario && isDisagg && breadcrumbNavDa) {
        breadcrumbNavDa.classList.remove('hidden');
        breadcrumbNav.classList.add('hidden');
    } else {
        breadcrumbNav.classList.add('hidden');
        if (breadcrumbNavDa) breadcrumbNavDa.classList.add('hidden');
        return;
    }

    // Update HCI breadcrumb items
    const breadcrumbItems = breadcrumbNav.querySelectorAll('.breadcrumb-item');
    breadcrumbItems.forEach(item => {
        const stepId = item.dataset.step;
        const stepEl = document.getElementById(stepId);

        // Check if step is complete
        let isComplete = false;
        switch (stepId) {
            case 'step-1': isComplete = Boolean(state.scenario); break;
            case 'step-cloud': isComplete = Boolean(state.region); break;
            case 'step-local-region': isComplete = Boolean(state.localInstanceRegion); break;
            case 'step-2': isComplete = Boolean(state.scale); break;
            case 'step-3': isComplete = Boolean(state.nodes); break;
            case 'step-11': isComplete = Boolean(state.infraCidr && state.infra); break;
            case 'step-13': isComplete = Boolean(state.activeDirectory); break;
            case 'step-14': isComplete = Boolean(state.securityConfiguration); break;
        }

        item.classList.toggle('completed', isComplete);
        item.classList.toggle('active', stepEl && isElementInViewport(stepEl));
    });

    // Update disaggregated breadcrumb items
    if (breadcrumbNavDa) {
        const daItems = breadcrumbNavDa.querySelectorAll('.breadcrumb-item');
        daItems.forEach(item => {
            const stepId = item.dataset.step;
            const stepEl = document.getElementById(stepId);

            let isComplete = false;
            switch (stepId) {
                case 'step-1': isComplete = Boolean(state.scenario); break;
                case 'step-da1': isComplete = Boolean(state.disaggStorageType); break;
                case 'step-da2': isComplete = (state.disaggStorageType === 'fc_san') || (state.disaggBackupEnabled !== undefined && state.disaggBackupEnabled !== null); break;
                case 'step-da3': isComplete = Boolean(state.disaggRackCount && state.disaggNodesPerRack) && !isUnsupportedDisconnectedDisaggTotal(); break;
                case 'step-da4': isComplete = Boolean(state.disaggVlanConfigConfirmed); break;
                case 'step-da5': isComplete = Boolean(state.disaggOverridesConfirmed); break;
                case 'step-da6': isComplete = Boolean(state.disaggIpConfigConfirmed); break;
                case 'step-da7': isComplete = Boolean(state.disaggOverridesConfirmed); break;
                case 'step-da8': isComplete = Boolean(state.disaggPortConfigConfirmed) && !iscsiPlanError(); break;
            }

            item.classList.toggle('completed', isComplete);
            item.classList.toggle('active', stepEl && isElementInViewport(stepEl));
        });
    }
}

function isElementInViewport(el) {
    const rect = el.getBoundingClientRect();
    return rect.top >= 0 && rect.top < window.innerHeight / 2;
}

// Update breadcrumbs on scroll with cleanup support
let scrollTimeout;
let scrollHandler;

if (scrollHandler) {
    window.removeEventListener('scroll', scrollHandler);
}

const scrollHandlerFn = () => {
    clearTimeout(scrollTimeout);
    scrollTimeout = setTimeout(updateBreadcrumbs, 100);
};

window.addEventListener('scroll', scrollHandlerFn);

// ============================================
// KEYBOARD SHORTCUTS
// ============================================

function initKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
        // Skip shortcuts when user is typing in input fields (except Escape)
        const activeTag = document.activeElement?.tagName;
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag) && e.key !== 'Escape') {
            return;
        }

        // Escape to close modals - use specific classes for safety
        if (e.key === 'Escape') {
            const importModal = document.getElementById('designer-import-modal');
            if (importModal && importModal.style.display !== 'none') {
                closeDesignerImportModal();
                return;
            }
            const modals = document.querySelectorAll('.preview-modal, [data-close-on-escape="true"]');
            modals.forEach(m => m.remove());
        }

        // Alt+R for generate report
        if (e.altKey && e.key === 'r') {
            e.preventDefault();
            const reportBtn = document.getElementById('generate-report-btn');
            if (reportBtn && !reportBtn.disabled) {
                generateReport();
            }
        }

        // Alt+E for export
        if (e.altKey && e.key === 'e') {
            e.preventDefault();
            exportConfiguration();
        }

        // Alt+I for import
        if (e.altKey && e.key === 'i') {
            e.preventDefault();
            importConfiguration();
        }

        // Alt+S for start over (with confirmation)
        if (e.altKey && e.key === 's') {
            e.preventDefault();
            requestDesignerReset();
        }

        // Alt+? for shortcuts help
        if (e.altKey && e.key === '?') {
            e.preventDefault();
            showShortcutsHelp();
        }

        // Number keys 1-8 to navigate breadcrumbs (when Alt held)
        if (e.altKey && e.key >= '1' && e.key <= '8') {
            e.preventDefault();
            const stepMap = ['step-1', 'step-cloud', 'step-local-region', 'step-2', 'step-3', 'step-11', 'step-13', 'step-14'];
            const stepId = stepMap[parseInt(e.key) - 1];
            if (stepId) navigateToStep(stepId);
        }
    });
}

function showShortcutsHelp() {
    const overlay = document.createElement('div');
    overlay.className = 'preview-modal';
    overlay.innerHTML = `
        <div class="preview-content" style="max-width: 500px;">
            <div class="preview-header">
                <h2>⌨️ Keyboard Shortcuts</h2>
                <button class="preview-close" data-action="close-modal">&times;</button>
            </div>
            <div class="preview-body">
                <div style="display: grid; gap: 12px;">
                    <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--glass-border);">
                        <span>Generate Report</span>
                        <span><kbd class="kbd">Alt</kbd> + <kbd class="kbd">R</kbd></span>
                    </div>
                    <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--glass-border);">
                        <span>Export Configuration</span>
                        <span><kbd class="kbd">Alt</kbd> + <kbd class="kbd">E</kbd></span>
                    </div>
                    <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--glass-border);">
                        <span>Import Configuration</span>
                        <span><kbd class="kbd">Alt</kbd> + <kbd class="kbd">I</kbd></span>
                    </div>
                    <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--glass-border);">
                        <span>Start Over</span>
                        <span><kbd class="kbd">Alt</kbd> + <kbd class="kbd">S</kbd></span>
                    </div>
                    <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--glass-border);">
                        <span>Navigate to Step (1-8)</span>
                        <span><kbd class="kbd">Alt</kbd> + <kbd class="kbd">1-8</kbd></span>
                    </div>
                    <div style="display: flex; justify-content: space-between; padding: 8px 0;">
                        <span>Close Modal / Cancel</span>
                        <span><kbd class="kbd">Esc</kbd></span>
                    </div>
                </div>
            </div>
        </div>
    `;

    // Event delegation for close button
    overlay.querySelector('[data-action="close-modal"]').addEventListener('click', () => overlay.remove());

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.remove();
    });
    document.body.appendChild(overlay);
}

// ============================================
// PDF EXPORT
// ============================================

function buildPrintableConfigurationHtml(readiness) {
    const getDisplayName = (key, value) => {
        const displayNames = {
            scenario: { connected: 'Connected', disconnected: 'Disconnected', m365local: 'Microsoft 365 Local', rackscale: 'Multi-Rack' },
            architecture: { hyperconverged: 'Hyperconverged', disaggregated: 'Disaggregated' },
            region: { azure_commercial: 'Azure Commercial', azure_government: 'Azure Government', azure_china: 'Azure China' },
            scale: { medium: 'Hyperconverged', rack_aware: 'Rack-Aware Cluster (Hyperconverged)' },
            storage: { switched: 'Switched Storage', switchless: 'Switchless Storage' },
            witnessType: { cloud: 'Cloud Witness', fileshare: 'File Share Witness', none: 'No Witness' },
            ip: { static: 'Static IP', dhcp: 'DHCP' },
            outbound: { direct: 'Direct Internet', proxy: 'Corporate Proxy' },
            arc: { enabled: 'Arc Gateway Enabled', disabled: 'Arc Gateway Disabled' },
            activeDirectory: { azure_ad: 'Active Directory', local_identity: 'Local Identity (AD-Less)' },
            securityConfiguration: { recommended: 'Recommended Security', customized: 'Customized Security' }
        };
        // For disconnected scenario, include the outbound connectivity type
        if (key === 'scenario' && value === 'disconnected') {
            if (state.outbound === 'limited') return 'Disconnected (Limited Connectivity)';
            if (state.outbound === 'air_gapped') return 'Disconnected (Air Gapped)';
            return 'Disconnected';
        }
        if (displayNames[key] && displayNames[key][value]) return displayNames[key][value];
        return value || 'Not configured';
    };
    const printable = value => escapeHtml(value == null ? '' : value);

    const html = `
<!DOCTYPE html>
<html>
<head>
    <title>Odin for Azure Local - Configuration Summary</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Segoe UI', Arial, sans-serif; padding: 40px; color: #333; line-height: 1.6; }
        .header { text-align: center; margin-bottom: 40px; padding-bottom: 20px; border-bottom: 2px solid #0078d4; }
        .header h1 { color: #0078d4; font-size: 28px; margin-bottom: 8px; }
        .header p { color: #666; font-size: 14px; }
        .section { margin-bottom: 30px; }
        .section-title { font-size: 16px; font-weight: 600; color: #0078d4; margin-bottom: 16px; padding-bottom: 8px; border-bottom: 1px solid #e0e0e0; }
        .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
        .item { background: #f8f9fa; padding: 12px; border-radius: 6px; border: 1px solid #e0e0e0; }
        .item-label { font-size: 12px; color: #666; margin-bottom: 4px; }
        .item-value { font-size: 14px; color: #333; font-weight: 500; }
        .missing { color: #dc3545; font-style: italic; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { padding: 10px; text-align: left; border-bottom: 1px solid #e0e0e0; }
        th { background: #f0f7ff; color: #0078d4; font-weight: 600; }
        .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e0e0e0; text-align: center; color: #999; font-size: 12px; }
        .status { padding: 8px 16px; border-radius: 20px; display: inline-block; margin-top: 20px; }
        .status.ready { background: #d4edda; color: #155724; }
        .status.incomplete { background: #fff3cd; color: #856404; }
        @media print { body { padding: 20px; } }
    </style>
</head>
<body>
    <div class="header">
        <h1>Odin for Azure Local</h1>
        <p>Configuration Summary - Generated ${new Date().toLocaleString()}</p>
        <div class="status ${readiness.ready ? 'ready' : 'incomplete'}">
            ${readiness.ready ? '✓ Configuration Complete' : `⚠ ${readiness.missing.length} items need attention`}
        </div>
    </div>

    <div class="section">
        <div class="section-title">🏢 Deployment Configuration</div>
        <div class="grid">
            <div class="item"><div class="item-label">Deployment Type</div><div class="item-value">${printable(getDisplayName('scenario', state.scenario))}</div></div>
            ${state.scenario === 'disconnected' && state.clusterRole ? `
            <div class="item"><div class="item-label">Cluster Role</div><div class="item-value">${state.clusterRole === 'management' ? 'Management Cluster' : 'Workload Cluster'}</div></div>
            <div class="item"><div class="item-label">Autonomous Cloud FQDN</div><div class="item-value">${printable(state.autonomousCloudFqdn || 'Not configured')}</div></div>
            ` : `
            <div class="item"><div class="item-label">Azure Cloud</div><div class="item-value">${printable(getDisplayName('region', state.region))}</div></div>
            <div class="item"><div class="item-label">Azure Region</div><div class="item-value">${printable(String(state.localInstanceRegion || 'Not configured').replace(/_/g, ' '))}</div></div>
            `}
            <div class="item"><div class="item-label">Scale</div><div class="item-value">${printable(getDisplayName('scale', state.scale))}</div></div>
        </div>
    </div>

    <div class="section">
        <div class="section-title">🖥️ Cluster Configuration</div>
        <div class="grid">
            <div class="item"><div class="item-label">Node Count</div><div class="item-value">${printable(state.nodes || 'Not configured')}</div></div>
            <div class="item"><div class="item-label">Witness Type</div><div class="item-value">${printable(getDisplayName('witnessType', state.witnessType))}</div></div>
            <div class="item"><div class="item-label">Ports per Node</div><div class="item-value">${printable(state.ports || 'Not configured')}</div></div>
            <div class="item"><div class="item-label">Storage Connectivity</div><div class="item-value">${printable(getDisplayName('storage', state.storage))}</div></div>
        </div>
    </div>

    <div class="section">
        <div class="section-title">🌐 Network Configuration</div>
        <div class="grid">
            <div class="item"><div class="item-label">IP Assignment</div><div class="item-value">${printable(getDisplayName('ip', state.ip))}</div></div>
            <div class="item"><div class="item-label">Infrastructure CIDR</div><div class="item-value">${printable(state.infraCidr || 'Not configured')}</div></div>
            <div class="item"><div class="item-label">Default Gateway</div><div class="item-value">${printable(state.infraGateway || 'Not configured')}</div></div>
            <div class="item"><div class="item-label">Infrastructure VLAN</div><div class="item-value">${printable(state.infraVlan === 'custom' ? state.infraVlanId : (state.infraVlan || 'Not configured'))}</div></div>
            <div class="item"><div class="item-label">Outbound Connectivity</div><div class="item-value">${printable(getDisplayName('outbound', state.outbound))}</div></div>
            <div class="item"><div class="item-label">Arc Gateway</div><div class="item-value">${printable(getDisplayName('arc', state.arc))}</div></div>
        </div>
    </div>

    <div class="section">
        <div class="section-title">🔐 Identity & Security</div>
        <div class="grid">
            <div class="item"><div class="item-label">Identity Provider</div><div class="item-value">${printable(getDisplayName('activeDirectory', state.activeDirectory))}</div></div>
            <div class="item"><div class="item-label">AD Domain</div><div class="item-value">${printable(state.adDomain || 'Not configured')}</div></div>
            <div class="item"><div class="item-label">DNS Servers</div><div class="item-value">${printable(Array.isArray(state.dnsServers) ? state.dnsServers.join(', ') : 'Not configured')}</div></div>
            <div class="item"><div class="item-label">Security Configuration</div><div class="item-value">${printable(getDisplayName('securityConfiguration', state.securityConfiguration))}</div></div>
        </div>
    </div>

    ${Array.isArray(state.nodeSettings) && state.nodeSettings.length > 0 ? `
    <div class="section">
        <div class="section-title">📝 Node Settings</div>
        <table>
            <thead>
                <tr><th>Node</th><th>Name</th><th>IP Address</th></tr>
            </thead>
            <tbody>
                ${state.nodeSettings.map((node, i) => {
        const escName = printable(node && node.name ? node.name : 'Not set');
        const escIp = printable(node && node.ipCidr ? node.ipCidr : 'Not set');
        return `<tr><td>${i + 1}</td><td>${escName}</td><td>${escIp}</td></tr>`;
    }).join('')}
            </tbody>
        </table>
    </div>
    ` : ''}

    ${!readiness.ready ? `
    <div class="section">
        <div class="section-title" style="color: #dc3545;">⚠️ Missing Configuration</div>
        <ul style="padding-left: 20px;">
            ${readiness.missing.map(item => item.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')).map(item => `<li>${item}</li>`).join('')}
        </ul>
    </div>
    ` : ''}

    <div class="footer">
        <p>Generated by Odin for Azure Local v${WIZARD_VERSION}</p>
        <p>This document is for planning purposes only.</p>
    </div>
</body>
</html>
    `;

    return html;
}

function exportToPDF() {
    const readiness = getReportReadiness();

    // Generate a printable HTML document
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
        showToast('Pop-up blocked. Please allow pop-ups for PDF export.', 'error');
        return;
    }

    const html = buildPrintableConfigurationHtml(readiness);

    printWindow.document.write(html);
    printWindow.document.close();

    // Wait for content to load then trigger print
    printWindow.onload = () => {
        setTimeout(() => {
            printWindow.print();
        }, 500);
    };

    showToast('PDF export opened in new window. Use Print to save as PDF.', 'success');
}

// ============================================
// ONBOARDING TUTORIAL
// ============================================

const onboardingSteps = [
    {
        icon: '<img src="images/odin-logo.png" alt="ODIN Logo" style="width: 100px; height: 100px; object-fit: contain;">',
        isImage: true,
        title: 'Welcome to ODIN for Azure Local',
        description: 'Your intelligent guide for planning and configuring Azure Local deployments — from hardware sizing to deployment-ready ARM templates.',
        features: [
            { icon: '⚖️', title: 'Sizer', text: 'Calculate hardware requirements based on your workloads (AI workloads, VMs, AKS, AVD and more)' },
            { icon: '🧭', title: 'Designer', text: 'Step-by-step wizard for cluster configuration with intelligent defaults' },
            { icon: '🔌', title: 'Switch Config', text: 'Generate ToR switch configs and validate QoS for Cisco / Dell' },
            { icon: '📊', title: 'Reports & ARM', text: 'Generate deployment reports, rack diagrams, and ARM parameter files' }
        ]
    },
    {
        icon: '🔧',
        title: 'How It Works',
        description: 'Choose your starting point based on where you are in your planning process.',
        features: [
            { icon: '⚖️', title: 'Start with Sizer', text: 'Add workloads, review hardware recommendations, then transfer to Designer' },
            { icon: '🧭', title: 'Start with Designer', text: 'Configure deployment type, network, identity, and security settings' },
            { icon: '🏗️', title: 'Disaggregated', text: 'Use the Disaggregated Architecture wizard for external SAN with Clos fabric' },
            { icon: '📚', title: 'Knowledge', text: 'Explore outbound connectivity guides and architecture diagrams' }
        ]
    },
    {
        icon: '⌨️',
        title: 'Pro Tips',
        description: 'Make the most of ODIN with these helpful features.',
        features: [
            { icon: '📋', title: 'Templates', text: 'Load pre-configured templates for common scenarios (incl. disaggregated)' },
            { icon: '🔄', title: 'Import/Export', text: 'Save and share configurations as JSON files' },
            { icon: '🎨', title: 'Customization', text: 'Adjust font size and toggle dark/light theme' },
            { icon: '💾', title: 'Auto-Save', text: 'Progress is automatically saved — resume anytime from where you left off' }
        ]
    }
];

let currentOnboardingStep = 0;

function showOnboarding() {
    if (!document.getElementById('designer-onboarding-overlay')) {
        designerOnboardingPreviousFocus = document.activeElement;
    }
    currentOnboardingStep = 0;
    renderOnboardingStep();
}

function renderOnboardingStep() {
    const step = onboardingSteps[currentOnboardingStep];

    // Remove existing overlay if any
    document.getElementById('designer-onboarding-overlay')?.remove();

    const overlay = document.createElement('div');
    overlay.id = 'designer-onboarding-overlay';
    overlay.className = 'onboarding-overlay';
    overlay.innerHTML = `
        <div class="onboarding-card">
            <div class="onboarding-icon${step.isImage ? ' onboarding-icon-image' : ''}">${step.icon}</div>
            <h2 class="onboarding-title">${step.title}</h2>
            <p class="onboarding-description">${step.description}</p>

            <div class="onboarding-features">
                ${step.features.map(f => `
                    <div class="onboarding-feature">
                        <span class="onboarding-feature-icon">${f.icon}</span>
                        <div class="onboarding-feature-text">
                            <strong>${f.title}</strong>
                            ${f.text}
                        </div>
                    </div>
                `).join('')}
            </div>

            <div class="onboarding-progress">
                ${onboardingSteps.map((_, i) => `<div class="onboarding-dot ${i === currentOnboardingStep ? 'active' : ''}"></div>`).join('')}
            </div>

            <div class="onboarding-buttons">
                <button class="onboarding-btn onboarding-btn-secondary" data-action="skip">Skip</button>
                <button class="onboarding-btn onboarding-btn-primary" data-action="next">
                    ${currentOnboardingStep === onboardingSteps.length - 1 ? 'Get Started' : 'Next'}
                </button>
            </div>
        </div>
    `;

    // Use event delegation instead of inline onclick handlers
    overlay.querySelector('[data-action="skip"]').addEventListener('click', skipOnboarding);
    overlay.querySelector('[data-action="next"]').addEventListener('click', () => {
        if (currentOnboardingStep === onboardingSteps.length - 1) {
            finishOnboarding();
        } else {
            nextOnboardingStep();
        }
    });

    mountDesignerOnboarding(overlay, skipOnboarding);
}

function nextOnboardingStep() {
    currentOnboardingStep++;
    if (currentOnboardingStep < onboardingSteps.length) {
        renderOnboardingStep();
    } else {
        finishOnboarding();
    }
}

function skipOnboarding() {
    localStorage.setItem('odin_onboarding_v0_20_06', 'true');
    dismissDesignerOnboarding();
}

function finishOnboarding() {
    skipOnboarding();
    showToast('Welcome! Start by selecting a Deployment Type.', 'success', 4000);
}

// ============================================
// COLLAPSIBLE SECTIONS
// ============================================

function toggleStepCollapse(stepId) {
    const step = document.getElementById(stepId);
    if (step && step.classList.contains('collapsible')) {
        step.classList.toggle('collapsed');
    }
}

// Note: Breadcrumbs are updated via scroll listener and updateUI() call in main code

// ============================================
// DRAG & DROP ADAPTER MAPPING
// ============================================

function initializeAdapterMapping() {
    if (!state.adapterMapping) {
        state.adapterMapping = {};
    }
    if (typeof state.adapterMappingConfirmed === 'undefined') {
        state.adapterMappingConfirmed = false;
    }
    if (!state.adapterMappingSelection) {
        state.adapterMappingSelection = null;
    }
}

function getIntentZonesForIntent(intent) {
    // Returns the available zones for a given intent type
    // Minimum adapters: 2 for standard scenarios
    const zones = [];
    const minStandard = 2;

    if (intent === 'all_traffic') {
        zones.push({
            key: 'all',
            title: 'Group All Traffic',
            titleClass: '',
            description: 'Management, Compute, and Storage traffic share these adapters.',
            badge: 'Min 2 Adapters (RDMA)',
            badgeClass: 'rdma-required',
            minAdapters: minStandard,
            requiresRdma: true
        });
    } else if (intent === 'mgmt_compute') {
        zones.push({
            key: 'mgmt_compute',
            title: 'Management + Compute',
            titleClass: 'mgmt',
            description: 'Shared traffic for management and compute workloads.',
            badge: 'Min 2 Adapters',
            badgeClass: 'required',
            minAdapters: minStandard,
            requiresRdma: false
        });
        // Storage zone is available for all node counts (including single-node)
        zones.push({
            key: 'storage',
            title: 'Storage',
            titleClass: 'storage',
            description: 'Dedicated storage traffic (SMB Direct).',
            badge: 'Min 2 Adapters (RDMA)',
            badgeClass: 'rdma-required',
            minAdapters: minStandard,
            requiresRdma: true
        });
    } else if (intent === 'compute_storage') {
        zones.push({
            key: 'mgmt',
            title: 'Management',
            titleClass: 'mgmt',
            description: 'Dedicated management traffic.',
            badge: 'Min 2 Adapters',
            badgeClass: 'required',
            minAdapters: minStandard,
            requiresRdma: false
        });
        zones.push({
            key: 'compute_storage',
            title: 'Compute + Storage',
            titleClass: 'storage',
            description: 'Shared compute and storage traffic.',
            badge: 'Min 2 Adapters (RDMA)',
            badgeClass: 'rdma-required',
            minAdapters: minStandard,
            requiresRdma: true
        });
    } else if (intent === 'custom') {
        const portCount = parseInt(state.ports) || 0;
        const has8Ports = portCount >= 8;
        if (has8Ports) {
            // 8+ ports: Fixed structure — Mgmt+Compute (required), Compute 1 & 2 (optional), Storage (required)
            // Management, Compute+Storage, and Group All Traffic are NOT available
            zones.push({
                key: 'mgmt_compute',
                title: 'Management + Compute',
                titleClass: 'mgmt',
                description: 'Shared management and compute.',
                badge: 'Min 2 Adapters',
                badgeClass: 'required',
                minAdapters: minStandard,
                requiresRdma: false
            });
            zones.push({
                key: 'compute_1',
                title: 'Compute 1',
                titleClass: 'compute',
                description: 'First compute traffic intent.',
                badge: 'Optional',
                badgeClass: 'optional',
                minAdapters: 0,
                requiresRdma: false
            });
            zones.push({
                key: 'compute_2',
                title: 'Compute 2',
                titleClass: 'compute',
                description: 'Second compute traffic intent.',
                badge: 'Optional',
                badgeClass: 'optional',
                minAdapters: 0,
                requiresRdma: false
            });
            zones.push({
                key: 'storage',
                title: 'Storage',
                titleClass: 'storage',
                description: 'Storage traffic (SMB Direct).',
                badge: 'Min 2 Adapters (RDMA)',
                badgeClass: 'rdma-required',
                minAdapters: minStandard,
                requiresRdma: true
            });
        } else {
            // < 8 ports: All zones available, all optional
            zones.push({
                key: 'mgmt',
                title: 'Management',
                titleClass: 'mgmt',
                description: 'Management traffic only.',
                badge: 'Optional',
                badgeClass: 'optional',
                minAdapters: 0,
                requiresRdma: false
            });
            zones.push({
                key: 'compute',
                title: 'Compute',
                titleClass: 'compute',
                description: 'Compute traffic only.',
                badge: 'Optional',
                badgeClass: 'optional',
                minAdapters: 0,
                requiresRdma: false
            });
            // Storage zone is available for all node counts (including single-node)
            zones.push({
                key: 'storage',
                title: 'Storage',
                titleClass: 'storage',
                description: 'Storage traffic (SMB Direct).',
                badge: 'RDMA Required',
                badgeClass: 'rdma-required',
                minAdapters: 0,
                requiresRdma: true
            });
            zones.push({
                key: 'mgmt_compute',
                title: 'Management + Compute',
                titleClass: 'mgmt',
                description: 'Shared management and compute.',
                badge: 'Optional',
                badgeClass: 'optional',
                minAdapters: 0,
                requiresRdma: false
            });
            // Compute + Storage zone is available for all node counts (including single-node)
            zones.push({
                key: 'compute_storage',
                title: 'Compute + Storage',
                titleClass: 'storage',
                description: 'Shared compute and storage.',
                badge: 'RDMA Required',
                badgeClass: 'rdma-required',
                minAdapters: 0,
                requiresRdma: true
            });
            // Group All Traffic zone
            zones.push({
                key: 'all',
                title: 'Group All Traffic',
                titleClass: '',
                description: 'All traffic types combined.',
                badge: 'RDMA Required',
                badgeClass: 'rdma-required',
                minAdapters: 0,
                requiresRdma: true
            });
        }
    }

    return zones;
}

function getDefaultAdapterMapping(intent, portCount) {
    // Returns a default adapter mapping based on intent type
    const mapping = {};
    const cfg = Array.isArray(state.portConfig) ? state.portConfig : [];

    // Find RDMA-capable ports
    const rdmaPorts = [];
    const nonRdmaPorts = [];
    for (let i = 1; i <= portCount; i++) {
        const pc = cfg[i - 1];
        if (pc && pc.rdma === true) {
            rdmaPorts.push(i);
        } else {
            nonRdmaPorts.push(i);
        }
    }

    if (intent === 'all_traffic') {
        // All ports go to 'all' zone
        for (let i = 1; i <= portCount; i++) {
            mapping[i] = 'all';
        }
    } else if (intent === 'mgmt_compute') {
        // All node counts (including single-node): First 2 non-RDMA (or first 2 if all RDMA) go to mgmt_compute, rest to storage
        if (nonRdmaPorts.length >= 2) {
            mapping[nonRdmaPorts[0]] = 'mgmt_compute';
            mapping[nonRdmaPorts[1]] = 'mgmt_compute';
            for (let i = 1; i <= portCount; i++) {
                if (!mapping[i]) mapping[i] = 'storage';
            }
        } else {
            // All RDMA or insufficient non-RDMA
            if (portCount === 2) {
                mapping[1] = 'mgmt_compute';
                mapping[2] = 'storage';
            } else {
                mapping[1] = 'mgmt_compute';
                mapping[2] = 'mgmt_compute';
                for (let i = 3; i <= portCount; i++) {
                    mapping[i] = 'storage';
                }
            }
        }
    } else if (intent === 'compute_storage') {
        // First 2 ports to mgmt, rest to compute_storage
        mapping[1] = 'mgmt';
        if (portCount >= 2) mapping[2] = 'mgmt';
        for (let i = 3; i <= portCount; i++) {
            mapping[i] = 'compute_storage';
        }
    } else if (intent === 'custom') {
        const has8Ports = portCount >= 8;
        if (has8Ports) {
            // 8-port custom: Mgmt+Compute and Storage are mandatory
            // Default: first 2 non-RDMA (or first 2) → mgmt_compute, last 2 RDMA → storage, rest → pool
            if (nonRdmaPorts.length >= 2) {
                mapping[nonRdmaPorts[0]] = 'mgmt_compute';
                mapping[nonRdmaPorts[1]] = 'mgmt_compute';
            } else {
                mapping[1] = 'mgmt_compute';
                mapping[2] = 'mgmt_compute';
            }
            // Assign last 2 RDMA ports to storage (or last 2 ports if no RDMA distinction)
            const storageSource = rdmaPorts.length >= 2 ? rdmaPorts : [];
            if (storageSource.length >= 2) {
                mapping[storageSource[storageSource.length - 2]] = 'storage';
                mapping[storageSource[storageSource.length - 1]] = 'storage';
            } else {
                mapping[portCount - 1] = 'storage';
                mapping[portCount] = 'storage';
            }
            // Remaining ports go to pool
            for (let i = 1; i <= portCount; i++) {
                if (!mapping[i]) mapping[i] = 'pool';
            }
        } else {
            // All start in pool (unassigned)
            for (let i = 1; i <= portCount; i++) {
                mapping[i] = 'pool';
            }
        }
    }

    return mapping;
}

function renderAdapterMappingUi() {
    const container = document.getElementById('adapter-mapping-container');
    if (!container) return;

    const portCount = parseInt(state.ports) || 0;
    const intent = state.intent;

    if (!intent || portCount <= 0) {
        container.classList.add('hidden');
        container.classList.remove('visible');
        return;
    }

    initializeAdapterMapping();

    // Initialize default mapping if empty or intent changed
    if (!state.adapterMapping || Object.keys(state.adapterMapping).length === 0) {
        state.adapterMapping = getDefaultAdapterMapping(intent, portCount);
        state.adapterMappingConfirmed = false;
    }

    container.classList.remove('hidden');
    container.classList.add('visible');

    const confirmed = Boolean(state.adapterMappingConfirmed);
    container.classList.toggle('is-locked', confirmed);

    // Render pool (unassigned adapters)
    renderAdapterPool(portCount, confirmed);

    // Render intent zones
    renderIntentZones(intent, portCount, confirmed);

    // Update buttons and status
    updateAdapterMappingButtons(intent, portCount, confirmed);

    // Validate mapping
    validateAdapterMapping(intent, portCount);
}

function renderAdapterPool(portCount, confirmed) {
    const poolDrop = document.getElementById('adapter-pool-drop');
    if (!poolDrop) return;

    poolDrop.innerHTML = '';

    const poolAdapters = [];
    for (let i = 1; i <= portCount; i++) {
        if (state.adapterMapping[i] === 'pool' || !state.adapterMapping[i]) {
            poolAdapters.push(i);
        }
    }

    if (poolAdapters.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'adapter-empty';
        empty.textContent = 'All adapters assigned.';
        poolDrop.appendChild(empty);
    } else {
        poolAdapters.forEach(portId => {
            poolDrop.appendChild(buildAdapterPill(portId, confirmed));
        });
    }

    // Set drop handlers for pool
    setAdapterDropHandlers(poolDrop, 'pool', confirmed);
}

function renderIntentZones(intent, portCount, confirmed) {
    const zonesGrid = document.getElementById('intent-zones-grid');
    if (!zonesGrid) return;

    zonesGrid.innerHTML = '';

    const zones = getIntentZonesForIntent(intent);

    zones.forEach(zone => {
        const card = document.createElement('div');
        card.className = 'intent-zone-card';
        card.dataset.zone = zone.key;

        // Get adapters assigned to this zone
        const assignedAdapters = [];
        for (let i = 1; i <= portCount; i++) {
            if (state.adapterMapping[i] === zone.key) {
                assignedAdapters.push(i);
            }
        }

        // Check if zone requirements are met
        const meetsMin = assignedAdapters.length >= zone.minAdapters;
        const cfg = Array.isArray(state.portConfig) ? state.portConfig : [];
        const hasRdmaIssue = zone.requiresRdma && assignedAdapters.some(portId => {
            const pc = cfg[portId - 1];
            return !pc || pc.rdma !== true;
        });

        if (assignedAdapters.length > 0) {
            card.classList.add('has-adapters');
        }
        if (meetsMin && !hasRdmaIssue && assignedAdapters.length > 0) {
            card.classList.add('is-complete');
        }
        if (hasRdmaIssue) {
            card.classList.add('has-error');
        }

        card.innerHTML = `
            <div class="intent-zone-header">
                <span class="intent-zone-title ${zone.titleClass}">${zone.title}</span>
                <span class="intent-zone-badge ${zone.badgeClass}">${zone.badge}</span>
            </div>
            <div class="intent-zone-desc">${zone.description}</div>
            <div id="zone-drop-${zone.key}" class="intent-zone-drop" data-zone="${zone.key}" aria-label="${zone.title} drop zone"></div>
            ${zone.minAdapters > 0 ? `<div class="intent-zone-min ${meetsMin ? 'met' : 'not-met'}">
                ${meetsMin ? '' : '!'} Minimum: ${zone.minAdapters} adapter(s)
            </div>` : ''}
        `;

        zonesGrid.appendChild(card);

        // Populate the drop zone with assigned adapters
        const dropZone = card.querySelector(`#zone-drop-${zone.key}`);
        if (dropZone) {
            if (assignedAdapters.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'adapter-empty';
                empty.textContent = 'Drop adapters here';
                dropZone.appendChild(empty);
            } else {
                assignedAdapters.forEach(portId => {
                    dropZone.appendChild(buildAdapterPill(portId, confirmed));
                });
            }

            setAdapterDropHandlers(dropZone, zone.key, confirmed);
        }
    });
}

// Module-level flag to suppress click events fired by Safari after a drag-and-drop.
let _adapterDragActive = false;

function buildAdapterPill(portId, locked) {
    const cfg = Array.isArray(state.portConfig) ? state.portConfig : [];
    const pc = cfg[portId - 1];
    const isRdma = pc && pc.rdma === true;
    const rdmaMode = (pc && pc.rdmaMode) || 'Disabled';
    const displayName = getPortDisplayName(portId);

    const pill = document.createElement('div');
    pill.className = 'adapter-pill';
    pill.dataset.portId = String(portId);
    pill.draggable = !locked;
    pill.setAttribute('aria-grabbed', 'false');
    pill.setAttribute('role', 'button');
    pill.setAttribute('tabindex', '0');

    if (isRdma) {
        pill.classList.add('is-rdma');
    }

    const selectedId = state.adapterMappingSelection ? parseInt(String(state.adapterMappingSelection), 10) : NaN;
    if (!isNaN(selectedId) && selectedId === portId) {
        pill.classList.add('is-selected');
    }

    pill.innerHTML = `
        <svg class="adapter-pill-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path>
            <polyline points="13 2 13 9 20 9"></polyline>
        </svg>
        <span class="adapter-pill__id">${escapeHtml(displayName)}</span>
        <span class="adapter-pill-rdma">${isRdma ? rdmaMode : 'No RDMA'}</span>
    `;

    // Drag events
    pill.addEventListener('dragstart', (e) => {
        if (locked) return;
        _adapterDragActive = true;
        pill.setAttribute('aria-grabbed', 'true');
        pill.classList.add('is-dragging');
        e.dataTransfer.setData('text/plain', String(portId));
        e.dataTransfer.effectAllowed = 'move';
    });

    pill.addEventListener('dragend', () => {
        pill.setAttribute('aria-grabbed', 'false');
        pill.classList.remove('is-dragging');
        // Delay clearing the flag so any spurious click event fired by Safari
        // after a drag-and-drop is suppressed.
        setTimeout(() => { _adapterDragActive = false; }, 100);
    });

    // Click-to-select fallback (suppressed during/after drag to avoid Safari swap bug)
    pill.addEventListener('click', (e) => {
        if (locked || _adapterDragActive) return;
        handleAdapterClick(portId);
    });

    // Touch-to-select fallback for mobile Safari and touch devices
    pill.addEventListener('touchend', (e) => {
        if (locked || _adapterDragActive) return;
        // Only handle single taps (not multi-touch or scroll gestures)
        if (e.changedTouches && e.changedTouches.length === 1) {
            e.preventDefault();
            handleAdapterClick(portId);
        }
    });

    pill.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (!locked) handleAdapterClick(portId);
        }
    });

    return pill;
}

function handleAdapterClick(portId) {
    const selectedRaw = state.adapterMappingSelection;
    const selected = selectedRaw ? parseInt(String(selectedRaw), 10) : NaN;

    if (isNaN(selected)) {
        // Select this adapter
        state.adapterMappingSelection = String(portId);
    } else if (selected === portId) {
        // Deselect
        state.adapterMappingSelection = null;
    } else {
        // Different adapter selected - swap them
        const currentZoneA = state.adapterMapping[selected] || 'pool';
        const currentZoneB = state.adapterMapping[portId] || 'pool';

        state.adapterMapping[selected] = currentZoneB;
        state.adapterMapping[portId] = currentZoneA;
        state.adapterMappingSelection = null;
        state.adapterMappingConfirmed = false;
    }

    renderAdapterMappingUi();
}

function setAdapterDropHandlers(dropZone, targetZone, locked) {
    if (!dropZone || (dropZone.dataset && dropZone.dataset.dndBound === '1')) return;
    if (dropZone.dataset) dropZone.dataset.dndBound = '1';

    dropZone.addEventListener('dragover', (e) => {
        if (locked) return;
        e.preventDefault();
        dropZone.classList.add('is-over');
        try { e.dataTransfer.dropEffect = 'move'; } catch (err) { /* ignore */ }
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('is-over');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('is-over');

        if (locked) return;

        try {
            const portId = parseInt(e.dataTransfer.getData('text/plain'), 10);
            if (isNaN(portId)) return;

            const currentZone = state.adapterMapping[portId] || 'pool';
            if (currentZone === targetZone) return;

            // Move adapter to target zone
            state.adapterMapping[portId] = targetZone;
            state.adapterMappingConfirmed = false;
            state.adapterMappingSelection = null;

            renderAdapterMappingUi();
        } catch (err) {
            console.error('Adapter drop error:', err);
        }
    });

    // Click handler for zone (for click-to-move fallback)
    dropZone.addEventListener('click', (e) => {
        if (locked) return;
        if (e.target.closest('.adapter-pill')) return; // Don't trigger if clicking on pill

        const selected = state.adapterMappingSelection;
        if (!selected) return;

        const portId = parseInt(selected, 10);
        const currentZone = state.adapterMapping[portId] || 'pool';

        if (currentZone !== targetZone) {
            state.adapterMapping[portId] = targetZone;
            state.adapterMappingConfirmed = false;
        }

        state.adapterMappingSelection = null;
        renderAdapterMappingUi();
    });
}

const CONFIRM_BTN_CHECKMARK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>';
const CONFIRM_BTN_PENCIL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>';

function updateAdapterMappingButtons(intent, portCount, confirmed) {
    const confirmBtn = document.getElementById('adapter-mapping-confirm-btn');
    const resetBtn = document.getElementById('adapter-mapping-reset-btn');
    const statusEl = document.getElementById('adapter-mapping-status');

    if (confirmBtn) {
        if (confirmed) {
            confirmBtn.innerHTML = CONFIRM_BTN_PENCIL + 'Edit Adapter Mapping';
            confirmBtn.classList.add('is-confirmed');
        } else {
            confirmBtn.innerHTML = CONFIRM_BTN_CHECKMARK + 'Confirm Adapter Mapping';
            confirmBtn.classList.remove('is-confirmed');
        }

        // Enable/disable based on validation
        const validation = getAdapterMappingValidation(intent, portCount);
        confirmBtn.disabled = !validation.isValid && !confirmed;
    }

    if (resetBtn) {
        resetBtn.disabled = confirmed;
    }

    if (statusEl) {
        statusEl.textContent = confirmed ? 'Mapping confirmed.' : 'Drag adapters to assign them to intents.';
    }
}

function getAdapterMappingValidation(intent, portCount) {
    const errors = [];
    const zones = getIntentZonesForIntent(intent);
    const cfg = Array.isArray(state.portConfig) ? state.portConfig : [];

    zones.forEach(zone => {
        const assignedAdapters = [];
        for (let i = 1; i <= portCount; i++) {
            if (state.adapterMapping[i] === zone.key) {
                assignedAdapters.push(i);
            }
        }

        // Check minimum adapters
        if (assignedAdapters.length < zone.minAdapters) {
            errors.push(`${zone.title} requires at least ${zone.minAdapters} adapter(s).`);
        }

        // Check RDMA requirement
        if (zone.requiresRdma && assignedAdapters.length > 0) {
            const nonRdmaAdapters = assignedAdapters.filter(portId => {
                const pc = cfg[portId - 1];
                return !pc || pc.rdma !== true;
            });

            if (nonRdmaAdapters.length > 0) {
                errors.push(`${zone.title}: Ports ${nonRdmaAdapters.join(', ')} are not RDMA-capable.`);
            }
        }
    });

    // Check for unassigned adapters (except for custom intent)
    if (intent !== 'custom') {
        const unassigned = [];
        for (let i = 1; i <= portCount; i++) {
            if (!state.adapterMapping[i] || state.adapterMapping[i] === 'pool') {
                unassigned.push(i);
            }
        }
        if (unassigned.length > 0) {
            errors.push(`Unassigned adapters: Ports ${unassigned.join(', ')}`);
        }
    }

    return {
        isValid: errors.length === 0,
        errors: errors
    };
}

function validateAdapterMapping(intent, portCount) {
    const validationEl = document.getElementById('adapter-mapping-validation');
    if (!validationEl) return;

    const validation = getAdapterMappingValidation(intent, portCount);

    if (validation.isValid) {
        validationEl.classList.add('hidden');
        validationEl.classList.remove('visible');
    } else {
        validationEl.innerHTML = `<strong>Validation Issues:</strong><ul style="margin: 0.5rem 0 0 1rem; padding: 0;">
            ${validation.errors.map(e => `<li>${e}</li>`).join('')}
        </ul>`;
        validationEl.classList.remove('hidden');
        validationEl.classList.add('visible');
    }
}

function confirmAdapterMapping() {
    const portCount = parseInt(state.ports) || 0;
    const intent = state.intent;

    if (state.adapterMappingConfirmed) {
        // Toggle to edit mode
        state.adapterMappingConfirmed = false;
    } else {
        // Validate before confirming
        const validation = getAdapterMappingValidation(intent, portCount);
        if (!validation.isValid) {
            return;
        }

        state.adapterMappingConfirmed = true;

        // Sync with customIntents for backward compatibility
        syncAdapterMappingToCustomIntents();
    }

    renderAdapterMappingUi();
    updateUI();
}

function resetAdapterMapping() {
    const portCount = parseInt(state.ports) || 0;
    const intent = state.intent;

    state.adapterMapping = getDefaultAdapterMapping(intent, portCount);
    state.adapterMappingConfirmed = false;
    state.adapterMappingSelection = null;

    renderAdapterMappingUi();
}

function renderHciHostNetworkingPreview() {
    const container = document.getElementById('hci-nic-layout-diagram');
    if (!container) return;
    container.innerHTML = '';

    const portCount = parseInt(state.ports) || 0;
    if (portCount <= 0) return;

    function colorRgb(hex) {
        return parseInt(hex.slice(1, 3), 16) + ',' + parseInt(hex.slice(3, 5), 16) + ',' + parseInt(hex.slice(5, 7), 16);
    }

    const isSwitchless = state.storage === 'switchless';
    const nodeCount = parseInt(state.nodes) || 1;

    // For switchless 2-4 node, render multi-node switchless diagram
    if (isSwitchless && nodeCount >= 2 && nodeCount <= 4) {
        renderHciSwitchlessPreview(container, portCount, nodeCount);
        return;
    }

    // --- Switched / single-node ---
    // Show up to 2 nodes for multi-node switched scenarios (like the report)
    const displayNodes = (nodeCount > 1) ? Math.min(2, nodeCount) : 1;

    const zoneColorMap = {
        'mgmt_compute': '#3b82f6', 'mgmt': '#3b82f6',
        'compute': '#22c55e', 'compute_1': '#22c55e', 'compute_2': '#10b981',
        'storage': '#8b5cf6', 'compute_storage': '#8b5cf6', 'all': '#3b82f6'
    };
    const zoneLabelMap = {
        'mgmt_compute': 'Mgmt + Compute', 'mgmt': 'Management',
        'compute': 'Compute', 'compute_1': 'Compute 1', 'compute_2': 'Compute 2',
        'storage': 'Storage', 'compute_storage': 'Compute + Storage', 'all': 'All Traffic'
    };

    const groups = getIntentNicGroups(state.intent, portCount);
    if (groups.length === 0) return;

    const nicGroups = [];
    for (let gi = 0; gi < groups.length; gi++) {
        const g = groups[gi];
        const baseKey = String(g.key || '').startsWith('custom_') ? String(g.key).substring('custom_'.length) : String(g.key || '');
        const color = zoneColorMap[baseKey] || '#3b82f6';
        const label = zoneLabelMap[baseKey] || g.label;
        const nics = [];
        for (let ni = 0; ni < g.nics.length; ni++) {
            const portIdx = g.nics[ni];
            const portName = getPortDisplayName(portIdx);
            const speed = (state.portConfig && state.portConfig[portIdx - 1] && state.portConfig[portIdx - 1].speed) || '25GbE';
            nics.push({ name: portName, speed: speed, leaf: (ni % 2 === 0) ? 'A' : 'B' });
        }
        const hasVnic = (baseKey === 'mgmt_compute' || baseKey === 'mgmt' || baseKey === 'all');
        let vnicAbove = null;
        if (hasVnic) {
            const vlanLabel = (state.infraVlan === 'custom' && state.infraVlanId) ? ('VLAN ' + state.infraVlanId) : 'Default VLAN';
            vnicAbove = { name: 'Mgmt vNIC', vlan: vlanLabel };
        }
        let vlanBelow = null;
        if (baseKey === 'storage' || baseKey === 'all') {
            const ov = state.intentOverrides && state.intentOverrides[g.key];
            if (ov) {
                const vlans = [];
                for (let vi = 1; vi <= 4; vi++) {
                    const vk = 'storageNetwork' + vi + 'VlanId';
                    if (ov[vk]) vlans.push('VLAN ' + ov[vk]);
                }
                if (vlans.length > 0) vlanBelow = vlans.join(' / ');
            }
        }
        nicGroups.push({ label: label, color: color, nics: nics, vnicAbove: vnicAbove, vlanBelow: vlanBelow });
    }
    if (nicGroups.length === 0) return;

    const adapterW = 62, adapterH = 38, adapterGap = 10, groupGap = 18;
    const mgmtVnicAreaH = 48;
    const switchH = 50, switchW = 160, switchGap = 70;

    function rowWidth(grps) {
        let w = 0;
        for (let i = 0; i < grps.length; i++) {
            w += grps[i].nics.length * adapterW + (grps[i].nics.length - 1) * adapterGap;
            if (i < grps.length - 1) w += groupGap;
        }
        return w;
    }

    const nicRowW = rowWidth(nicGroups);
    const nodeW = Math.max(440, nicRowW + 60);
    const nodeH = 225 + mgmtVnicAreaH;
    const marginX = 50, marginTop = 90, marginBottom = 60;
    const nodeGapX = 40;

    const isSwitched = state.storage === 'switched' || state.nodes === '1';
    const torCount = (state.torSwitchCount === 'single') ? 1 : 2;
    const showToR = isSwitched && !!state.torSwitchCount;

    const switchAreaH = showToR ? (switchH + 90) : 0;
    const totalSwitchW = torCount === 2 ? (2 * switchW + switchGap) : switchW;
    const allNodesW = displayNodes * nodeW + (displayNodes - 1) * nodeGapX;
    const svgW = Math.max(allNodesW + marginX * 2, totalSwitchW + marginX * 2);
    const svgH = marginTop + switchAreaH + nodeH + marginBottom + (nodeCount > 2 ? 40 : 0);

    const switchY = marginTop + 10;
    const switchBlockStartX = (svgW - totalSwitchW) / 2;
    const switch1X = switchBlockStartX;
    const switch2X = switch1X + switchW + switchGap;

    const nodesStartX = (svgW - allNodesW) / 2;
    const nodeY = showToR ? (marginTop + switchAreaH + 10) : (marginTop + 10);

    const uplinkPositions = [];

    const intentLabel = state.intent === 'all_traffic' ? 'Fully Converged' :
        state.intent === 'mgmt_compute' ? 'Mgmt+Compute / Storage' :
            state.intent === 'compute_storage' ? 'Mgmt / Compute+Storage' : 'Custom';
    const storageLabel = state.storage === 'switchless' ? 'Switchless' : 'Switched';

    let svg = '<svg class="switchless-diagram__svg" viewBox="0 0 ' + svgW + ' ' + svgH + '" style="width:100%; max-width:' + svgW + 'px;" role="img" aria-label="Host networking preview">';
    svg += '<rect x="20" y="45" width="' + (svgW - 40) + '" height="' + (svgH - 65) + '" rx="18" fill="rgba(255,255,255,0.02)" stroke="rgba(0,120,212,0.35)" stroke-dasharray="6 4" />';
    svg += '<text x="' + (svgW / 2) + '" y="36" text-anchor="middle" font-size="13" fill="var(--text-secondary)">Host Networking — ' + escapeHtml(intentLabel) + ' — ' + portCount + ' ports — ' + escapeHtml(storageLabel) + (nodeCount > 2 ? (' — Showing 2 of ' + nodeCount + ' nodes') : '') + '</text>';

    if (showToR) {
        svg += '<rect x="' + switch1X + '" y="' + switchY + '" width="' + switchW + '" height="' + switchH + '" rx="10" fill="rgba(59,130,246,0.15)" stroke="rgba(59,130,246,0.6)" stroke-width="2" />';
        svg += '<text x="' + (switch1X + switchW / 2) + '" y="' + (switchY + 30) + '" text-anchor="middle" font-size="13" fill="var(--text-primary)" font-weight="600">ToR Switch' + (torCount === 2 ? ' A' : '') + '</text>';
        if (torCount === 2) {
            svg += '<rect x="' + switch2X + '" y="' + switchY + '" width="' + switchW + '" height="' + switchH + '" rx="10" fill="rgba(59,130,246,0.15)" stroke="rgba(59,130,246,0.6)" stroke-width="2" />';
            svg += '<text x="' + (switch2X + switchW / 2) + '" y="' + (switchY + 30) + '" text-anchor="middle" font-size="13" fill="var(--text-primary)" font-weight="600">ToR Switch B</text>';
            const ibgpX1 = switch1X + switchW, ibgpX2 = switch2X, ibgpMidY = switchY + switchH / 2;
            svg += '<line x1="' + ibgpX1 + '" y1="' + ibgpMidY + '" x2="' + ibgpX2 + '" y2="' + ibgpMidY + '" stroke="rgba(250,204,21,0.7)" stroke-width="2" stroke-dasharray="6 3" />';
            svg += '<text x="' + ((ibgpX1 + ibgpX2) / 2) + '" y="' + (ibgpMidY - 8) + '" text-anchor="middle" font-size="9" fill="rgba(250,204,21,0.9)">iBGP</text>';
        }
    }

    // Render nodes
    for (let dn = 0; dn < displayNodes; dn++) {
        const nodeX = nodesStartX + dn * (nodeW + nodeGapX);
        svg += '<rect x="' + nodeX + '" y="' + nodeY + '" width="' + nodeW + '" height="' + nodeH + '" rx="16" fill="rgba(255,255,255,0.03)" stroke="var(--glass-border)" />';
        const nodeName = (state.nodeSettings && state.nodeSettings[dn] && state.nodeSettings[dn].name) ? state.nodeSettings[dn].name : ('Node ' + (dn + 1));
        svg += '<text x="' + (nodeX + nodeW / 2) + '" y="' + (nodeY + 28) + '" text-anchor="middle" font-size="14" fill="var(--text-primary)" font-weight="700">' + escapeHtml(nodeName) + '</text>';

        const bmcX = nodeX + nodeW - 75, bmcY2 = nodeY + 12;
        svg += '<rect x="' + bmcX + '" y="' + bmcY2 + '" width="55" height="22" rx="5" fill="rgba(160,160,160,0.12)" stroke="rgba(160,160,160,0.4)" />';
        svg += '<text x="' + (bmcX + 27) + '" y="' + (bmcY2 + 14) + '" text-anchor="middle" font-size="7.5" fill="var(--text-secondary)">BMC</text>';
        svg += '<text x="' + (bmcX + 27) + '" y="' + (bmcY2 + 31) + '" text-anchor="middle" font-size="7" fill="var(--text-secondary)">BMC Switch</text>';

        const nicRowY = nodeY + 80 + mgmtVnicAreaH;
        const rw = rowWidth(nicGroups);
        let currentX = nodeX + (nodeW - rw) / 2;
        for (let g2 = 0; g2 < nicGroups.length; g2++) {
            const grp = nicGroups[g2];
            const grpW = grp.nics.length * adapterW + (grp.nics.length - 1) * adapterGap;
            const boxX = currentX - 8, boxTotalW = grpW + 16;
            const hasVnicG = !!grp.vnicAbove;
            const vnicH2 = hasVnicG ? mgmtVnicAreaH : 0;
            const boxH = adapterH + 28 + vnicH2;
            const boxY = nicRowY - 14 - vnicH2;
            const rgb = colorRgb(grp.color);

            svg += '<rect x="' + boxX + '" y="' + boxY + '" width="' + boxTotalW + '" height="' + boxH + '" rx="10" fill="rgba(' + rgb + ',0.08)" stroke="rgba(' + rgb + ',0.45)" stroke-dasharray="5 3" />';
            const labelY = boxY + boxH + 12;
            svg += '<text x="' + (boxX + boxTotalW / 2) + '" y="' + labelY + '" text-anchor="middle" font-size="9" fill="rgba(' + rgb + ',0.85)" font-weight="600">' + escapeHtml(grp.label) + '</text>';

            if (hasVnicG) {
                const vaW = 80, vaH = 30;
                const vaX = boxX + (boxTotalW - vaW) / 2, vaY = boxY + 10;
                svg += '<rect x="' + vaX + '" y="' + vaY + '" width="' + vaW + '" height="' + vaH + '" rx="6" fill="rgba(' + rgb + ',0.10)" stroke="rgba(' + rgb + ',0.55)" stroke-dasharray="4 2" />';
                svg += '<text x="' + (vaX + vaW / 2) + '" y="' + (vaY + 13) + '" text-anchor="middle" font-size="8" fill="var(--text-primary)" font-weight="600">' + escapeHtml(grp.vnicAbove.name) + '</text>';
                svg += '<text x="' + (vaX + vaW / 2) + '" y="' + (vaY + 24) + '" text-anchor="middle" font-size="7" fill="var(--text-secondary)">' + escapeHtml(grp.vnicAbove.vlan) + '</text>';
                svg += '<line x1="' + (boxX + 6) + '" y1="' + (nicRowY - 6) + '" x2="' + (boxX + boxTotalW - 6) + '" y2="' + (nicRowY - 6) + '" stroke="rgba(' + rgb + ',0.3)" stroke-dasharray="3 2" />';
            }

            for (let n2 = 0; n2 < grp.nics.length; n2++) {
                const nic = grp.nics[n2];
                const x = currentX + n2 * (adapterW + adapterGap), y = nicRowY;
                svg += '<rect x="' + x + '" y="' + y + '" width="' + adapterW + '" height="' + adapterH + '" rx="6" fill="rgba(' + rgb + ',0.20)" stroke="rgba(' + rgb + ',0.60)" />';
                svg += '<text x="' + (x + adapterW / 2) + '" y="' + (y + 16) + '" text-anchor="middle" font-size="8" fill="var(--text-primary)" font-weight="600">' + escapeHtml(nic.name) + '</text>';
                svg += '<text x="' + (x + adapterW / 2) + '" y="' + (y + 28) + '" text-anchor="middle" font-size="7" fill="var(--text-secondary)">' + escapeHtml(nic.speed) + '</text>';
                if (showToR) {
                    uplinkPositions.push({ x: x + adapterW / 2, y: y, leaf: nic.leaf, color: grp.color });
                }
            }

            if (grp.vlanBelow) {
                const vlanY2 = labelY + 13;
                svg += '<text x="' + (boxX + boxTotalW / 2) + '" y="' + vlanY2 + '" text-anchor="middle" font-size="8" fill="rgba(' + rgb + ',0.75)" font-style="italic">' + escapeHtml(grp.vlanBelow) + '</text>';
            }
            currentX += grpW + groupGap;
        }
    }

    // "+N more nodes" badge
    if (nodeCount > 2) {
        const moreCount = nodeCount - 2;
        const badgeW = 180, badgeH = 26;
        const badgeX = svgW - 50 - badgeW;
        const badgeY = svgH - 60;
        svg += '<rect x="' + badgeX + '" y="' + badgeY + '" width="' + badgeW + '" height="' + badgeH + '" rx="13" fill="rgba(255,255,255,0.05)" stroke="var(--glass-border)" />';
        svg += '<text x="' + (badgeX + badgeW / 2) + '" y="' + (badgeY + 17) + '" text-anchor="middle" font-size="12" fill="var(--text-secondary)">+' + moreCount + ' more node' + (moreCount === 1 ? '' : 's') + '</text>';
    }

    if (showToR) {
        const switchBottomY = switchY + switchH;
        for (let ai = 0; ai < uplinkPositions.length; ai++) {
            const ap = uplinkPositions[ai];
            let targetLX;
            if (torCount === 1) {
                targetLX = switch1X + switchW / 2;
            } else {
                targetLX = (ap.leaf === 'A') ? (switch1X + switchW / 2) : (switch2X + switchW / 2);
            }
            const uRgb = colorRgb(ap.color);
            svg += '<line x1="' + ap.x + '" y1="' + ap.y + '" x2="' + targetLX + '" y2="' + switchBottomY + '" stroke="rgba(' + uRgb + ',0.35)" stroke-width="1.5" stroke-dasharray="4 2" />';
        }
    }

    svg += '</svg>';

    container.innerHTML = '<div style="margin-top:1.5rem;">'
        + '<h4 style="color:var(--accent-purple); margin-bottom:0.75rem;">Host Networking Preview</h4>'
        + '<div class="switchless-diagram">' + svg + '</div>'
        + '<div style="margin-top:0.75rem; display:flex; gap:0.5rem;">'
        + '<button type="button" class="report-action-button" onclick="window.downloadWizardHciHostNetworkingSvg(\'light\')">Download SVG (Light)</button>'
        + '<button type="button" class="report-action-button" onclick="window.downloadWizardHciHostNetworkingSvg(\'dark\')">Download SVG (Dark)</button>'
        + '</div>'
        + '</div>';
}

function renderHciSwitchlessPreview(container, portCount, nodeCount) {
    const n = nodeCount;
    const mgmtVnicH = 38;
    const vlanLabel = (state.infraVlan === 'custom' && state.infraVlanId) ? ('VLAN ' + state.infraVlanId) : 'Default VLAN';

    const topology = window.getSwitchlessStorageTopology({ ...state, ports: portCount, nodes: nodeCount });
    if (!topology) return;
    const mgmtPorts = topology.managementPorts;
    const storagePorts = topology.storagePorts;
    const storagePerNode = storagePorts.length;

    function getNodeLabel(idx) {
        if (state.nodeSettings && state.nodeSettings[idx] && state.nodeSettings[idx].name) {
            return String(state.nodeSettings[idx].name).trim() || ('Node ' + (idx + 1));
        }
        return 'Node ' + (idx + 1);
    }

    // Layout sizing
    const storageTileW = 50, storageTileH = 34, storageTileGap = 8;
    // For 2/3-node, fit all storage ports in a single row (max 4-6 ports).
    // For 4-node (6 ports), use 3-column grid with staggered second row.
    const maxStorageCols = (n <= 3) ? storagePerNode : Math.min(storagePerNode, 3);
    const storageColsPerNode = Math.max(1, maxStorageCols);
    const storageRowsPerNode = Math.ceil(storagePerNode / storageColsPerNode);
    const staggerOffset = (storageRowsPerNode > 1 && storageColsPerNode > 1) ? (storageTileW + storageTileGap) / 2 : 0;
    const storageGroupW = storageColsPerNode * storageTileW + (storageColsPerNode - 1) * storageTileGap + 30 + staggerOffset;
    const storageGroupH = storageRowsPerNode * storageTileH + (storageRowsPerNode - 1) * 8 + 38;
    const nodeW = Math.max(220, storageGroupW + 30);
    const nodeH = 195 + mgmtVnicH + storageGroupH;
    const nodeGap = n <= 3 ? 30 : 20;

    const svgW = n * nodeW + (n - 1) * nodeGap + 100;
    const nodeY = 90;

    const edges = topology.links;
    const linkMode = state.switchlessLinkMode || 'dual_link';
    const totalSubnets = edges.length;

    // Subnet lane area
    const laneGap = 16;
    const laneAreaH = totalSubnets * laneGap + 40;
    const svgH = nodeY + nodeH + laneAreaH + 30;

    // Node X positions (centered)
    const totalNodesW = n * nodeW + (n - 1) * nodeGap;
    const startX = (svgW - totalNodesW) / 2;
    const nodeXPositions = [];
    for (let nx = 0; nx < n; nx++) nodeXPositions.push(startX + nx * (nodeW + nodeGap));

    function subnetColor(num) {
        // Match the report's per-scenario color palettes
        let hues;
        if (n === 2) {
            // 2-node: 2 distinct hues (report uses hsla(215) and hsla(330))
            hues = [215, 330];
        } else if (n === 3) {
            // 3-node: 6 distinct hues matching the report
            hues = [210, 250, 290, 330, 30, 160];
        } else {
            // 4-node: 12 distinct hues matching the report
            hues = [205, 235, 265, 295, 325, 355, 25, 55, 85, 115, 145, 175];
        }
        const h = hues[(num - 1) % hues.length];
        return 'hsla(' + h + ', 78%, 62%, 0.95)';
    }

    function storageGroupRect(nodeIdx) {
        const nLeft = nodeXPositions[nodeIdx];
        const x = nLeft + (nodeW - storageGroupW) / 2;
        const y = nodeY + 130 + mgmtVnicH;
        return { x: x, y: y };
    }

    function storageTileRect(nodeIdx, portIdx) {
        const sg = storageGroupRect(nodeIdx);
        const col = portIdx % storageColsPerNode;
        const row = Math.floor(portIdx / storageColsPerNode);
        const totalW = storageColsPerNode * storageTileW + (storageColsPerNode - 1) * storageTileGap;
        let sx = sg.x + (storageGroupW - totalW) / 2 + col * (storageTileW + storageTileGap);
        // Stagger second row so vertical connector segments don't overlap
        if (row === 1 && storageColsPerNode > 1) {
            const stagger = (storageTileW + storageTileGap) / 2;
            sx += stagger;
            const maxX = sg.x + storageGroupW - storageTileW;
            if (sx > maxX) sx -= stagger;
        }
        const sy = sg.y + 30 + row * (storageTileH + 8);
        return { x: sx, y: sy };
    }

    function storagePortBottom(nodeIdx, portIdx) {
        const tr = storageTileRect(nodeIdx, portIdx);
        return { x: tr.x + storageTileW / 2, y: tr.y + storageTileH };
    }

    // Build SVG
    const autoIpLabel = state.storageAutoIp === 'enabled' ? 'AutoIP: True' : state.storageAutoIp === 'disabled' ? 'AutoIP: False' : 'AutoIP: -';
    const linkLabel = (n === 3) ? (linkMode === 'single_link' ? ', Single-Link' : ', Dual-Link') : '';
    const titleText = 'Storage Network ATC intent — Switchless=true' + linkLabel + ', ' + autoIpLabel;

    let svg = '<svg class="switchless-diagram__svg" viewBox="0 0 ' + svgW + ' ' + svgH + '" style="width:100%; max-width:' + svgW + 'px;" role="img" aria-label="Switchless storage connectivity preview">';
    svg += '<rect x="20" y="45" width="' + (svgW - 40) + '" height="' + (svgH - 65) + '" rx="18" fill="rgba(255,255,255,0.02)" stroke="rgba(139,92,246,0.45)" stroke-dasharray="6 4" />';
    svg += '<text x="' + (svgW / 2) + '" y="36" text-anchor="middle" font-size="12" fill="var(--text-secondary)">' + escapeHtml(titleText) + '</text>';

    // Render each node
    for (let ni = 0; ni < n; ni++) {
        const nLeft = nodeXPositions[ni];
        svg += '<rect x="' + nLeft + '" y="' + nodeY + '" width="' + nodeW + '" height="' + nodeH + '" rx="14" fill="rgba(255,255,255,0.03)" stroke="var(--glass-border)" />';
        svg += '<text x="' + (nLeft + nodeW / 2) + '" y="' + (nodeY + 26) + '" text-anchor="middle" font-size="13" fill="var(--text-primary)" font-weight="700">' + escapeHtml(getNodeLabel(ni)) + '</text>';

        // Mgmt vNIC
        const vnicW = 76, vnicHeight = 26;
        const vnicX = nLeft + (nodeW - vnicW) / 2, vnicY2 = nodeY + 40;
        svg += '<rect x="' + vnicX + '" y="' + vnicY2 + '" width="' + vnicW + '" height="' + vnicHeight + '" rx="5" fill="rgba(0,120,212,0.10)" stroke="rgba(0,120,212,0.55)" stroke-dasharray="4 2" />';
        svg += '<text x="' + (vnicX + vnicW / 2) + '" y="' + (vnicY2 + 11) + '" text-anchor="middle" font-size="7.5" fill="var(--text-primary)" font-weight="600">Mgmt vNIC</text>';
        svg += '<text x="' + (vnicX + vnicW / 2) + '" y="' + (vnicY2 + 21) + '" text-anchor="middle" font-size="6.5" fill="var(--text-secondary)">' + escapeHtml(vlanLabel) + '</text>';

        // Mgmt+Compute SET team
        const setW = Math.min(nodeW - 20, mgmtPorts.length * 60 + 30);
        const setH = 52;
        const setX = nLeft + (nodeW - setW) / 2;
        const setY = nodeY + 72 + mgmtVnicH / 2;
        svg += '<text x="' + (nLeft + nodeW / 2) + '" y="' + (setY - 4) + '" text-anchor="middle" font-size="9" fill="var(--text-secondary)">Mgmt + Compute intent</text>';
        svg += '<rect x="' + setX + '" y="' + setY + '" width="' + setW + '" height="' + setH + '" rx="10" fill="rgba(0,120,212,0.07)" stroke="rgba(0,120,212,0.45)" stroke-dasharray="6 4" />';
        svg += '<text x="' + (setX + setW / 2) + '" y="' + (setY + 12) + '" text-anchor="middle" font-size="9" fill="var(--text-secondary)">SET (vSwitch)</text>';
        const mgmtTileW = 56, mgmtTileH = 28;
        const mgmtTilesW = mgmtPorts.length * mgmtTileW + (mgmtPorts.length - 1) * 6;
        const mgmtStartX = setX + (setW - mgmtTilesW) / 2;
        for (let mi = 0; mi < mgmtPorts.length; mi++) {
            const mx = mgmtStartX + mi * (mgmtTileW + 6), my = setY + 18;
            const mLabel = getPortDisplayName(mgmtPorts[mi]);
            svg += '<rect x="' + mx + '" y="' + my + '" width="' + mgmtTileW + '" height="' + mgmtTileH + '" rx="6" fill="rgba(0,120,212,0.20)" stroke="rgba(0,120,212,0.55)" />';
            svg += '<text x="' + (mx + mgmtTileW / 2) + '" y="' + (my + 18) + '" text-anchor="middle" font-size="8" fill="var(--text-primary)" font-weight="600">' + escapeHtml(mLabel) + '</text>';
        }

        // Storage intent group
        const sg = storageGroupRect(ni);
        svg += '<rect x="' + sg.x + '" y="' + sg.y + '" width="' + storageGroupW + '" height="' + storageGroupH + '" rx="10" fill="rgba(139,92,246,0.06)" stroke="rgba(139,92,246,0.45)" stroke-dasharray="6 4" />';
        svg += '<text x="' + (sg.x + storageGroupW / 2) + '" y="' + (sg.y + 16) + '" text-anchor="middle" font-size="9" fill="var(--text-secondary)">Storage intent (RDMA)</text>';

        for (let pi = 0; pi < storagePerNode; pi++) {
            const tr = storageTileRect(ni, pi);
            const sLabel = getPortDisplayName(storagePorts[pi]);
            svg += '<rect x="' + tr.x + '" y="' + tr.y + '" width="' + storageTileW + '" height="' + storageTileH + '" rx="6" fill="rgba(139,92,246,0.25)" stroke="rgba(139,92,246,0.65)" />';
            svg += '<text x="' + (tr.x + storageTileW / 2) + '" y="' + (tr.y + 21) + '" text-anchor="middle" font-size="8" fill="var(--text-primary)" font-weight="600">' + escapeHtml(sLabel) + '</text>';
        }
    }

    // Subnet connection lines below nodes
    const laneBaseY = nodeY + nodeH + 20;
    const midXOffsets = [0, 12, -12, 16, -20, 24, -28, 30, -36, 38, -44, 46];
    for (let ei = 0; ei < edges.length; ei++) {
        const ed = edges[ei];
        const a = storagePortBottom(ed.a.n, ed.a.p);
        const b = storagePortBottom(ed.b.n, ed.b.p);
        const busY = laneBaseY + ei * laneGap;
        const midX = ((a.x + b.x) / 2) + (midXOffsets[ei] || 0);
        const strokeColor = subnetColor(ed.subnet);

        svg += '<path d="M ' + a.x + ' ' + a.y + ' L ' + a.x + ' ' + busY + ' L ' + midX + ' ' + busY + ' L ' + b.x + ' ' + busY + ' L ' + b.x + ' ' + b.y + '" fill="none" stroke="' + strokeColor + '" stroke-width="2.2" opacity="0.9" />';
        svg += '<text x="' + midX + '" y="' + (busY - 5) + '" text-anchor="middle" font-size="9" fill="var(--text-secondary)">Subnet ' + ed.subnet + '</text>';
    }

    svg += '</svg>';

    // Legend
    let legendHtml = '<div class="switchless-diagram__legend" style="margin-top:0.75rem;">'
        + '<div class="switchless-diagram__legend-title">Storage subnets</div>'
        + '<div class="switchless-diagram__legend-grid">';
    for (let li = 0; li < edges.length; li++) {
        const led = edges[li];
        const nodeA = getNodeLabel(led.a.n);
        const nodeB = getNodeLabel(led.b.n);
        legendHtml += '<div class="switchless-diagram__legend-item">'
            + '<svg width="40" height="10" viewBox="0 0 40 10" aria-hidden="true"><line x1="0" y1="5" x2="40" y2="5" stroke="' + subnetColor(led.subnet) + '" stroke-width="2" /></svg>'
            + '<span class="switchless-diagram__legend-text">Subnet ' + led.subnet + ' — ' + escapeHtml(nodeA) + ' ↔ ' + escapeHtml(nodeB) + '</span>'
            + '</div>';
    }
    legendHtml += '</div></div>';

    container.innerHTML = '<div style="margin-top:1.5rem;">'
        + '<h4 style="color:var(--accent-purple); margin-bottom:0.75rem;">Host Networking Preview</h4>'
        + '<div class="switchless-diagram">' + svg + legendHtml + '</div>'
        + '<div style="margin-top:0.75rem; display:flex; gap:0.5rem;">'
        + '<button type="button" class="report-action-button" onclick="window.downloadWizardHciHostNetworkingSvg(\'light\')">Download SVG (Light)</button>'
        + '<button type="button" class="report-action-button" onclick="window.downloadWizardHciHostNetworkingSvg(\'dark\')">Download SVG (Dark)</button>'
        + '</div>'
        + '</div>';
}

window.downloadWizardHciHostNetworkingSvg = function(variant) {
    try {
        const container = document.getElementById('hci-nic-layout-diagram');
        if (!container) return;
        const svgEl = container.querySelector('svg.switchless-diagram__svg');
        if (!svgEl) return;

        const theme = (variant === 'light' || variant === 'dark') ? variant : 'dark';
        const clone = svgEl.cloneNode(true);
        if (!clone.getAttribute('xmlns')) clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

        let exportBg = '#000000';
        try {
            const rootStyle = window.getComputedStyle(document.documentElement);
            const themeVars = {
                '--bg-dark': (rootStyle.getPropertyValue('--bg-dark') || '').trim(),
                '--card-bg': (rootStyle.getPropertyValue('--card-bg') || '').trim(),
                '--text-primary': (rootStyle.getPropertyValue('--text-primary') || '').trim(),
                '--text-secondary': (rootStyle.getPropertyValue('--text-secondary') || '').trim(),
                '--accent-blue': (rootStyle.getPropertyValue('--accent-blue') || '').trim(),
                '--accent-purple': (rootStyle.getPropertyValue('--accent-purple') || '').trim(),
                '--success': (rootStyle.getPropertyValue('--success') || '').trim(),
                '--glass-border': (rootStyle.getPropertyValue('--glass-border') || '').trim()
            };
            if (theme === 'light') {
                themeVars['--bg-dark'] = '#ffffff';
                themeVars['--card-bg'] = '#ffffff';
                themeVars['--text-primary'] = '#0b0b0b';
                themeVars['--text-secondary'] = '#404040';
                themeVars['--glass-border'] = 'rgba(0, 0, 0, 0.14)';
            }
            exportBg = (theme === 'light') ? '#ffffff' : (themeVars['--bg-dark'] || '#000000');

            const decls = Object.keys(themeVars).map(function(k) {
                const v = (themeVars[k] || '').trim();
                return v ? (k + ': ' + v + ';') : '';
            }).filter(Boolean).join(' ');

            if (decls) {
                let defs = clone.querySelector('defs');
                if (!defs) {
                    defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
                    clone.insertBefore(defs, clone.firstChild);
                }
                const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style');
                styleEl.textContent = ':root { ' + decls + ' }';
                defs.appendChild(styleEl);
            }
        } catch (eVars) { /* ignore */ }

        try {
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('fill', exportBg);
            const vb = (clone.getAttribute('viewBox') || '').trim();
            if (vb) {
                const parts = vb.split(/\s+/).map(function(p) { return parseFloat(p); });
                if (parts.length === 4 && parts.every(function(nn) { return Number.isFinite(nn); })) {
                    rect.setAttribute('x', String(parts[0]));
                    rect.setAttribute('y', String(parts[1]));
                    rect.setAttribute('width', String(parts[2]));
                    rect.setAttribute('height', String(parts[3]));
                } else {
                    rect.setAttribute('x', '0'); rect.setAttribute('y', '0');
                    rect.setAttribute('width', '100%'); rect.setAttribute('height', '100%');
                }
            } else {
                rect.setAttribute('x', '0'); rect.setAttribute('y', '0');
                rect.setAttribute('width', '100%'); rect.setAttribute('height', '100%');
            }
            const defsNode = clone.querySelector('defs');
            if (defsNode && defsNode.nextSibling) {
                clone.insertBefore(rect, defsNode.nextSibling);
            } else {
                clone.insertBefore(rect, clone.firstChild);
            }
        } catch (eBg) { /* ignore */ }

        const serializer = new XMLSerializer();
        let svgText = serializer.serializeToString(clone);
        if (svgText.indexOf('<?xml') !== 0) {
            svgText = '<?xml version="1.0" encoding="UTF-8"?>\n' + svgText;
        }

        const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const ts = new Date();
        const pad2 = function(n3) { return String(n3).padStart(2, '0'); };
        const fileName = 'hci-host-networking-preview-' + theme + '-'
            + ts.getFullYear() + pad2(ts.getMonth() + 1) + pad2(ts.getDate())
            + '-' + pad2(ts.getHours()) + pad2(ts.getMinutes()) + '.svg';

        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
    } catch (e) { /* ignore */ }
};

function confirmOverrides() {
    if (state.overridesConfirmed) {
        // Toggle to edit mode
        state.overridesConfirmed = false;
        const previewEl = document.getElementById('hci-nic-layout-diagram');
        if (previewEl) previewEl.innerHTML = '';
    } else {
        state.overridesConfirmed = true;
        renderHciHostNetworkingPreview();
    }
    updateOverridesUI();
    updateUI();
}

function updateOverridesUI() {
    const confirmBtn = document.getElementById('overrides-confirm-btn');
    const statusEl = document.getElementById('overrides-status');
    const container = document.getElementById('intent-overrides-container');

    if (confirmBtn) {
        if (state.overridesConfirmed) {
            confirmBtn.innerHTML = CONFIRM_BTN_PENCIL + 'Edit Overrides';
            confirmBtn.classList.add('is-confirmed');
        } else {
            confirmBtn.innerHTML = CONFIRM_BTN_CHECKMARK + 'Confirm Overrides';
            confirmBtn.classList.remove('is-confirmed');
        }
    }

    if (statusEl) {
        statusEl.textContent = state.overridesConfirmed ? 'Overrides confirmed.' : '';
    }

    // Disable inputs when confirmed
    if (container) {
        const inputs = container.querySelectorAll('select, input');
        inputs.forEach(input => {
            input.disabled = state.overridesConfirmed;
        });
    }
}

function syncAdapterMappingToCustomIntents() {
    // Sync adapter mapping to customIntents for backward compatibility with export/report
    if (!state.customIntents) state.customIntents = {};

    const portCount = parseInt(state.ports) || 0;
    for (let i = 1; i <= portCount; i++) {
        const zone = state.adapterMapping[i] || 'pool';
        if (zone === 'pool') {
            state.customIntents[i] = 'unused';
        } else {
            state.customIntents[i] = zone;
        }
    }

    // Mark as confirmed for legacy code
    state.customIntentConfirmed = state.adapterMappingConfirmed;
}
