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
const assert = require('node:assert/strict');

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

const { sizingNotes } = SEED_PAYLOAD.state.sizerHardware;
for (let i = 0; i < sizingNotes.length; i++) {
    const filler = i === 2 ? 'W' : i === 3 ? '\n\nAdditional detail' : ' Wide text <A&B> \u03a9 with explicit wrapping.\n';
    sizingNotes[i] = sizingNotes[i].padEnd(1999, filler) + '.';
}
sizingNotes[12] = sizingNotes[11];
const workloads = SEED_PAYLOAD.state.sizerWorkloads;
for (let i = 1; i <= 6; i++) {
    workloads.push({ ...workloads[2], name: `GPU group ${i} ` + 'long workload name '.repeat(8).trim(), totalVcpus: 100 + i });
}
const oversized = {
    ...workloads[2], name: 'Demo multi-slide GPU', totalVcpus: 107,
    gpuWorkerSummary: Array.from({ length: 48 }, (_, i) => `Demo GPU pool ${i + 1}`).join('; ')
};
workloads.push(oversized);

async function checkSanReports(page, reportPath) {
   const fc = {
       scenario: 'connected', architecture: 'disaggregated', nodes: '4',
       disaggStorageType: 'fc_san', disaggRackCount: 2, disaggNodesPerRack: 2,
       disaggSpineCount: 2, disaggPortCount: 4, daRackAware: true,
       witnessType: 'Disk', diskWitnessLunId: 'Demo-Witness-01',
       nodeSettings: ['Demo01', 'Demo02', 'Demo03', 'Demo04'].map(name => ({ name }))
   };
   const iscsi = {
       ...fc, nodes: '64', disaggRackCount: 4, disaggNodesPerRack: 16,
       disaggStorageType: 'iscsi_6nic', disaggPortCount: 6, daRackAware: false,
       witnessType: 'NoWitness', daIscsiAuth: 'CHAP',
       daIscsiNodes: Array.from({ length: 64 }, (_, i) => ({ ipA: `192.0.2.${i + 1}`, ipB: `198.51.100.${i + 1}` }))
   };
   for (const state of [fc, iscsi, { ...iscsi, daIscsiAuth: null }]) {
       const data = Buffer.from(JSON.stringify({ state })).toString('base64');
       await page.goto(`file://${reportPath}?san=${state.daIscsiAuth}#data=${data}`, { waitUntil: 'networkidle0' });
       const summary = await page.$eval('#report-summary', el => el.textContent);
       if (!state.daRackAware && !state.daIscsiAuth) {
           assert.doesNotMatch(summary, /Demo-Witness|iSCSI authentication|198\.51\.100\.64|Rack-aware SAN/);
           continue;
       }
       const expected = state.daRackAware
           ? ['Rack-aware SAN (preview)', 'Demo01, Demo02', 'Demo03, Demo04', 'synchronous replication', 'Demo-Witness-01', 'dedicated 1 GB', 'Disk witness']
           : ['iSCSI Configuration', 'CHAP', 'Path A: 192.0.2.1 ', 'Path B: 198.51.100.64'];
       expected.push('create-cluster-san');
       for (const format of ['HTML', 'Markdown', 'Word', 'Pptx']) {
           const text = format === 'HTML' ? summary : await page.evaluate(async format => {
               const original = HTMLAnchorElement.prototype.click;
               try {
                   const blob = await new Promise((resolve, reject) => {
                       const timer = setTimeout(() => reject(new Error(format + ' timed out')), 30000);
                       HTMLAnchorElement.prototype.click = function() {
                           clearTimeout(timer);
                           resolve(fetch(this.href).then(response => response.blob()));
                       };
                       window['downloadReport' + format]();
                   });
                   const parser = new DOMParser();
                   if (format === 'Pptx') {
                       const zip = await window.JSZip.loadAsync(blob);
                       const slides = await Promise.all(zip.file(/^ppt\/slides\/slide\d+\.xml$/).map(async file => {
                           const xml = parser.parseFromString(await file.async('string'), 'application/xml');
                           if (xml.querySelector('parsererror')) throw new Error('Invalid ' + file.name);
                           return xml.documentElement.textContent;
                       }));
                       return slides.join('\n');
                   }
                   const raw = await blob.text();
                   return format === 'Word' ? parser.parseFromString(raw, 'text/html').body.textContent : raw;
               } finally {
                   HTMLAnchorElement.prototype.click = original;
               }
           }, format);
           for (const term of expected) assert.ok(text.includes(term), `${format} missing ${term}`);
           if (!state.daRackAware) assert.ok(!text.includes(fc.diskWitnessLunId), `Stale witness in ${format}`);
       }
       if (state.daRackAware) {
           const rack = await page.$eval('#rack-diagram-container svg', svg => svg.textContent);
           for (const term of ['SAN Array A — Zone A', 'SAN Array B — Zone B', 'Synchronous replication']) {
               assert.ok(rack.includes(term), `Rack diagram missing ${term}`);
           }
       }
       console.log(`SAN report and exports: ${state.disaggStorageType} OK`);
   }
}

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
                                function parseXml(text) {
                                    const xml = new DOMParser().parseFromString(text, 'application/xml');
                                    if (xml.querySelector('parsererror')) throw new Error('Malformed PowerPoint XML');
                                    return xml;
                                }
                                const elements = (node, name) => Array.from(node.getElementsByTagNameNS('*', name));
                                const presentation = parseXml(await zip.file('ppt/presentation.xml').async('string'));
                                const rels = parseXml(await zip.file('ppt/_rels/presentation.xml.rels').async('string'));
                                const targets = new Map(elements(rels, 'Relationship').map(rel => [rel.getAttribute('Id'), rel.getAttribute('Target')]));
                                const slideNames = elements(presentation, 'sldId').map(id => {
                                    const target = targets.get(id.getAttribute('r:id'));
                                    if (!target || !zip.file('ppt/' + target)) throw new Error('Missing slide relationship');
                                    return 'ppt/' + target;
                                });
                                const slideXml = await Promise.all(slideNames.map(name => zip.file(name).async('string')));
                                const notes = [];
                                const groups = [];
                                let advisoryStyleCount = 0;
                                const slideText = slideXml.map(text => {
                                    const xml = parseXml(text);
                                    const full = xml.documentElement.textContent || '';
                                    const isNotes = full.startsWith('Sizing Notes & Recommendations');
                                    if (!isNotes && !full.startsWith('Workloads')) return full;
                                    const body = elements(xml, 'sp').find(shape => elements(shape, 'cNvPr')[0].getAttribute('name') === 'BulletsBody');
                                    const paragraphs = elements(body, 'p');
                                    if (!paragraphs.length) throw new Error('Empty Sizer slide');
                                    const lines = [];
                                    for (const p of paragraphs) {
                                        const value = Array.from(p.children).map(child =>
                                            child.localName === 'br' ? '\n' : child.textContent).join('');
                                        if (isNotes) {
                                            if (elements(p, 'buNone').length) notes[notes.length - 1] += value;
                                            else notes.push(value);
                                            for (const run of elements(p, 'r')) {
                                                if (run.textContent === 'Advisory' && elements(run, 'rPr')[0].getAttribute('b') === '1'
                                                    && elements(run, 'srgbClr')[0].getAttribute('val') === 'F59E0B') advisoryStyleCount++;
                                            }
                                        } else lines.push(value);
                                    }
                                    if (!isNotes) groups.push(lines);
                                    return full;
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
                                    notes, groups, advisoryStyleCount,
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
        assert.equal(result.notes.length, sizingNotes.length);
        sizingNotes.forEach((note, i) => assert.equal(result.notes[i], note, `Sizing note ${i + 1} changed`));
        assert.ok(result.groups.length > 1, 'Workloads need continuation slides');
        const firstOversized = result.groups.findIndex(page => page[0].startsWith(oversized.name + ' ('));
        assert.ok(firstOversized >= 0);
        const continued = result.groups.slice(firstOversized + 1);
        assert.ok(continued.length >= 2);
        for (const page of continued) {
            assert.equal(page[0], oversized.name + ' (continued)');
            assert.ok(page.length > 1, 'Continuation label needs workload details');
        }
        const rows = result.groups.flatMap((page, i) => i > firstOversized ? page.slice(1) : page);
        for (const workload of workloads) {
            const headline = rows.shift();
            assert.ok(headline.startsWith(workload.name + ' ('), `Missing workload ${workload.name}`);
            const group = result.groups.find(page => page.includes(headline));
            if (workload.gpuWorkerSummary) {
                for (const pool of workload.gpuWorkerSummary.split('; ')) assert.equal(rows.shift(), pool);
                assert.equal(rows.shift(), 'GPU Type: l40s (DDA)');
            }
            const subtotal = rows.shift();
            assert.ok(subtotal.startsWith(`Subtotal: ${workload.totalVcpus} vCPUs`));
            if (workload === oversized) {
                assert.deepEqual(continued.at(-1).slice(-2), ['GPU Type: l40s (DDA)', subtotal]);
            } else {
                assert.ok(group.includes(subtotal), 'Workload split despite fitting on one slide');
            }
        }
        assert.equal(rows.length, 0);
        if (result.advisoryStyleCount !== 2) {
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
        await checkSanReports(page, reportPath);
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
