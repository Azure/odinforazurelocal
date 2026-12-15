const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = readFileSync(path.join(__dirname, 'check-npm-audit.js'), 'utf8');

function runAudit(options = {}) {
    const finding = {
        title: 'Unpatched development glob advisory',
        url: 'https://github.com/advisories/GHSA-fc5q-39xc-vjpf',
        severity: 'high',
        ...options.finding
    };
    const vulnerability = {
        severity: finding.severity,
        isDirect: false,
        nodes: ['node_modules/picomatch'],
        via: [finding],
        ...options.vulnerability
    };
    const report = options.report || {
        vulnerabilities: { [options.packageName || 'picomatch']: vulnerability }
    };
    const output = [];
    const exit = {};
    let status = 0;
    try {
        vm.runInNewContext(source, {
            console: {
                log: message => output.push(message),
                error: message => output.push(message)
            },
            process: {
                platform: process.platform,
                exit: code => { status = code; throw exit; }
            },
            require: name => {
                if (name === 'child_process') {
                    return { spawnSync: () => ({
                        status: options.commandStatus === undefined ? 1 : options.commandStatus,
                        stdout: options.stdout ?? JSON.stringify(report),
                        stderr: ''
                    }) };
                }
                throw new Error('Unexpected dependency: ' + name);
            }
        });
    } catch (error) {
        if (error !== exit) throw error;
    }
    return { status, output: output.join('\n') };
}

test('blocks the formerly exempt transitive picomatch advisory if reported again', () => {
    const result = runAudit();
    assert.equal(result.status, 1);
    assert.match(result.output, /Blocking npm audit advisories/);
    assert.match(result.output, /GHSA-fc5q-39xc-vjpf/);
    assert.doesNotMatch(result.output, /No high or critical npm audit advisories found/);
});

test('does not exempt another advisory, another package, or critical severity', () => {
    for (const options of [
        { finding: { url: 'https://github.com/advisories/GHSA-other-advisory' } },
        { packageName: 'another-package' },
        { finding: { severity: 'critical' } }
    ]) {
        assert.equal(runAudit(options).status, 1);
    }
});

test('reports every blocking advisory for the same package', () => {
    for (const severity of ['high', 'critical']) {
        const result = runAudit({
            vulnerability: {
                via: [
                    { title: 'Formerly exempt advisory', url: 'https://github.com/advisories/GHSA-fc5q-39xc-vjpf', severity: 'high' },
                    { title: 'Another advisory', url: 'https://github.com/advisories/GHSA-other-advisory', severity }
                ]
            }
        });
        assert.equal(result.status, 1);
        assert.match(result.output, /GHSA-fc5q-39xc-vjpf/);
        assert.match(result.output, /GHSA-other-advisory/);
    }
});

test('accepts a successful npm command with an empty vulnerability report', () => {
    const result = runAudit({ commandStatus: 0, report: { vulnerabilities: {} } });
    assert.equal(result.status, 0);
    assert.match(result.output, /No high or critical npm audit advisories found/);
});

test('accepts reports containing only low or moderate advisories', () => {
    for (const severity of ['low', 'moderate']) {
        for (const commandStatus of [0, 1]) {
            const result = runAudit({
                commandStatus,
                finding: { severity, url: 'https://github.com/advisories/GHSA-nonblocking' }
            });
            assert.equal(result.status, 0);
            assert.match(result.output, /No high or critical npm audit advisories found/);
        }
    }
});

test('rejects malformed vulnerability records and advisory entries without claiming a clean audit', () => {
    const advisory = { title: 'An advisory', severity: 'high', url: 'https://github.com/advisories/GHSA-other-advisory' };
    for (const vulnerability of [
        null, [], 'invalid', { severity: 'high' },
        { severity: 'high', via: null }, { severity: 'high', via: [] },
        { severity: 'high', via: 'picomatch' },
        { severity: 'unknown', via: [advisory] },
        ...[null, [], 1, {}, 'missing-package',
            { ...advisory, severity: undefined }, { ...advisory, severity: 'unknown' },
            { ...advisory, title: undefined }, { ...advisory, title: ' ' },
            { ...advisory, url: undefined }, { ...advisory, url: ' ' }
        ].map(finding => ({ severity: 'high', via: [finding] }))
    ]) {
        const result = runAudit({ report: { vulnerabilities: { picomatch: vulnerability } } });
        assert.equal(result.status, 1);
        assert.match(result.output, /malformed/);
        assert.doesNotMatch(result.output, /No high or critical npm audit advisories found/);
    }
});

test('blocks high and critical advisories reached through valid transitive references', () => {
    for (const severity of ['high', 'critical']) {
        const result = runAudit({
            report: {
                vulnerabilities: {
                    parent: { severity, via: ['picomatch'] },
                    picomatch: {
                        severity, isDirect: false, nodes: ['node_modules/picomatch'],
                        via: [{
                            title: 'Transitive advisory', severity,
                            url: 'https://github.com/advisories/GHSA-fc5q-39xc-vjpf'
                        }]
                    }
                }
            }
        });
        assert.equal(result.status, 1);
        assert.match(result.output, /Blocking npm audit advisories/);
        assert.doesNotMatch(result.output, /No high or critical npm audit advisories found/);
    }
});

test('rejects high-severity reports without an explaining advisory, including reference cycles', () => {
    for (const report of [
        { vulnerabilities: { parent: { severity: 'high', via: [{ title: 'Low advisory', severity: 'low', url: 'https://github.com/advisories/GHSA-low-only' }] } } },
        { vulnerabilities: { a: { severity: 'high', via: ['b'] }, b: { severity: 'high', via: ['a'] } } }
    ]) {
        const result = runAudit({ report });
        assert.equal(result.status, 1);
        assert.match(result.output, /unexplained high vulnerability/);
        assert.doesNotMatch(result.output, /No high or critical npm audit advisories found/);
    }
});

test('rejects audit endpoint errors, malformed reports, and failed commands', () => {
    for (const options of [
        { report: { error: { summary: 'HTTP 429' } } },
        { report: {} },
        { report: { vulnerabilities: [] } },
        { stdout: 'not JSON' },
        { commandStatus: null },
        { commandStatus: 2 }
    ]) {
        assert.equal(runAudit(options).status, 1);
    }
});
