/**
 * Odin for Azure Local - DNS Management Module
 *
 * Functions for managing DNS server configuration in the wizard.
 * These functions manage the DNS server list and validate DNS settings.
 *
 * Dependencies:
 * - Global state object (from script.js)
 * - updateSummary() function (from script.js)
 * - js/utils.js (for ipToLong)
 */

// ============================================================================
// DNS SERVER LIST MANAGEMENT
// ============================================================================

/**
 * Add a new empty DNS server entry to the list.
 */
function addDnsServer() {
    state.dnsServers.push('');
    renderDnsServers();
}

/**
 * Remove a DNS server entry from the list.
 * @param {number} index - The index of the server to remove
 */
function removeDnsServer(index) {
    state.dnsServers.splice(index, 1);
    renderDnsServers();
    validateAllDnsServers();
}

/**
 * Update a DNS server entry value.
 * @param {number} index - The index of the server to update
 * @param {string} value - The new IP address value
 */
function updateDnsServer(index, value) {
    state.dnsServers[index] = value.trim();
    validateAllDnsServers();
}

// ============================================================================
// DNS SERVER RENDERING
// ============================================================================

/**
 * Render the DNS server input fields in the wizard.
 */
function renderDnsServers() {
    const container = document.getElementById('dns-servers-container');
    if (!container) return;

    container.innerHTML = '';

    state.dnsServers.forEach((server, index) => {
        const div = document.createElement('div');
        div.style.cssText = 'display:flex; gap:0.5rem; align-items:center; margin-bottom:0.75rem;';

        const isLocalIdentity = state.activeDirectory === 'local_identity';
        const labelText = isLocalIdentity
            ? ('DNS server' + (index === 0 ? ' <span style="color:#ef4444;">*</span>' : ''))
            : (`DNS Server ${index + 1}`);

        div.innerHTML = `
            <div style="flex:1;">
                <label for="dns-server-${index}" style="display:block; margin-bottom:0.5rem; font-size:0.9rem;">${labelText}</label>
                <input type="text" id="dns-server-${index}"
                    placeholder="e.g. 192.168.1.1"
                    pattern="^((25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\\.){3}(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$"
                    title="Enter a valid IPv4 address"
                    style="width:100%; padding:0.75rem; background:var(--subtle-bg); border:1px solid var(--glass-border); color:var(--text-primary); border-radius:4px;"
                    onchange="updateDnsServer(${index}, this.value)">
            </div>
            ${state.dnsServers.length > 1 ? `
                <button type="button" aria-label="Remove DNS server ${index + 1}" onclick="removeDnsServer(${index})"
                    style="padding:0.75rem; background:rgba(239,68,68,0.2); border:1px solid rgba(239,68,68,0.5); color:#ef4444; border-radius:4px; cursor:pointer; margin-top:1.5rem;">
                    ✕
                </button>
            ` : ''}
        `;

        div.querySelector('input').value = server;
        container.appendChild(div);
    });
}

// ============================================================================
// DNS SERVICE CONFIGURATION
// ============================================================================

/**
 * Update the DNS service existing note text based on current state.
 */
function updateDnsServiceExistingNote() {
    try {
        const note = document.getElementById('dns-service-existing-note');
        if (!note) return;

        // Only relevant for Local Identity.
        if (state.activeDirectory !== 'local_identity') {
            note.textContent = '';
            return;
        }

        if (state.dnsServiceExisting === false) {
            note.textContent = 'If No is selected, a Local DNS Server will be installed on the nodes and configured to use the DNS server as a forwarder to resolve external names.';
            return;
        }

        // Default to the "Yes" explanation.
        note.textContent = 'If Yes is selected, an external DNS server is already configured and there is no need to deploy a Local DNS server on Azure Local nodes.';
    } catch (e) {
        // ignore
    }
}

/**
 * Update the DNS service existing state.
 * @param {string} value - 'yes' or 'no'
 */
function updateDnsServiceExisting(value) {
    // This selection is currently informational for the wizard UX.
    // Keep state for reporting/future logic without changing required-field rules.
    state.dnsServiceExisting = (String(value) === 'yes');
    updateDnsServiceExistingNote();
    updateSummary();
}

// ============================================================================
// DNS VALIDATION
// ============================================================================

/**
 * Validate all DNS server entries for format and subnet conflicts.
 */
function getDnsValidationError() {
    // Filter out empty servers
    const validServers = state.dnsServers.filter(s => s && s.trim());

    if (validServers.length === 0) {
        return '';
    }

    const ipv4Regex = /^((25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

    // Validate format
    for (const server of validServers) {
        if (!ipv4Regex.test(server)) {
            return `Invalid DNS server format: ${server}`;
        }
        // Reject network (.0) and broadcast (.255) addresses
        const lastOctetCheck = isLastOctetNetworkOrBroadcast(server);
        if (lastOctetCheck === 'network') {
            return `DNS server ${server} cannot use a network address (last octet .0)`;
        }
        if (lastOctetCheck === 'broadcast') {
            return `DNS server ${server} cannot use a broadcast address (last octet .255)`;
        }
    }

    // RFC 1918 validation for Active Directory mode
    // AD-connected clusters must use private DNS servers (not public internet DNS)
    if (state.activeDirectory === 'azure_ad') {
        for (const server of validServers) {
            if (!isRfc1918Ip(server)) {
                return `DNS server ${server} must be a private IP address (RFC 1918) when using Active Directory. Public DNS servers like 8.8.8.8 or 1.1.1.1 cannot resolve internal AD domain names.`;
            }
        }
    }

    // Check Arc Resource Bridge / AKS reserved Kubernetes ranges
    for (const server of validServers) {
        const serverL = ipToLong(server);
        const overlap = getReservedRangeOverlap(serverL, serverL);
        if (!overlap) continue;
        if (overlap.tier === 'arb') {
            return `DNS server ${server} overlaps ${overlap.range}, which Arc Resource Bridge reserves in every Azure Local version.`;
        }
        if (isAksServiceRangeAcknowledged(state)) continue;
        const blocker = getAksServiceRangeAckBlocker(state);
        if (blocker === 'aks_workloads') {
            return `DNS server ${server} is inside the AKS service range (10.96.0.0/12). This design includes AKS-based workloads from the Sizer, and AKS on Azure Local always reserves 10.96.0.0/12.`;
        }
        if (blocker === 'disconnected') {
            return `DNS server ${server} is inside the Kubernetes service range (10.96.0.0/12). Disconnected deployments still reserve 10.96.0.0/12.`;
        }
        if (state.arbReservedRangeMode === 'pre_2610_or_aks') {
            return `DNS server ${server} is inside 10.96.0.0/12, which clusters created before Azure Local 2610 and AKS on Azure Local reserve (your Step 15 selection). Use another DNS server.`;
        }
        return `DNS server ${server} is inside the Kubernetes service range (10.96.0.0/12). On Step 15 (Infrastructure Network), select "New deployment on Azure Local 2610 or later" if AKS will not be used, or use another DNS server.`;
    }

    // Check Infrastructure Network overlap (Step 12)
    if (state.infra && state.infra.start && state.infra.end) {
        const infraStartL = ipToLong(state.infra.start);
        const infraEndL = ipToLong(state.infra.end);

        for (const server of validServers) {
            const serverL = ipToLong(server);

            if (serverL >= infraStartL && serverL <= infraEndL) {
                return `DNS server ${server} cannot be within the Infrastructure Network range (${state.infra.start} - ${state.infra.end}).`;
            }
        }
    }

    // Check conflict with node IPs
    if (state.nodeSettings && state.nodeSettings.length > 0) {
        for (const server of validServers) {
            for (let i = 0; i < state.nodeSettings.length; i++) {
                const node = state.nodeSettings[i];
                if (node && node.ipCidr) {
                    const nodeIp = node.ipCidr.split('/')[0];
                    if (server === nodeIp) {
                        return `DNS server ${server} conflicts with Node ${i + 1} IP (${nodeIp}).`;
                    }
                }
            }
        }
    }

    // Check conflict with default gateway
    if (state.infraGateway) {
        for (const server of validServers) {
            if (server === state.infraGateway) {
                return `DNS server ${server} conflicts with the default gateway (${state.infraGateway}).`;
            }
        }
    }

    // Check conflict with appliance IPs (disconnected management cluster)
    if (state.applianceIp1 || state.applianceIp2) {
        for (const server of validServers) {
            if (state.applianceIp1 && server === state.applianceIp1) {
                return `DNS server ${server} conflicts with Appliance IP 1 (Ingress vNIC).`;
            }
            if (state.applianceIp2 && server === state.applianceIp2) {
                return `DNS server ${server} conflicts with Appliance IP 2 (Mgmt vNIC).`;
            }
        }
    }

    return '';
}

function validateAllDnsServers() {
    const err = document.getElementById('dns-error');
    const succ = document.getElementById('dns-success');
    const error = getDnsValidationError();
    const validServers = state.dnsServers.filter(s => s && s.trim());

    if (err) {
        err.textContent = error;
        err.classList.toggle('hidden', !error);
    }
    if (succ) {
        const inAksServiceRange = validServers.some(server => {
            const serverL = ipToLong(server);
            return Boolean(getReservedRangeOverlap(serverL, serverL));
        });
        succ.innerText = inAksServiceRange
            ? `✓ ${validServers.length} DNS server(s) configured — inside 10.96.0.0/12, allowed by your Step 15 selection (new Azure Local 2610+ deployment, no AKS)`
            : `✓ ${validServers.length} DNS server(s) configured`;
        succ.classList.toggle('hidden', !!error || validServers.length === 0);
    }

    updateUI();
}

/**
 * Update the local DNS zone state.
 */
function updateLocalDnsZone() {
    const input = document.getElementById('local-dns-zone-input');
    if (input) {
        state.localDnsZone = input.value.trim() || null;
        updateUI();
    }
}
