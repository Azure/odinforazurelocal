/**
 * PPTX export smoke test.
 *
 * Loads report/report.html with a minimal seed payload, calls the PowerPoint
 * export, and verifies the resulting Blob:
 *   - is non-empty (> 50 KB),
 *   - starts with the ZIP magic bytes (PPTX is a ZIP container),
 *   - preserves workflow metadata and all bounded sizing notes across slides.
 *
 * Run with:  node scripts/smoke-test-pptx.js
 *
 * Designed to run in CI alongside scripts/run-tests.js. Catches the most
 * common regression classes (missing template, broken section handler,
 * vendored library version drift) without parsing the OOXML.
 */
const path = require('path');

// Minimum payload that exercises the cover, all sections, and the closing slide.
const SEED_PAYLOAD = {
    generatedAt: new Date().toISOString(),
    version: '1.0',
    state: {
        scenario: 'hyperconverged',
        cloud: 'azure_commercial',
        localInstanceRegion: 'east_us',
        scale: 'rack_aware',
        nodes: '4',
        ports: '4',
        intent: 'mgmt_compute',
        storage: 'switched',
        outbound: 'private',
        arc: 'arc_gateway',
        proxy: 'proxy',
        privateEndpoints: 'pe_enabled',
        privateEndpointsList: ['keyvault', 'storage', 'acr'],
        adDomain: 'contoso.local',
        infraCidr: '10.71.0.0/24',
        managementVlan: '6',
        nodeIps: ['10.71.0.10', '10.71.0.11', '10.71.0.12', '10.71.0.13'],
        defaultGateway: '10.71.0.1',
        dnsServers: ['10.71.0.5'],
        rackAwareTorsPerRoom: '2',
        rackAwareTorArchitecture: 'lag',
        sizerHardware: {
            sizingNotes: [
                'Advisory - minimum-fit hardware: Verify the procurement baseline.',
                'Advisory - single nodes provide no workload high-availability: Maintenance interrupts workloads.'
            ].concat(Array.from({ length: 48 }, (_, index) => 'Sizing recommendation ' + (index + 3)))
        },
        sizerWorkloads: [
            { type: 'vm', name: 'Smoke workload', totalVcpus: 8, totalMemoryGB: 32, totalStorageGB: 100 },
            { type: 'foundry', name: 'Demo GPU inference', workerNodes: 2, workerProfile: 'recommended',
                modelDeployments: 1, modelCacheStorageGB: 100, engine: 'vllm',
                gpuType: 'l40s', gpuMode: 'dda', gpuWorkerVmSize: 'Standard_NC16_L40S_1',
                gpuWorkerSummary: 'GPU workers: 2 x Standard_NC16_L40S_1 (16 vCPU / 64 GB RAM / 1 GPU / 48 GB VRAM per worker)',
                totalVcpus: 46, totalMemoryGB: 156, totalStorageGB: 1100 },
            { type: 'edgerag', name: 'Demo Agentic GPU pools', deploymentMode: 'combined', llmEndpoint: 'foundry-production',
                corpusGB: 100, gpuType: 'l40s', gpuMode: 'dda',
                embeddingGpuVmSize: 'Standard_NC16_L40S_1', llmGpuVmSize: 'Standard_NC32_L40S_2',
                gpuWorkerSummary: 'Embedding GPU workers: 2 x Standard_NC16_L40S_1 (16 vCPU / 64 GB RAM / 1 GPU / 48 GB VRAM per worker); Local LLM GPU worker: 1 x Standard_NC32_L40S_2 (32 vCPU / 128 GB RAM / 2 GPU / 96 GB VRAM per worker)',
                totalVcpus: 100, totalMemoryGB: 376, totalStorageGB: 1850 }
        ]
    }
};

(async () => {
    let browser;
    try {
        console.log('PPTX smoke test: launching browser…');
        const puppeteer = await import('puppeteer');
        browser = await puppeteer.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--allow-file-access-from-files']
        });

        const page = await browser.newPage();
        page.on('console', msg => {
            const t = msg.type();
            if (t === 'error' || t === 'warning') {
                console.log(`Browser ${t}:`, msg.text());
            }
        });
        page.on('pageerror', err => console.error('Page error:', err.message));

        // Seed localStorage before the report page boots.
        await page.evaluateOnNewDocument((payload) => {
            try {
                localStorage.setItem('azloc_report_payload', JSON.stringify(payload));
            } catch (e) {
                console.warn('Failed to seed report payload:', e);
            }
        }, SEED_PAYLOAD);

        const reportPath = path.resolve(process.cwd(), 'report', 'report.html');
        console.log('PPTX smoke test: loading', reportPath);
        await page.goto(`file://${reportPath}`, { waitUntil: 'networkidle0', timeout: 60000 });

        // Wait for the export entry-point and the vendored library to be ready.
        await page.waitForFunction(
            () => typeof window.downloadReportPptx === 'function' && typeof window.JSZip !== 'undefined',
            { timeout: 30000 }
        );

        // Override triggerDownload by monkey-patching the <a>.click() side-effect:
        // capture the Blob produced by buildPackage() instead of issuing a download.
        const result = await page.evaluate(async () => {
            return await new Promise((resolve, reject) => {
                const origCreateElement = document.createElement.bind(document);
                let settled = false;
                let timeoutId;

                function complete(value) {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timeoutId);
                    document.createElement = origCreateElement;
                    resolve(value);
                }

                function fail(error) {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timeoutId);
                    document.createElement = origCreateElement;
                    reject(error);
                }

                document.createElement = function (tag) {
                    const el = origCreateElement(tag);
                    if (String(tag).toLowerCase() === 'a') {
                        const origClick = el.click.bind(el);
                        el.click = function () {
                            const url = el.href;
                            if (!url || !url.startsWith('blob:')) return origClick();
                            void (async function () {
                                const resp = await fetch(url);
                                const buf = await resp.arrayBuffer();
                                const bytes = new Uint8Array(buf);
                                const head = Array.from(bytes.slice(0, 4))
                                    .map(b => b.toString(16).padStart(2, '0'))
                                    .join(' ');
                                const zip = await window.JSZip.loadAsync(buf);
                                const relationshipNames = Object.keys(zip.files)
                                    .filter(name => /^ppt\/slides\/_rels\/slide\d+\.xml\.rels$/.test(name));
                                const relationships = await Promise.all(relationshipNames.map(name => zip.file(name).async('string')));
                                const slideNames = Object.keys(zip.files)
                                    .filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name));
                                const slideXml = await Promise.all(slideNames.map(name => zip.file(name).async('string')));
                                const slideText = slideXml.map(text => {
                                    const xml = new DOMParser().parseFromString(text, 'application/xml');
                                    return xml.documentElement.textContent || '';
                                });
                                const torToolUrl = 'https://azure.github.io/odinforazurelocal/switch-config/';
                                const hyperlinkType = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink';
                                const hasTorToolLink = relationships.some(text => {
                                    const xml = new DOMParser().parseFromString(text, 'application/xml');
                                    if (xml.querySelector('parsererror')) return false;
                                    return Array.from(xml.getElementsByTagNameNS('*', 'Relationship')).some(relationship =>
                                        relationship.getAttribute('Target') === torToolUrl
                                        && relationship.getAttribute('Type') === hyperlinkType
                                        && relationship.getAttribute('TargetMode') === 'External');
                                });
                                complete({
                                    size: bytes.length,
                                    headHex: head,
                                    filename: el.download,
                                    hasTorToolLink,
                                    sizingNotesSlides: slideText.filter(text => text.includes('Sizing Notes & Recommendations')).length,
                                    hasFinalSizingNote: slideText.some(text => text.includes('Sizing recommendation 50')),
                                    advisoryStyleCount: slideXml.reduce((count, text) => count + ((text.match(/val="B45309"/g) || []).length), 0),
                                    hasWorkflowSubtitle: slideText.some(text => text.includes('Sizer and Designer workflows')),
                                    hasReportScope: slideText.some(text => text.includes(window.__odinGetReportScopeNote().text)),
                                    hasGpuWorkerSizes: window.__odinGetReportState().sizerWorkloads
                                        .filter(w => w.gpuWorkerSummary).every(w =>
                                            w.gpuWorkerSummary.split('; ').every(pool => slideText.some(text => text.includes(pool)))),
                                    hasBmcGuidance: window.__odinGetBmcProxyGuidance().notes.every(note =>
                                        slideText.some(text => text.includes(note))),
                                    hasSeparateBmcSlide: slideText.some(text => text.includes('OEM/BMC Proxy Bypass')
                                        && window.__odinGetBmcProxyGuidance().notes.every(note => text.includes(note)))
                                        && slideText.filter(text => text.startsWith('Proxy Configuration'))
                                            .every(text => !text.includes(window.__odinGetBmcProxyGuidance().notes[0])),
                                    hasInfraContinuation: slideText.some(text =>
                                        text.includes('Infrastructure Network Configuration (continued)'))
                                        && slideText.some(text => text.includes('Planning note: management VLAN tagging')),
                                    infraDiagramBulletCount: (() => {
                                        const index = slideText.findIndex(text => text.startsWith('Infrastructure Network Configuration')
                                            && !text.includes('Infrastructure Network Configuration (continued)'));
                                        if (index < 0) return -1;
                                        const xml = new DOMParser().parseFromString(slideXml[index], 'application/xml');
                                        const body = Array.from(xml.getElementsByTagNameNS('*', 'sp')).find(shape =>
                                            Array.from(shape.getElementsByTagNameNS('*', 'cNvPr')).some(properties =>
                                                properties.getAttribute('name') === 'BulletsBody'));
                                        return body ? body.getElementsByTagNameNS('*', 'p').length : -1;
                                    })(),
                                    hasBmcGuidanceLinks: window.__odinGetBmcProxyGuidance().references.every(reference =>
                                        relationships.some(text => text.includes(reference.url))),
                                    hasRenderedBmcGuidance: window.__odinGetBmcProxyGuidance().notes.every(note =>
                                        document.getElementById('report-bmc-proxy-guidance').textContent.includes(note)),
                                    hasReservedRangeSlide: slideText.some(text => text.includes('Reserved IP Ranges - Manual Checks')
                                        && window.__odinGetReservedRangeManualChecks().notes.every(note => text.includes(note)))
                                        && window.__odinGetReservedRangeManualChecks().references.every(reference =>
                                            relationships.some(text => text.includes(reference.url))),
                                    bypassUnchanged: !window.__odinBuildProxyBypassList(window.__odinGetReportState())
                                        .some(entry => entry.includes('169.254'))
                                });
                            })().catch(fail);
                        };
                    }
                    return el;
                };

                timeoutId = setTimeout(() => fail(new Error('PPTX generation timed out after 30s')), 30000);
                try {
                    window.downloadReportPptx('default');
                } catch (error) {
                    fail(error);
                }
            });
        });

        // ZIP magic: PK\x03\x04 = 50 4b 03 04
        const ZIP_MAGIC = '50 4b 03 04';
        if (result.headHex !== ZIP_MAGIC) {
            throw new Error(`PPTX header is "${result.headHex}", expected "${ZIP_MAGIC}" (ZIP container)`);
        }
        if (result.size < 50 * 1024) {
            throw new Error(`PPTX size is ${result.size} bytes; expected > 50 KB (template + cover + 11 sections + closing slide)`);
        }
        if (!/^odin-configuration-report_.+\.pptx$/.test(result.filename || '')) {
            throw new Error(`Unexpected download filename: ${result.filename}`);
        }
        if (!result.hasTorToolLink) {
            throw new Error('Portable ToR Switch tool hyperlink is missing from slide relationships');
        }
        if (result.sizingNotesSlides !== 3 || !result.hasFinalSizingNote) {
            throw new Error(`Sizing notes were not preserved across 3 slides (slides=${result.sizingNotesSlides}, final=${result.hasFinalSizingNote})`);
        }
        if (result.advisoryStyleCount < 2) {
            throw new Error('Both minimum-fit and Single Node Advisory headings must retain amber styling');
        }
        if (!result.hasWorkflowSubtitle || !result.hasReportScope) {
            throw new Error('Workflow subtitle or report scope statement is missing from the presentation');
        }
        if (!result.hasGpuWorkerSizes) throw new Error('Supported GPU worker size details are missing from PowerPoint');
        if (!result.hasBmcGuidance || !result.hasBmcGuidanceLinks || !result.hasRenderedBmcGuidance || !result.bypassUnchanged) {
            throw new Error('OEM/BMC caveat must appear in HTML and PowerPoint with sources, without adding bypass ranges');
        }
        if (!result.hasReservedRangeSlide) {
            throw new Error('Reserved IP range manual checks slide is missing notes or reference links');
        }
        if (!result.hasSeparateBmcSlide || !result.hasInfraContinuation
            || result.infraDiagramBulletCount < 1 || result.infraDiagramBulletCount > 8) {
            throw new Error('Proxy/BMC guidance or infrastructure continuation layout regressed: ' + JSON.stringify({
                bmc: result.hasSeparateBmcSlide, continuation: result.hasInfraContinuation,
                diagramBullets: result.infraDiagramBulletCount
            }));
        }

        for (const proxy of ['proxy', 'no_proxy']) {
            if (proxy === 'no_proxy') {
                const noProxyPayload = JSON.parse(JSON.stringify(SEED_PAYLOAD));
                noProxyPayload.state.proxy = 'no_proxy';
                noProxyPayload.state.outbound = 'public';
                await page.goto(`file://${reportPath}#data=${Buffer.from(JSON.stringify(noProxyPayload)).toString('base64')}`,
                    { waitUntil: 'networkidle0', timeout: 60000 });
                await page.reload({ waitUntil: 'networkidle0' });
            }
            const displayed = await page.$('#report-bmc-proxy-guidance');
            if (Boolean(displayed) !== (proxy === 'proxy')) {
                throw new Error(`OEM/BMC caveat visibility does not match proxy mode: ${proxy}`);
            }
            for (const format of ['Markdown', 'Word']) {
                const hasGuidance = await page.evaluate(({ format, expectGuidance }) => new Promise((resolve, reject) => {
                    const originalClick = HTMLAnchorElement.prototype.click;
                    const timeout = setTimeout(() => {
                        HTMLAnchorElement.prototype.click = originalClick;
                        reject(new Error(format + ' report download timed out'));
                    }, 30000);
                    HTMLAnchorElement.prototype.click = function() {
                        if (!this.download.endsWith(format === 'Word' ? '.doc' : '.md')) {
                            return originalClick.call(this);
                        }
                        const url = this.href;
                        fetch(url).then(response => response.text()).then(content => {
                            const guidance = window.__odinGetBmcProxyGuidance();
                            const text = format === 'Word'
                                ? new DOMParser().parseFromString(content, 'text/html').body.textContent : content;
                            const present = guidance.notes.every(note => text.includes(note))
                                && guidance.references.every(reference => content.includes(reference.url));
                            const absent = !text.includes(guidance.title) && !text.includes('Remote NDIS');
                            const gpuSizesPresent = window.__odinGetReportState().sizerWorkloads
                                .filter(w => w.gpuWorkerSummary).every(w => text.includes(w.gpuWorkerSummary));
                            resolve((expectGuidance ? present : absent) && text.includes(window.__odinGetReportScopeNote().text) && gpuSizesPresent);
                        }).catch(reject).finally(() => {
                            clearTimeout(timeout);
                            HTMLAnchorElement.prototype.click = originalClick;
                        });
                    };
                    window['downloadReport' + format]();
                }), { format, expectGuidance: proxy === 'proxy' });
                if (!hasGuidance) throw new Error(`OEM/BMC guidance mismatch in ${format} export for ${proxy}`);
                console.log(`OEM/BMC ${format} export: ${proxy} OK`);
            }
        }

        console.log(`PPTX smoke test: OK — ${result.filename}, ${(result.size / 1024).toFixed(1)} KB, magic ${result.headHex}`);
        await browser.close();
        process.exit(0);
    } catch (err) {
        console.error('PPTX smoke test FAILED:', err.message);
        if (browser) {
            try { await browser.close(); } catch (_) { /* ignore */ }
        }
        process.exit(1);
    }
})();
