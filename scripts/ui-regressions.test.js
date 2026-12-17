const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const vm = require('node:vm');
const { chromium, expect } = require('@playwright/test');
const { startTestServer } = require('./browser-test-harness.js');

let browser;
let server;
const artifacts = path.resolve('test-results', 'ui');

before(async () => {
    server = await startTestServer(process.cwd());
    const puppeteer = await import('puppeteer');
    browser = await chromium.launch({
        executablePath: await puppeteer.executablePath(),
        headless: true,
        args: ['--no-sandbox']
    });
    await fs.mkdir(artifacts, { recursive: true });
});

after(async () => {
    if (browser) await browser.close();
    if (server) await server.close();
});

async function visit(t, route, run, beforeNavigate) {
    console.log('UI:', t.name);
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const diagnostics = { pageErrors: [], failedRequests: [], failedResponses: [], consoleErrors: [] };
    context.on('response', response => {
        if (response.status() >= 400 && response.url().startsWith(server.url)) {
            diagnostics.failedResponses.push({ url: response.url(), status: response.status() });
        }
    });
    context.on('page', page => {
        page.setDefaultTimeout(10000);
        page.on('pageerror', error => diagnostics.pageErrors.push(error.message));
        page.on('requestfailed', request => {
            if (request.url().startsWith(server.url)) {
                diagnostics.failedRequests.push({ url: request.url(), error: request.failure() });
            }
        });
        page.on('console', message => {
            if (message.type() === 'error') diagnostics.consoleErrors.push(message.text());
        });
    });
    const page = await context.newPage();
    try {
        if (beforeNavigate) await beforeNavigate(page);
        await page.goto(server.url + route);
        await run(page, context);
        assert.deepEqual(diagnostics.pageErrors, [], 'No uncaught exceptions on the real page');
        assert.deepEqual(diagnostics.failedRequests, [], 'No failed same-origin requests');
        assert.deepEqual(diagnostics.failedResponses, [], 'No same-origin HTTP errors');
        assert.deepEqual(diagnostics.consoleErrors, [], 'No browser console errors');
    } catch (error) {
        const name = t.name.replace(/[^a-z0-9-]+/gi, '-');
        const evidence = await Promise.allSettled([
            page.screenshot({ path: path.join(artifacts, name + '.png'), fullPage: true, timeout: 5000 }),
            fs.writeFile(path.join(artifacts, name + '.json'), JSON.stringify(diagnostics, null, 2))
        ]);
        evidence.filter(result => result.status === 'rejected').forEach(result => t.diagnostic('Failure artifact: ' + result.reason));
        throw error;
    } finally {
        await context.close();
    }
}

async function loadTemplate(page, name) {
    await page.getByRole('button', { name: /Load Example Configuration Template/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: new RegExp('^' + name) }).click();
    await expect(page.locator('#wizard-progress-text')).toContainText('100%');
    await expect(page.locator('#generate-report-btn')).toBeEnabled();
}

async function edit(input, value) {
    await input.fill(value);
    await input.press('Tab');
}

async function openOutput(page, button) {
    const [output] = await Promise.all([page.waitForEvent('popup'), page.locator(button).click()]);
    await output.waitForLoadState();
    const skip = output.getByRole('button', { name: 'Skip', exact: true });
    if (await skip.isVisible()) await skip.click();
    return output;
}

async function downloadText(page, button) {
    const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
    return fs.readFile(await download.path(), 'utf8');
}

test('Selected Designer cards retain keyboard focus styling', async t => {
    await visit(t, '/index.html?ui=card-focus', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        const connected = page.locator('#step-1 [data-value="connected"]');
        const disconnected = page.locator('#step-1 [data-value="disconnected"]');
        for (const width of [1280, 768, 375]) {
            await page.setViewportSize({ width, height: 900 });
            for (let theme = 0; theme < 2; theme++) {
                await connected.click();
                await page.mouse.move(0, 0);
                await disconnected.focus();
                await page.keyboard.press('Shift+Tab');
                await expect(connected).toBeFocused();
                await expect(connected).toHaveAttribute('aria-pressed', 'true');
                await expect(connected).toHaveCSS('outline-style', 'solid');
                await page.keyboard.press('Tab');
                await page.keyboard.press('Space');
                await expect(disconnected).toHaveAttribute('aria-pressed', 'true');
                await connected.press('Enter');
                await expect(connected).toHaveAttribute('aria-pressed', 'true');
                await page.locator('#theme-toggle').click();
            }
        }
        await page.emulateMedia({ forcedColors: 'active' });
        await disconnected.focus();
        await page.keyboard.press('Shift+Tab');
        await expect(connected).toHaveCSS('outline-style', 'solid');
    });
});

test('Outbound guide reveals Copy on hover, keyboard focus and touch', async t => {
    await visit(t, '/docs/outbound-connectivity/', async (page, context) => {
        const block = page.locator('.code-block').first();
        const copy = block.getByRole('button', { name: /Copy/ });
        await expect(copy).toHaveCSS('opacity', '0');
        await block.evaluate(el => el.scrollIntoView({ behavior: 'instant', block: 'center' }));
        await block.hover();
        await expect(copy).toHaveCSS('opacity', '1');
        await copy.focus();
        await page.mouse.move(0, 0);
        await expect(copy).toHaveCSS('opacity', '1');
        await page.keyboard.press('Tab');
        await expect(copy).toHaveCSS('opacity', '0');
        await page.keyboard.press('Shift+Tab');
        await expect(copy).toBeFocused();
        await expect(copy).toHaveCSS('opacity', '1');
        await page.keyboard.press('Tab');
        await expect(copy).toHaveCSS('opacity', '0');
        await page.setViewportSize({ width: 375, height: 667 });
        const session = await context.newCDPSession(page);
        await session.send('Emulation.setTouchEmulationEnabled', { enabled: true });
        await expect(copy).toHaveCSS('opacity', '1');
    });
});

test('Outbound guide keeps focus in named diagram dialogs and restores the opener', async t => {
    await visit(t, '/docs/outbound-connectivity/', async page => {
        const container = page.locator('.diagram-container').first();
        const image = container.locator('.diagram');
        const expand = container.getByRole('button', { name: 'View larger diagram' });
        const dialog = page.getByRole('dialog', { name: await image.getAttribute('alt') });
        const close = dialog.getByRole('button', { name: 'Close diagram' });
        await expand.press('Enter');
        await expect(close).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(dialog.locator('.close-btn')).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(close).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(dialog.getByRole('button', { name: /Download SVG/ })).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(expand).toBeFocused();
        await image.click();
        await close.click();
        await expect(expand).toBeFocused();
    });
});

test('Outbound guide prints diagrams without changing their screen styles', async t => {
    await visit(t, '/docs/outbound-connectivity/', async page => {
        const diagram = page.locator('.diagram-container.private-path').first();
        const styles = () => diagram.evaluate(el => [el.style.cssText, getComputedStyle(el).background, getComputedStyle(el).border]);
        const screen = await styles();
        await page.emulateMedia({ media: 'print' });
        await expect(diagram).toHaveCSS('background-image', 'none');
        await expect(diagram).toHaveCSS('background-color', 'rgb(255, 255, 255)');
        await page.pdf();
        await page.emulateMedia({ media: 'screen' });
        assert.deepEqual(await styles(), screen);
    });
});

test('Outbound guide reveals keyboard actions and sizes embedded navigation', async t => {
    await visit(t, '/docs/outbound-connectivity/', async page => {
        const actions = page.locator('.image-actions:visible').first();
        await actions.locator('.download-btn').focus();
        await page.keyboard.press('Shift+Tab');
        await expect(actions.locator('.expand-btn')).toBeFocused();
        await expect(actions).toHaveCSS('opacity', '1');
        await page.keyboard.press('Tab');
        await expect(actions.locator('.download-btn')).toBeFocused();
        await expect(actions).toHaveCSS('opacity', '1');
        await page.keyboard.press('Tab');
        await expect(actions).toHaveCSS('opacity', '0');
        await page.setViewportSize({ width: 375, height: 667 });
        const menu = page.getByRole('button', { name: 'Toggle guide navigation' });
        const bar = await page.locator('.odin-tab-nav').boundingBox();
        await expect(menu).toBeVisible();
        assert.ok((await menu.boundingBox()).y >= bar.y + bar.height);
        await menu.click();
        await expect(page.locator('.sidebar')).toBeVisible();
        await menu.click();
        await expect(page.locator('.sidebar')).toBeHidden();
        await page.setContent(`<iframe src="${server.url}/docs/outbound-connectivity/" style="width:100vw;height:100vh;border:0"></iframe>`);
        const sidebar = page.frameLocator('iframe').locator('body.in-iframe .sidebar');
        for (const width of [375, 768, 769, 1440]) {
            await page.setViewportSize({ width, height: 1024 });
            await expect(sidebar).toHaveCSS('position', width <= 768 ? 'relative' : 'fixed');
            const toggle = page.frameLocator('iframe').locator('.menu-toggle');
            if (width <= 768) {
                await expect(toggle).toHaveCSS('top', '10px');
                await toggle.click();
                await expect(sidebar).toBeVisible();
                await toggle.click();
            } else {
                await expect(toggle).toBeHidden();
            }
            const height = await sidebar.evaluate(el => el.offsetHeight);
            if (width <= 768) assert.ok(height < 1024, `Mobile sidebar: ${height}px`);
            else assert.equal(height, 1024);
        }
    });
});

test('Sizer populated statistics and keyboard-accessible workload actions fit narrow screens', async t => {
    await visit(t, '/sizer/?ui=workload-actions', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await expect(page.locator('#page-statistics .stat-value')).toHaveText(Array(7).fill('123,456'));
        const header = page.locator('.workload-scenarios-header');
        const actions = header.getByRole('button');
        await expect(actions).toHaveCount(5);
        for (const [width, height] of [[375, 667], [320, 568], [768, 1024], [1024, 768], [1200, 900], [1280, 900], [1440, 900]]) {
            await page.setViewportSize({ width, height });
            for (let theme = 0; theme < 2; theme++) {
                const { scrollWidth, clientWidth } = await page.locator('html').evaluate(el =>
                    ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }));
                assert.ok(scrollWidth <= clientWidth, `Sizer is ${scrollWidth}px wide at ${clientWidth}px`);
                const stats = await page.locator('.stats-container').boundingBox();
                assert.ok(stats.x >= 0 && stats.x + stats.width <= clientWidth, `Statistics clipped at ${width}px`);
                const clipped = await page.locator('.odin-tab-container').evaluate(nav => {
                    const bar = nav.getBoundingClientRect();
                    return Array.from(nav.children).filter(control => {
                        const box = control.getBoundingClientRect();
                        return box.top < bar.top || box.bottom > bar.bottom || box.left < 0 || box.right > document.documentElement.clientWidth;
                    }).map(control => control.id || control.textContent.trim());
                });
                assert.deepEqual(clipped, [], `Navigation outside the bar at ${width}px: ${clipped.join(', ')}`);
                await expect(page.locator('#nav-optout-checkbox')).toHaveAccessibleName('Page views opt-out');
                await expect(page.locator('#nav-optout')).toBeInViewport({ ratio: 1 });
                const bounds = await header.boundingBox();
                await header.getByRole('link').focus();
                for (const button of await actions.all()) {
                    const box = await button.boundingBox();
                    assert.ok(box.x >= bounds.x - 1 && box.x + box.width <= bounds.x + bounds.width + 1);
                    if (await button.isEnabled()) {
                        await page.keyboard.press('Tab');
                        await expect(button).toBeFocused();
                    }
                }
                await page.locator('#theme-toggle').click();
            }
        }
    }, async page => {
        // Supply counters before the SDK loads so the layout never depends on live analytics.
        await page.route('**/firebasejs/*/firebase-*-compat.js', route => route.fulfill({
            contentType: 'application/javascript',
            body: `
                window.firebase = {
                    apps: [{}],
                    database: () => ({
                        ref: () => ({
                            set: async () => {},
                            once: async () => ({ val: () => ({
                                pageViews: 123456,
                                formCompletions: {
                                    designDocument: 123456, armDeployment: 123456, sizerCalculation: 123456,
                                    switchConfigGenerated: 123456, qosAuditAnalyzed: 123456, s2dCalculation: 123456
                                }
                            }) })
                        })
                    })
                };
                firebase.database.ServerValue = { increment: value => value };
            `
        }));
    });
});

test('Sizer dialog close controls have descriptive names and support keyboard activation', async t => {
    await visit(t, '/sizer/?ui=dialog-names', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        const vm = page.locator('[data-workload-type="vm"]');
        await vm.click();
        await page.getByRole('button', { name: 'Close workload dialog' }).press('Enter');
        await expect(page.locator('#add-workload-modal')).toBeHidden();
        await expect(vm).toBeFocused();
        await vm.click();
        await page.locator('#modal-submit-btn').click();
        await vm.click();
        await page.locator('#modal-submit-btn').click();
        const secondEdit = page.locator('#workloads-list').getByTitle('Edit', { exact: true }).nth(1);
        const modal = page.locator('#add-workload-modal');
        await secondEdit.click();
        await expect(modal).toHaveCSS('opacity', '1');
        await page.keyboard.press('Escape');
        await expect(modal).toBeHidden();
        await expect(secondEdit).toBeFocused();
        await secondEdit.press('Enter');
        await expect(modal).toHaveCSS('opacity', '1');
        await page.locator('#workload-name').fill('Updated second VM');
        const update = modal.getByRole('button', { name: 'Update Workload', exact: true });
        await update.focus();
        await expect(update).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(modal).toBeHidden();
        await expect(page.locator('#workloads-list')).toContainText('Updated second VM');
        await expect(secondEdit).toBeFocused();
        for (const [choice, label] of [[/^Connected/, 'Close region picker dialog'], [/^Disconnected/, 'Close Autonomous Cloud Endpoint dialog']]) {
            const trigger = page.getByRole('button', { name: /Configure in Designer/ });
            for (const key of ['Space', 'Escape']) {
                await trigger.click();
                await page.locator('#connectivity-choice-overlay').getByRole('button', { name: choice }).click();
                const close = page.getByRole('button', { name: label });
                await close.focus();
                await page.keyboard.press('Shift+Tab');
                await page.keyboard.press('Tab');
                await expect(close).toBeFocused();
                await page.keyboard.press(key);
                await expect(close).toBeHidden();
                await expect(trigger).toBeFocused();
            }
        }
    });
});

test('Sizer GA workloads retain scoped caveats through Add, Edit and Delete', { timeout: 120000 }, async t => {
    await visit(t, '/sizer/?ui=workload-availability', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await page.getByTitle('Reset all workloads and settings', { exact: true }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Reset Sizer', exact: true }).click();
        const modal = page.locator('#add-workload-modal');
        for (const type of ['foundry', 'edgerag', 'videoindexer', 'ghel']) {
            const card = page.locator('[data-workload-type="' + type + '"]');
            await expect(card.locator('.workload-preview-badge')).toHaveCount(0);
            await expect(card).not.toHaveAttribute('data-tooltip', /\(Public Preview\)|\(Preview\)/);
            await card.click();
            const skip = page.getByRole('button', { name: 'Skip', exact: true });
            if (await skip.isVisible()) await skip.click();
            await expect(modal).toBeVisible();
            await expect(page.locator('#modal-title')).not.toContainText('Preview');
            await expect(modal).toContainText('Generally available');
            await expect(modal.locator('a[href*="PreviewRequest"], a[href*="forms.office.com"], a[href*="FoundryLoca_Techcommunity_Build_blog"], a[href*="previewMessage"]')).toHaveCount(0);
            if (type === 'foundry') {
                await expect(modal).toContainText('Content safety guardrails and ARM64 workload support remain in preview');
            } else if (type === 'edgerag') {
                await expect(modal).toContainText('Agent Service, managed knowledge-base connections, SQL knowledge sources and disconnected operations remain in preview');
                await page.locator('#edgerag-deployment-mode').selectOption('knowledge');
                await page.locator('#edgerag-deployment-mode').selectOption('combined');
                await expect(page.locator('#edgerag-deployment-mode option:checked')).toContainText('Agent Service preview');
            } else if (type === 'videoindexer') {
                await expect(modal).toContainText('Subscription must be approved');
                await expect(modal.locator('a[href="https://aka.ms/vi-register"]')).toHaveCount(1);
            }
            for (const width of [1280, 768, 375]) {
                await page.setViewportSize({ width, height: width === 375 ? 667 : 900 });
                for (let theme = 0; theme < 2; theme++) {
                    assert.ok(await modal.evaluate(element => element.scrollWidth <= element.clientWidth + 1),
                        type + ' dialog does not overflow horizontally at ' + width + 'px');
                    await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
                    await page.locator('#theme-toggle').click();
                    await card.click();
                    await expect(modal).toBeVisible();
                }
            }
            await page.setViewportSize({ width: 1280, height: 900 });
            await edit(page.locator('#workload-name'), 'Demo GA ' + type);
            await page.locator('#modal-submit-btn').click();
            await expect(modal).not.toBeVisible();
            await expect(page.locator('#workloads-list')).toContainText('Demo GA ' + type);
            await page.locator('#workloads-list').getByTitle('Edit', { exact: true }).click();
            await expect(page.locator('#modal-title')).not.toContainText('Preview');
            await expect(modal).toContainText('Generally available');
            await expect(page.locator('#workload-name')).toHaveValue('Demo GA ' + type);
            await page.locator('#modal-submit-btn').click();
            page.once('dialog', dialog => dialog.accept());
            await page.locator('#workloads-list').getByTitle('Delete', { exact: true }).click();
            await expect(page.locator('#workloads-list')).not.toContainText('Demo GA ' + type);
        }
        await page.getByRole('button', { name: /What's New/ }).click();
        const changelog = page.getByRole('dialog', { name: "What's New", exact: true });
        await expect(changelog).toContainText('Current workload availability');
        const listStyles = await changelog.locator('ul').evaluateAll(lists => lists.slice(0, 3).map(list => {
            const style = getComputedStyle(list);
            return [style.paddingLeft, style.marginTop, style.fontSize, style.color];
        }));
        assert.deepEqual(listStyles[0], listStyles[2]);
        assert.deepEqual(listStyles[1], listStyles[2]);
        const latestRelease = changelog.locator('h4').first().locator('..');
        await expect(latestRelease).toContainText('Version 0.23.13');
        await expect(latestRelease).toContainText('December 17, 2026');
        await expect(latestRelease).toContainText('Sizer 3D racks');
        await expect(latestRelease).toContainText('ARM fields');
        await expect(latestRelease).toContainText('Outbound guide');
        const previousRelease = changelog.locator('h4').nth(1).locator('..');
        await expect(previousRelease).toContainText('Version 0.23.12');
        await expect(previousRelease).toContainText('December 15, 2026');
        await expect(previousRelease).toContainText('PowerPoint exports');
        await expect(changelog.locator('h4').nth(2).locator('..')).toContainText('rack-aware FC SAN');
        await expect(latestRelease).not.toContainText('Unreleased');
        await expect(changelog.getByRole('link', { name: '#326', exact: true }))
            .toHaveAttribute('href', 'https://github.com/Azure/odinforazurelocal/issues/326');
        await changelog.getByRole('button', { name: "Close What's New", exact: true }).click();
    });
});

test('Reference architecture GA labels reach rendered guidance and PowerPoint', { timeout: 90000 }, async t => {
    await visit(t, '/docs/reference-architectures/?ui=workload-availability', async page => {
        const startupLogos = [];
        await page.route('**/js/docs-theme.js', async route => {
            startupLogos.push(await page.locator('.odin-tab-logo img').getAttribute('src'));
            await route.continue();
        });
        // Expose canceled startup-logo requests when restoring the saved light theme.
        await page.route('**/images/odin-logo*.png', async route => {
            await new Promise(resolve => setTimeout(resolve, 200));
            await route.continue();
        });
        for (const purpose of ['github-enterprise-local', 'foundry-local']) {
            const card = page.locator('#purpose-grid [data-value="' + purpose + '"]');
            await expect(card.locator('.purpose-badge')).toHaveCount(0);
            await card.click();
            await expect(card).toHaveAttribute('aria-checked', 'true');
            await expect(page.locator('#preview-notes')).toContainText('generally available');
            await expect(page.locator('#preview-notes')).not.toContainText('Public Preview');
            await card.click();
            await expect(card).toHaveAttribute('aria-checked', 'false');
            await card.focus();
            await page.keyboard.press('Space');
            await expect(card).toHaveAttribute('aria-checked', 'true');
        }
        for (const width of [1280, 768, 375]) {
            await page.setViewportSize({ width, height: width === 375 ? 667 : 900 });
            for (let theme = 0; theme < 2; theme++) {
                const siteToggle = page.locator('#theme-toggle');
                const diagramToggle = page.locator('#preview-theme-toggle');
                const diagramTheme = await diagramToggle.getAttribute('aria-pressed');
                await siteToggle.focus();
                await siteToggle.press('Enter');
                await page.locator('.odin-tab-logo img').evaluate(img => img.decode());
                await expect(page.locator('body')).toHaveCSS('background-color', theme === 0 ? 'rgb(245, 245, 245)' : 'rgb(0, 0, 0)');
                await expect(diagramToggle).toHaveAttribute('aria-pressed', diagramTheme);
                await expect(page.locator('.preview-zoom-btn').first()).toHaveCSS('color', 'rgb(255, 255, 255)');
                for (const purpose of ['github-enterprise-local', 'foundry-local']) {
                    const card = page.locator('#purpose-grid [data-value="' + purpose + '"]');
                    assert.ok(await card.evaluate(element => element.scrollWidth <= element.clientWidth + 1),
                        purpose + ' card does not overflow at ' + width + 'px');
                }
                await page.locator('#preview-theme-toggle').click();
            }
        }
        const [download] = await Promise.all([
            page.waitForEvent('download'),
            page.locator('#download-pptx').click()
        ]);
        const JSZip = require(path.resolve('vendor', 'jszip-3.10.1.min.js'));
        const zip = await JSZip.loadAsync(await fs.readFile(await download.path()));
        const names = Object.keys(zip.files).filter(name => /^ppt\/(slides|notesSlides)\/.*\.xml$/.test(name));
        assert.ok(names.length > 0, 'PowerPoint contains slides');
        const content = (await Promise.all(names.map(name => zip.file(name).async('string')))).join('\n');
        assert.match(content, /GitHub Enterprise Local is generally available/);
        assert.match(content, /core Agentic Retrieval are generally available/);
        assert.match(content, /Agent Service.*remain in preview/);
        assert.doesNotMatch(content, /Public Preview|\(preview\)/);
        await page.locator('#theme-toggle').click();
        await page.locator('.odin-tab-logo img').evaluate(img => img.decode());
        await page.reload();
        assert.deepEqual(startupLogos, ['../../images/odin-logo-white-background.png'],
            'Reload starts with the saved light-theme logo before applying the documentation theme');
        await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(245, 245, 245)');
        await expect(page.locator('.odin-tab-logo img')).toHaveAttribute('src', /\/images\/odin-logo-white-background\.png$/);
        await page.goto(new URL('../outbound-connectivity/', page.url()).href);
        assert.deepEqual(startupLogos, Array(2).fill('../../images/odin-logo-white-background.png'),
            'Both documentation pages start with the saved light-theme logo');
        await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(245, 245, 245)');
        await page.locator('#theme-toggle').click();
        await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
        await page.locator('.odin-tab-logo img').evaluate(img => img.decode());
    });
});

test('Capacity Runway cannot promise growth when reservations exhaust workload memory', async t => {
    await visit(t, '/sizer/?ui=no-workload-memory', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await page.locator('[data-workload-type="vm"]').click();
        await page.locator('#vm-input-mode').selectOption('total');
        await edit(page.locator('#vm-memory'), '4');
        await page.locator('#modal-submit-btn').click();
        await page.locator('#node-count').selectOption('2');
        await page.locator('#node-memory').selectOption('64');
        await page.locator('#storage-config').selectOption('hybrid');
        await page.locator('#cache-disk-count').selectOption('2');
        await page.locator('#growth-projection-section summary').click();
        const runway = page.locator('#growth-projection-content');
        for (const size of ['1.92', '3.84']) {
            await page.locator('#cache-disk-size').selectOption(size);
            await expect(page.locator('#memory-total')).toHaveText('0');
            await expect(runway).toContainText('No workload memory available');
            await expect(runway).not.toContainText('5+ years');
        }
        await page.locator('#node-memory').selectOption('128');
        await expect(page.locator('#memory-total')).toHaveText('49');
        await expect(runway).toContainText('5+ years');
    });
});

test('Sizer reserves ARB update memory once per instance through sizing and handoff', { timeout: 120000 }, async t => {
    await visit(t, '/sizer/?ui=arb-update-memory', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await page.locator('#future-growth').selectOption('0');
        await page.locator('[data-workload-type="vm"]').click();
        await page.locator('#vm-input-mode').selectOption('total');
        await edit(page.locator('#workload-name'), 'Demo ARB update headroom');
        await edit(page.locator('#vm-vcpus'), '16');
        await edit(page.locator('#vm-memory'), '208');
        await edit(page.locator('#vm-storage'), '100');
        await page.locator('#modal-submit-btn').click();
        await page.locator('#node-memory').selectOption('256');
        await page.locator('#node-count').selectOption('2');
        await expect(page.locator('#memory-total')).toHaveText('208');
        await page.locator('#hardware-breakdown summary').click();
        await expect(page.locator('#per-node-memory')).toHaveText('256 GB');
        await expect(page.locator('#per-node-overhead')).toContainText('16 GB for Azure Resource Bridge per instance (8 GB steady-state + 8 GB during solution updates)');
        await expect(page.locator('#sizing-notes')).toContainText('8 GB memory and 4 vCPUs per cluster for steady-state running');
        await expect(page.locator('#sizing-notes')).toContainText('MocArb');
        await page.locator('#host-overhead-section summary').click();
        const overhead = page.locator('#host-overhead-content');
        await expect(overhead).toContainText('Total ARB memory reserved per instance (8 + 8)');
        await expect(overhead).toContainText('16 GB ARB');
        await expect(overhead).toContainText('before removing the existing VM');
        for (const width of [1280, 768, 375]) {
            await page.setViewportSize({ width, height: width === 375 ? 667 : 900 });
            for (let theme = 0; theme < 2; theme++) {
                assert.ok(await overhead.evaluate(element => element.scrollWidth <= element.clientWidth + 1),
                    'ARB explanation does not overflow at ' + width + 'px');
                await page.locator('#theme-toggle').click();
            }
        }
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.locator('#workloads-list').getByTitle('Edit', { exact: true }).click();
        await edit(page.locator('#vm-memory'), '216');
        await page.locator('#modal-submit-btn').click();
        await expect(page.locator('#node-count')).toHaveValue('2');
        await expect(page.locator('#node-memory')).toHaveValue('256');
        await expect(page.locator('#per-node-memory')).toHaveText('264 GB');
        await expect(page.locator('#memory-total')).toHaveText('208');
        await expect(page.locator('#sizing-notes')).toContainText('exceeds sized memory (256 GB)');
        await page.locator('#workloads-list').getByTitle('Edit', { exact: true }).click();
        await edit(page.locator('#vm-memory'), '190');
        await page.locator('#modal-submit-btn').click();
        await page.locator('#future-growth').selectOption('10');
        await page.locator('#growth-projection-section summary').click();
        const runway = page.locator('#growth-projection-content');
        const currentPeak = runway.getByRole('row', { name: /^Now / }).getByRole('cell').last();
        await expect(currentPeak).toContainText('91%');
        await expect(runway).toContainText('Already at capacity');
        await page.locator('#node-count').selectOption('3');
        await expect(currentPeak).toContainText('44%');
        await expect(runway).toContainText('Capacity runway: 5+ years');
        await page.locator('#node-count').selectOption('2');
        await expect(currentPeak).toContainText('91%');
        await expect(runway).toContainText('Already at capacity');
        await page.locator('#future-growth').selectOption('0');
        await page.locator('#workloads-list').getByTitle('Edit', { exact: true }).click();
        await edit(page.locator('#vm-memory'), '208');
        await page.locator('#modal-submit-btn').click();
        await expect(page.locator('#per-node-memory')).toHaveText('256 GB');
        await page.locator('#cluster-type').selectOption('single');
        await expect(page.locator('#node-count')).toHaveValue('1');
        await expect(page.locator('#memory-total')).toHaveText('208');
        await expect(page.locator('#per-node-memory')).toHaveText('256 GB');
        await page.locator('#cluster-type').selectOption('standard');
        await page.locator('#node-count').selectOption('3');
        await expect(page.locator('#memory-total')).toHaveText('432');
        await expect(page.locator('#per-node-memory')).toHaveText('144 GB');
        await page.locator('#cluster-type').selectOption('disaggregated');
        const nodes = Number(await page.locator('#node-count').inputValue());
        await expect(page.locator('#node-memory')).toHaveValue('256');
        await expect(page.locator('#memory-total')).toHaveText(String(232 * (nodes - 1) - 16));
        await expect(page.locator('#per-node-memory')).toHaveText((Math.ceil(224 / (nodes - 1)) + 24) + ' GB');
        await expect(page.locator('#sizing-notes')).toContainText('16 GB total ARB memory per instance');
        await page.locator('#cluster-type').selectOption('standard');
        await page.locator('#node-count').selectOption('3');
        await page.locator('#instance-count').selectOption('4');
        await expect(page.locator('#multi-instance-summary')).toBeVisible();
        await expect(page.locator('#memory-total')).toHaveText('432');
        await expect(page.locator('#per-node-memory')).toHaveText('144 GB');
        await page.locator('#instance-count').selectOption('1');
        const word = await downloadText(page, page.getByTitle('Download as Word document', { exact: true }));
        assert.match(word, /8 GB memory and 4 vCPUs per cluster for steady-state running/);
        assert.match(word, /8 GB of additional memory during solution updates/);
        assert.match(word, /16 GB total ARB memory per instance/);
        await page.getByRole('button', { name: /Configure in Designer/ }).click();
        await page.locator('#connectivity-choice-overlay').getByRole('button', { name: /^Connected/ }).click();
        await page.getByRole('button', { name: 'West Europe', exact: true }).click();
        await page.waitForURL(/from=sizer/);
        const skip = page.getByRole('button', { name: 'Skip', exact: true });
        if (await skip.isVisible()) await skip.click();
        await expect(page.locator('#sizer-import-banner')).toBeVisible();
        await page.getByRole('button', { name: '💾 Export', exact: true }).click();
        const designer = JSON.parse(await downloadText(page, page.getByRole('dialog').getByRole('button', { name: 'Export JSON', exact: true })));
        const notes = JSON.stringify(designer.state.sizerHardware.sizingNotes);
        assert.match(notes, /MocArb/);
        assert.match(notes, /16 GB total ARB memory per instance/);
    });
});

for (const dismissal of ['Skip', 'Get Started', 'Escape']) {
    test('Designer ' + dismissal + ' preserves Import without a reload', { timeout: 60000 }, async t => {
        await visit(t, '/index.html?ui=designer-first-use', async page => {
            await expect(page.getByRole('button', { name: 'Skip', exact: true })).toBeVisible();
            if (dismissal === 'Get Started') {
                while (await page.getByRole('button', { name: 'Next', exact: true }).isVisible()) {
                    await page.getByRole('button', { name: 'Next', exact: true }).click();
                }
            }
            if (dismissal === 'Escape') await page.keyboard.press('Escape');
            else await page.getByRole('button', { name: dismissal, exact: true }).click();
            await loadTemplate(page, '2-Node Standard Cluster');
            const downloadPromise = page.waitForEvent('download');
            await page.getByRole('button', { name: '💾 Export', exact: true }).click();
            await page.getByRole('dialog').getByRole('button', { name: 'Export JSON', exact: true }).click();
            const download = await downloadPromise;
            const filename = await download.path();
            await page.getByRole('button', { name: 'Start Over', exact: true }).click();
            await page.getByRole('dialog').getByRole('button', { name: 'Start over', exact: true }).click();
            await page.getByRole('button', { name: '📁 Import', exact: true }).click();
            const [chooser] = await Promise.all([
                page.waitForEvent('filechooser'),
                page.getByText('Import ODIN Designer Configuration', { exact: true }).click()
            ]);
            await chooser.setFiles(filename);
            await expect(page.locator('#wizard-progress-text')).toContainText('100%');
            await expect(page.locator('#generate-arm-btn')).toBeEnabled();
            await expect(page.getByRole('textbox', { name: /^SAM Account name/ })).toHaveCount(2);
        });
    });
}

test('Designer Help owns its keyboard focus without removing other dialogs', { timeout: 60000 }, async t => {
    await visit(t, '/index.html?ui=designer-help-keyboard', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '2-Node Standard Cluster');
        const help = page.getByTitle('Show Getting Started guide', { exact: true });
        await help.click();
        const guide = page.locator('#designer-onboarding-overlay');
        await guide.getByRole('button', { name: 'Skip', exact: true }).focus();
        await page.keyboard.press('Shift+Tab');
        await expect(guide.getByRole('button', { name: 'Next', exact: true })).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(guide.getByRole('button', { name: 'Skip', exact: true })).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(guide).not.toBeVisible();
        await expect(help).toBeFocused();
        await expect(page.locator('#designer-import-modal')).toHaveCount(1);
        await expect(page.locator('#generate-report-btn')).toBeEnabled();
    });
});

for (const identity of ['azure_ad', 'local_identity']) {
    test('Designer DNS values remain literal through import and list edits: ' + identity, { timeout: 90000 }, async t => {
        await visit(t, '/index.html?ui=dns-literal-' + identity, async page => {
            await page.getByRole('button', { name: 'Skip', exact: true }).click();
            await loadTemplate(page, '2-Node Standard Cluster');
            await page.getByRole('button', { name: '💾 Export', exact: true }).click();
            const payload = JSON.parse(await downloadText(page, page.getByRole('dialog').getByRole('button', { name: 'Export JSON', exact: true })));
            const validDns = payload.state.dnsServers[0];
            const injected = '"><img data-dns-injection src="data:," onerror="document.body.dataset.dnsInjection=\'executed\'">';
            payload.state.activeDirectory = identity;
            payload.state.localDnsZone = 'lab.invalid';
            payload.state.dnsServers = [injected, validDns];
            await page.getByRole('button', { name: '📁 Import', exact: true }).click();
            const [chooser] = await Promise.all([
                page.waitForEvent('filechooser'),
                page.getByText('Import ODIN Designer Configuration', { exact: true }).click()
            ]);
            await chooser.setFiles({ name: 'dns-literal.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)) });
            const container = page.locator('#dns-servers-container');
            const inputs = container.locator('input');
            await expect(inputs).toHaveCount(2);
            await expect(inputs.first()).toHaveValue(injected);
            await expect(container.locator('img')).toHaveCount(0);
            await expect(page.locator('body')).not.toHaveAttribute('data-dns-injection', 'executed');
            await expect(page.getByLabel(identity === 'azure_ad' ? 'DNS Server 1' : 'DNS server *', { exact: true })).toHaveValue(injected);
            await edit(inputs.first(), injected + ' ');
            await expect(page.locator('#dns-error')).toContainText('Invalid DNS server format');
            await page.getByRole('button', { name: '+ Add DNS server', exact: true }).click();
            await expect(inputs).toHaveCount(3);
            await expect(inputs.first()).toHaveValue(injected);
            await expect(container.locator('img')).toHaveCount(0);
            await container.getByRole('button', { name: 'Remove DNS server 2', exact: true }).click();
            await expect(inputs).toHaveCount(2);
            await edit(inputs.nth(1), validDns);
            await container.getByRole('button', { name: 'Remove DNS server 1', exact: true }).click();
            await expect(inputs).toHaveCount(1);
            await expect(inputs.first()).toHaveValue(validDns);
            await expect(page.locator('#dns-error')).not.toBeVisible();
            await edit(inputs.first(), injected);
            await page.getByRole('button', { name: '+ Add DNS server', exact: true }).click();
            await expect(inputs.first()).toHaveValue(injected);
            await expect(container.locator('img')).toHaveCount(0);
            await expect(page.locator('body')).not.toHaveAttribute('data-dns-injection', 'executed');
            await edit(inputs.first(), validDns);
            await container.getByRole('button', { name: 'Remove DNS server 2', exact: true }).click();
            await expect(inputs).toHaveCount(1);
            await expect(page.locator('#dns-error')).not.toBeVisible();
        });
    });
}

test('Disaggregated rendered edits survive node boundaries and their inverse', { timeout: 90000 }, async t => {
    await visit(t, '/index.html?ui=node-boundaries', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '64-Node Disaggregated Storage Cluster');
        let sequence = 0;
        let previousNodes = [];
        const prefix = (await page.getByRole('textbox', { name: /^IPv4 CIDR/ }).first().inputValue())
            .split('.').slice(0, 3).join('.') + '.';
        for (const [racks, perRack] of [[1, 1], [1, 3], [2, 8], [2, 9], [2, 8]]) {
            await page.locator('#step-da3 .option-card[data-value="' + racks + '"]').click();
            await page.locator('#da-nodes-per-rack').press('Home');
            for (let index = 1; index < perRack; index++) await page.locator('#da-nodes-per-rack').press('ArrowRight');
            const names = page.getByRole('textbox', { name: /^SAM Account name/ });
            const ips = page.getByRole('textbox', { name: /^IPv4 CIDR/ });
            await expect(names).toHaveCount(racks * perRack);
            await expect(ips).toHaveCount(racks * perRack);
            for (let index = 0; index < Math.min(previousNodes.length, racks * perRack); index++) {
                await expect(names.nth(index)).toHaveValue(previousNodes[index].name);
                await expect(ips.nth(index)).toHaveValue(previousNodes[index].ip);
            }
            const firstIP = prefix + (100 + 20 * sequence++) + '/24';
            await edit(ips.first(), firstIP);
            await edit(names.first(), 'lab01');
            if (racks * perRack > 1) {
                await edit(names.nth(1), 'manual-node');
                await edit(ips.nth(1), prefix + '220/24');
            }
            await edit(names.first(), 'edge01');
            await expect(names.first()).toHaveValue('edge01');
            await expect(ips.first()).toHaveValue(firstIP);
            if (racks * perRack > 1) {
                await expect(names.nth(1)).toHaveValue('manual-node');
                await expect(ips.nth(1)).toHaveValue(prefix + '220/24');
            }
            if (racks * perRack > 2) await expect(names.nth(2)).toHaveValue('edge03');
            await expect(page.locator('#step-2')).not.toBeVisible();
            await expect(page.locator('#node-config-section')).toContainText('Node settings valid');
            await expect(page.locator('#wizard-progress-text')).toContainText('100%');
            await expect(page.locator('#generate-arm-btn')).toBeEnabled();
            previousNodes = [{ name: 'edge01', ip: firstIP }];
            if (racks * perRack > 1) previousNodes.push({ name: 'manual-node', ip: prefix + '220/24' });
        }
    });
});

test('Disaggregated Sizer handoff initializes the witness from DA3', { timeout: 120000 }, async t => {
    await visit(t, '/sizer/?ui=disaggregated-witness-handoff', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await page.locator('[data-workload-type="vm"]').click();
        await edit(page.locator('#workload-name'), 'Demo witness handoff');
        await page.locator('#modal-submit-btn').click();
        await page.locator('#cluster-type').selectOption('disaggregated');
        await page.locator('#disagg-rack-count').selectOption('1');
        await page.locator('#node-count').selectOption('8');
        await page.getByRole('button', { name: /Configure in Designer/ }).click();
        await page.locator('#connectivity-choice-overlay').getByRole('button', { name: /^Connected/ }).click();
        await page.getByRole('button', { name: 'West Europe', exact: true }).click();
        await page.waitForURL(/from=sizer/);
        const skip = page.getByRole('button', { name: 'Skip', exact: true });
        if (await skip.isVisible()) await skip.click();
        await expect(page.locator('#sizer-import-banner')).toBeVisible();
        await expect(page.locator('#da3-scale-summary')).toContainText('Total: 8 machines');
        const cloud = page.locator('#step-3-5 .option-card[data-value="Cloud"]');
        const none = page.locator('#step-3-5 .option-card[data-value="NoWitness"]');
        await expect(none).toHaveClass(/selected/);
        await expect(none).not.toHaveClass(/disabled/);
        await expect(cloud).not.toHaveClass(/disabled/);
        await expect(page.locator('#summary-content')).toContainText('NoWitness');
        await cloud.click();
        await expect(cloud).toHaveClass(/selected/);
        await none.click();
        await expect(none).toHaveClass(/selected/);
        const perRack = page.locator('#da-nodes-per-rack');
        await perRack.press('Home');
        await perRack.press('ArrowRight');
        await expect(cloud).toHaveClass(/selected/);
        await expect(none).toHaveClass(/disabled/);
        await perRack.press('ArrowRight');
        await expect(none).toHaveClass(/selected/);
        await expect(cloud).not.toHaveClass(/disabled/);
    });
});

test('Rack-aware SAN sizing transfers two equal FC zones without offering disconnected deployment', { timeout: 90000 }, async t => {
    await visit(t, '/sizer/?ui=rack-san', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await page.locator('[data-workload-type="vm"]').click();
        await page.locator('#modal-submit-btn').click();
        const cluster = page.locator('#cluster-type');
        await cluster.selectOption('disaggregated');
        const storage = page.locator('#disagg-storage-type');
        await storage.selectOption('iscsi_6nic');
        await cluster.selectOption('rack-aware-san');
        const nodes = page.locator('#node-count');
        assert.deepEqual(await nodes.locator('option').evaluateAll(options => options.map(o => Number(o.value))), [2, 4, 6, 8, 10, 12, 14, 16]);
        await expect(storage).toBeDisabled();
        await expect(storage).toHaveValue('fc_san');
        await expect(page.locator('#disagg-rack-count')).toHaveValue('2');
        await cluster.selectOption('disaggregated');
        await expect(storage).toBeEnabled();
        await expect(storage).toHaveValue('iscsi_6nic');
        await cluster.selectOption('rack-aware-san');
        await nodes.selectOption('16');
        await page.getByRole('button', { name: /Configure in Designer/ }).click();
        await expect(page.locator('#connectivity-choice-overlay')).toBeHidden();
        await page.getByRole('button', { name: 'West Europe', exact: true }).click();
        await page.waitForURL(/from=sizer/);
        await expect(page.locator('#da-rack-aware')).toBeChecked();
        await expect(page.locator('#da-nodes-per-rack')).toHaveValue('8');
        await expect(page.locator('#step-3-5 [data-value="Disk"]')).toHaveClass(/selected/);
        await expect(page.locator('#generate-arm-btn')).toBeDisabled();
    });
});

test('SAN portal plans validate Disk, equal FC zones and per-machine iSCSI through JSON', { timeout: 120000 }, async t => {
    await visit(t, '/index.html?ui=san-plans', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        const reset = async () => {
            await page.getByRole('button', { name: 'Start Over', exact: true }).click();
            await page.getByRole('dialog').getByRole('button', { name: 'Start over', exact: true }).click();
        };
        const exportPlan = async () => {
            await page.getByRole('button', { name: '💾 Export', exact: true }).click();
            return JSON.parse(await downloadText(page, page.getByRole('dialog').getByRole('button', { name: 'Export JSON' })));
        };
        const importPlan = async plan => {
            await page.getByRole('button', { name: '📁 Import', exact: true }).click();
            const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByText('Import ODIN Designer Configuration').click()]);
            await chooser.setFiles({ name: 'san.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(plan)) });
        };
        await reset();
        await loadTemplate(page, '64-Node Disaggregated Storage Cluster');
        const disk = page.locator('#step-3-5 [data-value="Disk"]');
        const report = page.locator('#generate-report-btn');
        const arm = page.locator('#generate-arm-btn');
        const lun = page.locator('#disk-witness-lun-id');
        await disk.press('Enter');
        await expect(report).toBeDisabled();
        await edit(lun, await page.locator('#infra-vol-lun-id').inputValue());
        await expect(page.locator('#disk-witness-error')).toContainText('separate');
        await edit(lun, 'DEMO-WITNESS');
        await expect(report).toBeEnabled();
        await expect(arm).toBeDisabled();
        const rack = page.locator('#da-rack-aware');
        await rack.check();
        await expect(page.locator('#da-nodes-per-rack')).toHaveValue('8');
        await expect(page.locator('#da-zone-plan')).toContainText('9-16');
        for (const [width, height] of [[375, 667], [768, 1024], [1280, 900]]) {
            await page.setViewportSize({ width, height });
            for (let theme = 0; theme < 2; theme++) {
                for (const control of [rack, disk, lun]) {
                    await expect(control).toBeVisible();
                    const box = await control.boundingBox();
                    assert.ok(box.x >= 0 && box.x + box.width <= width + 1, `SAN control fits ${width}px`);
                }
                await page.locator('#theme-toggle').click();
            }
        }
        await expect(page.locator('#step-3-5 [data-value="Cloud"]')).toHaveClass(/disabled/);
        await page.locator('#da-nodes-per-rack').press('Home');
        await expect(disk).toHaveClass(/selected/);
        await expect(page.locator('#da3-scale-summary')).toContainText('Total: 2 machines');
        const fc = await exportPlan();
        assert.equal(fc.state.daRackAware, true);
        const sizer = await openOutput(page, '#transfer-to-sizer-btn');
        await expect(sizer.locator('#cluster-type')).toHaveValue('rack-aware-san');
        await expect(sizer.locator('#node-count')).toHaveValue('2');
        await sizer.close();
        await reset();
        await importPlan(fc);
        await expect(rack).toBeChecked();
        await expect(lun).toHaveValue('DEMO-WITNESS');
        const output = await openOutput(page, '#generate-report-btn');
        await expect(output.locator('body')).toContainText('DEMO-WITNESS');
        await expect(output.locator('body')).toContainText('Rack-aware SAN');
        await output.close();
        await rack.uncheck();
        await expect(page.locator('#step-3-5 [data-value="Cloud"]')).toHaveClass(/selected/);
        await expect(lun).toBeHidden();
        await expect(arm).toBeEnabled();
        await page.locator('#step-da1 [data-value="iscsi_6nic"]').click();
        await expect(rack).toBeHidden();
        await page.locator('#step-da3 [data-value="2"]').click();
        await page.locator('#da-nodes-per-rack').press('Home');
        const auth = page.locator('#da-iscsi-auth');
        await auth.selectOption('CHAP');
        const plan = await exportPlan();
        assert.equal(plan.state.daIscsiNodes.length, 2);
        assert.equal(plan.state.diskWitnessLunId, null);
        plan.state.disaggSubnets.iscsiA = '192.0.2.0/24';
        plan.state.disaggSubnets.iscsiB = '198.51.100.0/24';
        plan.state.disaggNicConfigConfirmed = true;
        await importPlan(plan);
        await expect(page.locator('#da-iscsi-error')).toContainText('192.0.2.0/24');
        await expect(report).toBeDisabled();
        await edit(page.locator('#iscsi-0-A'), '192.0.2.1');
        await edit(page.locator('#iscsi-1-A'), '192.0.2.1');
        await expect(page.locator('#da-iscsi-error')).toContainText('machine 2, Path A');
        await edit(page.locator('#iscsi-1-A'), '192.0.2.2');
        await edit(page.locator('#iscsi-0-B'), '198.51.100.1');
        for (const invalid of ['192.0.2.3', '198.51.100.0', '198.51.100.255']) {
            await edit(page.locator('#iscsi-1-B'), invalid);
            await expect(page.locator('#da-iscsi-error')).toContainText('machine 2, Path B');
        }
        await edit(page.locator('#iscsi-1-B'), '198.51.100.2');
        await expect(page.locator('#da-iscsi-error')).toBeEmpty();
        await expect(report).toBeEnabled();
        await expect(arm).toBeDisabled();
        const iscsiReport = await openOutput(page, '#generate-report-btn');
        await expect(iscsiReport.locator('body')).toContainText('198.51.100.2');
        await expect(iscsiReport.locator('body')).toContainText('CHAP');
        await iscsiReport.close();
        const saved = await exportPlan();
        assert.deepEqual(saved.state.daIscsiNodes[1], { ipA: '192.0.2.2', ipB: '198.51.100.2' });
        await reset();
        await importPlan(saved);
        await expect(auth).toHaveValue('CHAP');
        await expect(page.locator('#iscsi-1-B')).toHaveValue('198.51.100.2');
        await page.setViewportSize({ width: 375, height: 667 });
        await auth.press('Tab');
        await expect(page.locator('#iscsi-0-A')).toBeFocused();
        for (let theme = 0; theme < 2; theme++) {
            assert.ok(await page.locator('#da-iscsi-plan').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
            await page.locator('#theme-toggle').click();
        }
        await page.setViewportSize({ width: 1280, height: 900 });
        await auth.selectOption('None');
        await expect(page.locator('#iscsi-1-B')).toHaveValue('198.51.100.2');
        await page.locator('#step-da1 [data-value="fc_san"]').click();
        await expect(auth).toBeHidden();
        assert.deepEqual((await exportPlan()).state.daIscsiNodes, []);
    });
});

test('Disaggregated witness step drives valid create-cluster-san witness parameters', { timeout: 120000 }, async t => {
    await visit(t, '/index.html?ui=disaggregated-witness', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '64-Node Disaggregated Storage Cluster');
        const step = page.locator('#step-3-5');
        const cloud = step.locator('.option-card[data-value="Cloud"]');
        const none = step.locator('.option-card[data-value="NoWitness"]');
        await expect(step).toBeVisible();
        await expect(none).toHaveClass(/selected/);
        await expect(page.locator('#summary-content')).toContainText('Cloud Witness Type');
        let arm = await openOutput(page, '#generate-arm-btn');
        let payload = JSON.parse(await downloadText(arm, arm.locator('#download-validate-parameters-btn')));
        assert.equal(payload.parameters.witnessType.value, 'No Witness');
        assert.equal(payload.parameters.clusterWitnessStorageAccountName.value, '');
        await arm.close();

        await cloud.click();
        await expect(cloud).toHaveClass(/selected/);
        arm = await openOutput(page, '#generate-arm-btn');
        await expect(arm.locator('#witness-storage-container')).toBeVisible();
        await edit(arm.locator('#input-witness-storage'), 'demowitness01');
        payload = JSON.parse(await downloadText(arm, arm.locator('#download-validate-parameters-btn')));
        assert.equal(payload.parameters.witnessType.value, 'Cloud');
        assert.equal(payload.parameters.clusterWitnessStorageAccountName.value, 'demowitness01');
        await arm.close();

        // 2 machines lock Cloud; moving to 3 machines restores the editable default.
        await page.locator('#step-da3 .option-card[data-value="1"]').click();
        const perRack = page.locator('#da-nodes-per-rack');
        await perRack.press('Home');
        await perRack.press('ArrowRight');
        await expect(cloud).toHaveClass(/selected/);
        await expect(none).toHaveClass(/disabled/);
        await expect(page.locator('#witness-info')).toContainText('Choose Cloud or Disk witness');
        await none.click({ force: true });
        await expect(cloud).toHaveClass(/selected/);
        await perRack.press('ArrowRight');
        await expect(none).toHaveClass(/selected/);
        await expect(none).not.toHaveClass(/disabled/);
        await cloud.click();
        await expect(cloud).toHaveClass(/selected/);

        for (const [section, value] of [['da1', 'iscsi_6nic'], ['da2', 'true']]) {
            await page.locator('#step-' + section + ' .option-card[data-value="' + value + '"]').click();
            await expect(cloud).toHaveClass(/disabled/);
            await expect(none).toHaveClass(/disabled/);
            await expect(cloud).not.toHaveClass(/selected/);
            await expect(none).not.toHaveClass(/selected/);
            await expect(page.locator('#summary-content')).not.toContainText('Cloud Witness Type');
            await expect(page.locator('#generate-arm-btn')).toBeDisabled();
            await page.locator('#step-da3 .option-card[data-value="1"]').click();
            await perRack.press('Home');
            await perRack.press('ArrowRight');
            await expect(cloud).toHaveClass(/selected/);
            await expect(cloud).not.toHaveClass(/disabled/);
            await expect(none).toHaveClass(/disabled/);
        }

        await page.getByRole('button', { name: '📁 Import' }).click();
        const [chooser] = await Promise.all([
            page.waitForEvent('filechooser'),
            page.getByText('Import ODIN Designer Configuration').click()
        ]);
        await chooser.setFiles({
            name: 'disaggregated.json',
            mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify({ state: {
                scenario: 'connected', architecture: 'disaggregated', disaggStorageType: 'fc_san',
                disaggRackCount: 1, disaggNodesPerRack: 2, nodes: '8', witnessType: 'NoWitness'
            } }))
        });
        await expect(page.getByText('Configuration imported and updated for this version', { exact: false })).toBeVisible();
        await expect(cloud).toHaveClass(/selected/);
        await expect(cloud).not.toHaveClass(/disabled/);
        await expect(none).toHaveClass(/disabled/);
        await expect(page.locator('#summary-content')).toContainText('Cloud Witness Type');
    });
});

test('Disconnected disaggregated imports show and block unsupported DA3 totals', { timeout: 90000 }, async t => {
    await visit(t, '/index.html?ui=disconnected-disaggregated-import', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await page.getByRole('button', { name: '📁 Import' }).click();
        const [chooser] = await Promise.all([
            page.waitForEvent('filechooser'),
            page.getByText('Import ODIN Designer Configuration').click()
        ]);
        await chooser.setFiles({
            name: 'disconnected.json',
            mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify({ state: {
                scenario: 'disconnected', clusterRole: 'workload', architecture: 'disaggregated',
                fqdnConfirmed: true, autonomousCloudFqdn: 'mgmt.example.test',
                disaggStorageType: 'fc_san', disaggRackCount: 2, disaggNodesPerRack: 1,
                nodes: '8', witnessType: 'NoWitness'
            } }))
        });
        await expect(page.locator('#da3-two-machine-warning')).toBeVisible();
        await expect(page.locator('#step-da3 .option-card[data-value="2"]')).toHaveClass(/selected/);
        await expect(page.locator('#da-nodes-per-rack')).toHaveValue('1');
        await expect(page.locator('#da3-scale-summary')).toContainText('2 rack(s) × 1 machines');
        await expect(page.locator('#step-3-5 .option-card[data-value="Cloud"]')).toHaveClass(/disabled/);
        await expect(page.locator('#generate-report-btn')).toBeDisabled();
        await expect(page.locator('#generate-arm-btn')).toBeDisabled();
        const missing = page.locator('#missing-sections-list').getByText('Disconnected operations does not support two-machine deployments (DA3)');
        await expect(missing.locator('..')).toHaveAttribute('href', '#step-da3');
        await missing.click();
        await page.locator('#da-nodes-per-rack').press('ArrowRight');
        await expect(page.locator('#da3-two-machine-warning')).not.toBeVisible();
        await expect(page.locator('#da3-scale-summary')).toContainText('2 rack(s) × 2 machines');
        await expect(page.locator('#step-3-5 .option-card[data-value="Cloud"]')).toHaveClass(/disabled/);
        await expect(page.locator('#step-3-5 .option-card[data-value="NoWitness"]')).toHaveClass(/selected/);
    });
});

test('Disconnected imports cannot select or retain Cloud witness', { timeout: 90000 }, async t => {
    await visit(t, '/index.html?ui=disconnected-cloud-witness', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await page.getByRole('button', { name: '📁 Import' }).click();
        const [chooser] = await Promise.all([
            page.waitForEvent('filechooser'),
            page.getByText('Import ODIN Designer Configuration').click()
        ]);
        await chooser.setFiles({
            name: 'disconnected-cloud.json',
            mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify({ state: {
                scenario: 'disconnected', clusterRole: 'workload', architecture: 'disaggregated',
                fqdnConfirmed: true, autonomousCloudFqdn: 'mgmt.example.test',
                disaggStorageType: 'fc_san', disaggRackCount: 1, disaggNodesPerRack: 3,
                nodes: '3', witnessType: 'Cloud'
            } }))
        });
        await expect(page.getByText('Configuration imported and updated for this version', { exact: false })).toBeVisible();
        const cloud = page.locator('#step-3-5 .option-card[data-value="Cloud"]');
        const none = page.locator('#step-3-5 .option-card[data-value="NoWitness"]');
        await expect(cloud).toHaveClass(/disabled/);
        await expect(cloud).not.toHaveClass(/selected/);
        await expect(page.locator('#generate-arm-btn')).toBeDisabled();
        await cloud.click({ force: true });
        await expect(cloud).not.toHaveClass(/selected/);
        await none.click();
        await expect(none).toHaveClass(/selected/);
        await expect(page.locator('#summary-content')).toContainText('NoWitness');
    });
});

test('Hyperconverged No Witness emits the template "No Witness" value', { timeout: 90000 }, async t => {
    await visit(t, '/index.html?ui=hci-no-witness', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '4-Node High Performance');
        await page.locator('#step-3-5 .option-card[data-value="NoWitness"]').click();
        await expect(page.locator('#generate-arm-btn')).toBeEnabled();
        const arm = await openOutput(page, '#generate-arm-btn');
        await expect(arm.locator('#witness-storage-container')).not.toBeVisible();
        const payload = JSON.parse(await downloadText(arm, arm.locator('#download-validate-parameters-btn')));
        assert.equal(payload.parameters.witnessType.value, 'No Witness');
        assert.equal(payload.parameters.clusterWitnessStorageAccountName.value, '');
    });
});

test('Sizer Help traps both Tab directions and restores edited inputs and trigger focus', { timeout: 90000 }, async t => {
    await visit(t, '/sizer/?ui=help-focus', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await page.locator('[data-workload-type="vm"]').click();
        await edit(page.locator('#workload-name'), 'Demo edited workload');
        const help = page.getByTitle('Show Getting Started guide', { exact: true });
        await page.locator('#modal-submit-btn').click();
        for (const [width, height] of [[375, 667], [768, 1024], [1280, 900]]) {
            await page.setViewportSize({ width, height });
            for (let theme = 0; theme < 2; theme++) {
                await help.click();
                const guide = page.locator('#sizer-onboarding-overlay');
                await expect(guide).toBeVisible();
                for (let step = 0; step < 3; step++) {
                    const first = guide.getByRole('button', { name: 'Skip', exact: true });
                    const next = guide.getByRole('button', { name: step === 2 ? 'Get Started' : 'Next', exact: true });
                    await first.focus();
                    await page.keyboard.press('Shift+Tab');
                    await expect(next).toBeFocused();
                    await page.keyboard.press('Tab');
                    await expect(first).toBeFocused();
                    if (step < 2) await next.click();
                }
                await page.keyboard.press('Escape');
                await expect(guide).not.toBeVisible();
                await expect(help).toBeFocused();
                await expect(page.locator('#workloads-list')).toContainText('Demo edited workload');
                await page.locator('#theme-toggle').click();
            }
        }
    });
});

test('Sizer Custom disk sizes validate boundaries and return to automatic presets', { timeout: 90000 }, async t => {
    await visit(t, '/sizer/?ui=custom-disk-validation', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await page.locator('[data-workload-type="vm"]').click();
        await page.locator('#modal-submit-btn').click();
        await page.locator('#node-count').selectOption('2');
        await page.locator('#capacity-disk-count').selectOption('4');
        const s2d = page.locator('#s2d-integration-section');
        await expect(s2d).toBeVisible();
        await page.locator('#capacity-disk-size').selectOption('custom');
        const input = page.getByLabel('Custom Capacity Disk Size (TB)', { exact: true }).first();
        await expect(input).toBeVisible();
        async function assertInvalidKeyboardFocus(field) {
            await expect(field).toHaveAttribute('aria-invalid', 'true');
            await field.press('Tab');
            const errorBorder = await field.evaluate(element => getComputedStyle(element).borderColor);
            await field.press('Shift+Tab');
            await page.keyboard.press('Tab');
            await expect(field).toBeFocused();
            const focus = await field.evaluate(element => {
                const style = getComputedStyle(element);
                return {
                    visible: element.matches(':focus-visible'),
                    outline: style.outlineStyle,
                    width: parseFloat(style.outlineWidth),
                    color: style.outlineColor,
                    border: style.borderColor
                };
            });
            assert.ok(focus.visible && focus.outline !== 'none' && focus.width > 0,
                'Invalid Custom disk inputs retain a visible keyboard-focus outline');
            assert.equal(focus.border, errorBorder, 'Keyboard focus preserves the validation border');
            assert.notEqual(focus.color, errorBorder, 'Focus is distinct from the invalid-input border');
        }
        for (const value of ['', '0', '-1', '0.09', '100.1']) {
            await input.fill(value);
            await expect(input).toHaveAttribute('aria-invalid', 'true');
            await expect(page.locator('#custom-disk-size-validation')).toBeVisible();
            await expect(page.getByTitle('Export configuration as a JSON file', { exact: true })).toBeDisabled();
            await expect(page.locator('.results-panel .requirements-grid')).not.toBeVisible();
            await expect(s2d).not.toBeVisible();
            if (value === '' || value === '0') await assertInvalidKeyboardFocus(input);
        }
        for (const value of ['0.1', '100', '2.4']) {
            await input.fill(value);
            await expect(input).toHaveAttribute('aria-invalid', 'false');
            await expect(page.locator('#custom-disk-size-validation')).not.toBeVisible();
            await expect(page.getByTitle('Export configuration as a JSON file', { exact: true })).toBeEnabled();
            await expect(s2d).toBeVisible();
        }
        await expect(page.locator('#storage-total')).toHaveText('6.9');
        await expect(page.locator('#s2d-calculation-details')).toContainText('4 capacity drives × 2.4 TB = 19.2 TB');
        await input.fill('');
        await expect(s2d).not.toBeVisible();
        await page.locator('#storage-config').selectOption('hybrid');
        await expect(page.locator('#custom-disk-size-validation')).not.toBeVisible();
        await expect(s2d).toBeVisible();
        await page.locator('#cache-disk-size').selectOption('custom');
        await expect(page.locator('#custom-disk-size-validation')).toBeVisible();
        await expect(s2d).not.toBeVisible();
        await page.locator('#cache-disk-size-custom').fill('1.6');
        await expect(page.locator('#custom-disk-size-validation')).not.toBeVisible();
        await expect(s2d).toBeVisible();
        await page.locator('#cache-disk-size-custom').fill('0');
        await expect(s2d).not.toBeVisible();
        await assertInvalidKeyboardFocus(page.locator('#cache-disk-size-custom'));
        await page.locator('#cache-disk-size-custom').fill('1.6');
        await expect(s2d).toBeVisible();
        await page.locator('#tiered-capacity-disk-size').selectOption('custom');
        await expect(s2d).not.toBeVisible();
        await page.locator('#tiered-capacity-disk-size-custom').fill('6.4');
        await expect(s2d).toBeVisible();
        await expect(page.locator('#s2d-calculation-details')).toContainText('4 capacity drives × 6.4 TB = 51.2 TB');
        await page.locator('#tiered-capacity-disk-size-custom').fill('');
        await expect(s2d).not.toBeVisible();
        await assertInvalidKeyboardFocus(page.locator('#tiered-capacity-disk-size-custom'));
        await page.locator('#tiered-capacity-disk-size-custom').fill('3.2');
        await expect(s2d).toBeVisible();
        await expect(page.locator('#s2d-calculation-details')).toContainText('4 capacity drives × 3.2 TB = 25.6 TB');
        await page.locator('#storage-config').selectOption('all-flash');
        await expect(input).toHaveAttribute('aria-invalid', 'true');
        await expect(s2d).not.toBeVisible();
        await input.fill('2.4');
        await expect(s2d).toBeVisible();
        await page.getByRole('button', { name: 'Remove Capacity Disk Size override', exact: true }).click();
        await expect(page.locator('#capacity-disk-size')).toHaveValue('3.84');
        await expect(input).not.toBeVisible();
        await page.locator('#capacity-disk-size').selectOption('custom');
        await input.fill('2.4');
        await page.getByTitle('Reset all workloads and settings', { exact: true }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Reset Sizer', exact: true }).click();
        await expect(page.locator('#capacity-disk-size')).toHaveValue('3.84');
        await expect(input).toHaveValue('');
        await expect(input).not.toBeVisible();
        await expect(page.locator('#cache-disk-size')).toHaveValue('1.92');
    });
});

test('Sizer custom capacity and cache survive Hybrid, Mixed All-Flash and v5 JSON roundtrip', { timeout: 90000 }, async t => {
    await visit(t, '/sizer/?ui=custom-disk-roundtrip', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await page.locator('[data-workload-type="vm"]').click();
        await edit(page.locator('#workload-name'), 'Demo custom storage');
        await page.locator('#modal-submit-btn').click();
        await page.locator('#node-count').selectOption('2');
        await page.locator('#capacity-disk-count').selectOption('4');
        await page.locator('#capacity-disk-size').selectOption('custom');
        await page.locator('#capacity-disk-size-custom').fill('2.4');
        for (const mode of ['mixed-flash', 'hybrid']) {
            await page.locator('#storage-config').selectOption(mode);
            await page.locator('#cache-disk-size').selectOption('custom');
            await page.locator('#cache-disk-size-custom').fill('1.6');
            await page.locator('#tiered-capacity-disk-count').selectOption('4');
            await page.locator('#tiered-capacity-disk-size').selectOption('custom');
            await page.locator('#tiered-capacity-disk-size-custom').fill('6.4');
            await expect(page.locator('#cache-disk-size-custom')).toBeVisible();
            await expect(page.locator('#tiered-capacity-disk-size-custom')).toBeVisible();
            await expect(page.locator('#storage-total')).toHaveText('18.9');
        }
        const [download] = await Promise.all([
            page.waitForEvent('download'),
            page.getByTitle('Export configuration as a JSON file', { exact: true }).click()
        ]);
        const exported = await fs.readFile(await download.path());
        const payload = JSON.parse(exported.toString('utf8'));
        assert.equal(payload._meta.version, 5);
        assert.equal(payload.data.capacityDiskSize, '2.4');
        assert.equal(payload.data.cacheDiskSize, '1.6');
        assert.equal(payload.data.tieredCapacityDiskSize, '6.4');
        assert.equal(payload.data.diskSizeUserSet, true);
        await page.reload();
        await page.getByRole('button', { name: 'Resume', exact: true }).click();
        await expect(page.locator('#storage-config')).toHaveValue('hybrid');
        await expect(page.locator('#cache-disk-size-custom')).toHaveValue('1.6');
        await expect(page.locator('#tiered-capacity-disk-size-custom')).toHaveValue('6.4');
        await page.getByTitle('Reset all workloads and settings', { exact: true }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Reset Sizer', exact: true }).click();
        const invalid = JSON.parse(exported.toString('utf8'));
        invalid.data.cacheDiskSize = 'Infinity';
        await page.getByTitle('Import configuration from a JSON file', { exact: true }).first().click();
        const [invalidChooser] = await Promise.all([
            page.waitForEvent('filechooser'),
            page.locator('#import-panel-sizer').getByRole('button', { name: 'Select JSON File', exact: true }).click()
        ]);
        await invalidChooser.setFiles({ name: 'invalid-custom-size.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(invalid)) });
        await expect(page.getByText('Cannot load disk sizes: cacheDiskSize must be a number from 0.1 to 100 TB.', { exact: true })).toBeVisible();
        await expect(page.locator('#total-workloads')).toHaveText('0');
        await expect(page.locator('#capacity-disk-size')).toHaveValue('3.84');
        const importPayload = JSON.parse(exported.toString('utf8'));
        importPayload.data.cacheDiskSize = ' 1.6 ';
        await page.getByTitle('Import configuration from a JSON file', { exact: true }).first().click();
        const [chooser] = await Promise.all([
            page.waitForEvent('filechooser'),
            page.locator('#import-panel-sizer').getByRole('button', { name: 'Select JSON File', exact: true }).click()
        ]);
        await chooser.setFiles({ name: download.suggestedFilename(), mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(importPayload)) });
        await expect(page.locator('#workloads-list')).toContainText('Demo custom storage');
        await expect(page.locator('#storage-total')).toHaveText('18.9');
        await expect(page.locator('#cache-disk-size')).toHaveValue('custom');
        await expect(page.locator('#cache-disk-size-custom')).toHaveValue('1.6');
        await expect(page.locator('#tiered-capacity-disk-size-custom')).toHaveValue('6.4');
        await page.locator('#storage-config').selectOption('all-flash');
        await expect(page.locator('#capacity-disk-size')).toHaveValue('custom');
        await expect(page.locator('#capacity-disk-size-custom')).toHaveValue('2.4');
        await expect(page.locator('#storage-total')).toHaveText('6.9');
        await page.locator('#storage-config').selectOption('hybrid');
        await page.getByRole('button', { name: /Configure in Designer/ }).click();
        await page.locator('#connectivity-choice-overlay').getByRole('button', { name: /^Connected/ }).click();
        await page.getByRole('button', { name: 'West Europe', exact: true }).click();
        await page.waitForURL(/from=sizer/);
        const skip = page.getByRole('button', { name: 'Skip', exact: true });
        if (await skip.isVisible()) await skip.click();
        await expect(page.locator('#sizer-import-banner')).toBeVisible();
        await page.getByRole('button', { name: '💾 Export', exact: true }).click();
        const designer = JSON.parse(await downloadText(page, page.getByRole('dialog').getByRole('button', { name: 'Export JSON', exact: true })));
        assert.equal(designer.state.sizerHardware.storage.diskConfig.cache.sizeGB, 1.6 * 1024);
        assert.equal(designer.state.sizerHardware.storage.diskConfig.capacity.sizeGB, 6.4 * 1024);
    });
});

test('Sizer hardware-import Custom disks validate and load both capacity layouts', { timeout: 90000 }, async t => {
    await visit(t, '/sizer/?ui=custom-hardware-import', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await page.getByTitle('Import configuration from a JSON file', { exact: true }).first().click();
        await page.locator('[onclick="switchImportTab(\'cluster\')"]').click();
        await page.locator('#cluster-json-input').fill(JSON.stringify({
            type: 'Microsoft.HybridCompute/machines',
            name: 'demo-machine',
            properties: { detectedProperties: { coreCount: 32, processorCount: 2, totalPhysicalMemoryInGigabytes: 256, processorNames: 'Demo processor' } }
        }));
        await page.getByRole('button', { name: 'Parse & Preview', exact: true }).click();
        await page.locator('#cluster-import-disk-size').selectOption('custom');
        await expect(page.getByRole('button', { name: 'Load Cluster Configuration', exact: true })).toBeDisabled();
        await page.locator('#cluster-import-disk-size-custom').fill('2.4');
        await page.getByRole('button', { name: 'Load Cluster Configuration', exact: true }).click();
        await expect(page.locator('#capacity-disk-size')).toHaveValue('custom');
        await expect(page.locator('#capacity-disk-size-custom')).toHaveValue('2.4');
        await expect(page.locator('#tiered-capacity-disk-size-custom')).toHaveValue('2.4');
    });
});

test('Sizer 3.2 TB disks survive tier changes, reload and JSON import', { timeout: 90000 }, async t => {
    await visit(t, '/sizer/?ui=three-point-two-tb', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await page.locator('[data-workload-type="vm"]').click();
        await edit(page.locator('#workload-name'), 'Demo 3.2 TB storage');
        await page.locator('#modal-submit-btn').click();
        await page.locator('#node-count').selectOption('2');
        await page.locator('#capacity-disk-count').selectOption('4');
        await page.locator('#capacity-disk-size').selectOption('3.2');
        await expect(page.locator('#s2d-calculation-details')).toContainText('4 capacity drives × 3.2 TB = 25.6 TB');

        await page.locator('#storage-config').selectOption('mixed-flash');
        await page.locator('#cache-disk-size').selectOption('3.2');
        await page.locator('#tiered-capacity-disk-count').selectOption('4');
        await page.locator('#tiered-capacity-disk-size').selectOption('3.2');
        await expect(page.locator('#s2d-calculation-details')).toContainText('4 capacity drives × 3.2 TB = 25.6 TB');
        await expect(page.locator('#s2d-calculation-details')).toContainText('cache drives do not add usable capacity');
        await page.locator('#storage-config').selectOption('all-flash');
        await expect(page.locator('#capacity-disk-size')).toHaveValue('3.2');
        await page.locator('#storage-config').selectOption('mixed-flash');
        await expect(page.locator('#cache-disk-size')).toHaveValue('3.2');
        await expect(page.locator('#tiered-capacity-disk-size')).toHaveValue('3.2');

        const [download] = await Promise.all([
            page.waitForEvent('download'),
            page.getByTitle('Export configuration as a JSON file', { exact: true }).click()
        ]);
        const filename = await download.path();
        const exported = await fs.readFile(filename);
        const payload = JSON.parse(exported.toString('utf8'));
        assert.equal(payload._meta.version, 5);
        for (const key of ['capacityDiskSize', 'cacheDiskSize', 'tieredCapacityDiskSize']) {
            assert.equal(payload.data[key], '3.2', key + ' survives JSON export');
        }
        assert.equal(payload.data.diskSizeUserSet, true, 'Manual capacity selection remains owned by the user');
        await page.reload();
        await page.getByRole('button', { name: 'Resume', exact: true }).click();
        await expect(page.locator('#storage-config')).toHaveValue('mixed-flash');
        await expect(page.locator('#tiered-capacity-disk-size')).toHaveValue('3.2');
        await expect(page.locator('#cache-disk-size')).toHaveValue('3.2');

        await page.getByTitle('Reset all workloads and settings', { exact: true }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Reset Sizer', exact: true }).click();
        await expect(page.locator('#capacity-disk-size')).toHaveValue('3.84');
        await expect(page.locator('#cache-disk-size')).toHaveValue('1.92');
        await expect(page.locator('#tiered-capacity-disk-size')).toHaveValue('3.84');
        await page.getByTitle('Import configuration from a JSON file', { exact: true }).first().click();
        const [chooser] = await Promise.all([
            page.waitForEvent('filechooser'),
            page.locator('#import-panel-sizer').getByRole('button', { name: 'Select JSON File', exact: true }).click()
        ]);
        await chooser.setFiles({ name: download.suggestedFilename(), mimeType: 'application/json', buffer: exported });
        await expect(page.locator('#workloads-list')).toContainText('Demo 3.2 TB storage');
        await expect(page.locator('#storage-config')).toHaveValue('mixed-flash');
        for (const id of ['capacity-disk-size', 'cache-disk-size', 'tiered-capacity-disk-size']) {
            await expect(page.locator('#' + id)).toHaveValue('3.2');
        }
        await expect(page.locator('#s2d-calculation-details')).toContainText('4 capacity drives × 3.2 TB = 25.6 TB');
    });
});

test('Infrastructure pool ownership and invalid addresses control real output readiness', { timeout: 90000 }, async t => {
    await visit(t, '/index.html?ui=infra-validation', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '2-Node Standard Cluster');
        const start = page.locator('#infra-ip-start');
        const end = page.locator('#infra-ip-end');
        const gateway = page.locator('#infra-default-gateway');
        const cidr = page.locator('#infra-cidr');
        const original = { start: await start.inputValue(), end: await end.inputValue(),
            gateway: await gateway.inputValue(), cidr: await cidr.inputValue() };
        const prefix = original.start.split('.').slice(0, 3).join('.') + '.';
        await edit(end, '');
        await edit(start, prefix + '100');
        await expect(end).toHaveValue(prefix + '105');
        await edit(end, prefix + '115');
        await edit(start, prefix + '101');
        await expect(end).toHaveValue(prefix + '115');
        await expect(page.locator('#generate-report-btn')).toBeEnabled();
        for (const [input, value, error] of [
            [gateway, 'not-an-ip', '#infra-gateway-error'],
            [gateway, prefix + '102', '#infra-gateway-error'],
            [cidr, '203.0.113.0/24', '#infra-ip-error'],
            [start, await page.getByRole('textbox', { name: /^IPv4 CIDR/ }).first().inputValue().then(ip => ip.split('/')[0]), '#infra-ip-error']
        ]) {
            await edit(input, value);
            await expect(page.locator(error)).toBeVisible();
            await expect(page.locator('#generate-report-btn')).toBeDisabled();
            await expect(page.locator('#generate-arm-btn')).toBeDisabled();
            await edit(cidr, original.cidr);
            await edit(start, prefix + '101');
            await edit(end, prefix + '115');
            await edit(gateway, original.gateway);
            await expect(page.locator('#generate-report-btn')).toBeEnabled();
        }
    });
});

test('Automatic infrastructure CIDR updates the reserved notice and outputs on the same node edit', { timeout: 90000 }, async t => {
    await visit(t, '/index.html?ui=auto-cidr-reserved-range', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '2-Node Standard Cluster');
        await page.getByRole('button', { name: '💾 Export', exact: true }).click();
        const payload = JSON.parse(await downloadText(page, page.getByRole('dialog').getByRole('button', { name: 'Export JSON', exact: true })));
        payload.state.nodes = '1';
        payload.state.nodeSettings = payload.state.nodeSettings.slice(0, 1);
        payload.state.infraCidrAuto = true;
        await page.getByRole('button', { name: '📁 Import', exact: true }).click();
        const [chooser] = await Promise.all([
            page.waitForEvent('filechooser'),
            page.getByText('Import ODIN Designer Configuration', { exact: true }).click()
        ]);
        await chooser.setFiles({ name: 'designer.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)) });
        await expect(page.locator('#step-3 .node-chip').filter({ hasText: /^1$/ })).toHaveAttribute('aria-pressed', 'true');
        await expect(page.getByRole('textbox', { name: /^IPv4 CIDR/ })).toHaveCount(1);
        const nodeIp = page.getByRole('textbox', { name: /^IPv4 CIDR/ }).first();
        const originalIp = await nodeIp.inputValue();
        await expect(page.locator('#generate-report-btn')).toBeEnabled();
        await expect(page.locator('#generate-arm-btn')).toBeEnabled();
        await expect(page.locator('#infra-aks-range-note')).not.toBeVisible();

        await edit(nodeIp, '10.100.0.2/24');
        await expect(page.locator('#infra-cidr')).toHaveValue('10.100.0.0/24');
        await expect(page.locator('#infra-aks-range-note')).toBeVisible();
        await expect(page.locator('[data-arb-range-mode="new_2610_no_aks"]')).toBeVisible();
        await expect(page.locator('#generate-report-btn')).toBeDisabled();
        await expect(page.locator('#generate-arm-btn')).toBeDisabled();
        await expect(page.locator('#wizard-progress-text')).not.toContainText('100%');

        await edit(nodeIp, originalIp);
        await expect(page.locator('#infra-aks-range-note')).not.toBeVisible();
        await expect(page.locator('#generate-report-btn')).toBeEnabled();
        await expect(page.locator('#generate-arm-btn')).toBeEnabled();
        await expect(page.locator('#wizard-progress-text')).toContainText('100%');
    });
});

test('Imported reserved infrastructure requires an eligible deployment choice', { timeout: 90000 }, async t => {
    await visit(t, '/index.html?ui=import-reserved-infrastructure', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '2-Node Standard Cluster');
        await page.getByRole('button', { name: '💾 Export', exact: true }).click();
        const payload = JSON.parse(await downloadText(page, page.getByRole('dialog').getByRole('button', { name: 'Export JSON', exact: true })));
        Object.assign(payload.state, {
            infraCidr: '10.100.0.0/24', infraCidrAuto: false,
            infra: { start: '10.100.0.10', end: '10.100.0.20' }, infraGateway: '10.100.0.1',
            infraGatewayManual: true, infraPoolManual: true, dnsServers: ['192.168.1.254'], proxy: 'no_proxy'
        });
        payload.state.nodeSettings.forEach((node, index) => { node.ipCidr = '10.100.0.' + (index + 2) + '/24'; });
        for (const mode of [null, 'unknown', 'pre_2610_or_aks', 'new_2610_no_aks']) {
            payload.state.arbReservedRangeMode = mode;
            await page.getByRole('button', { name: '📁 Import', exact: true }).click();
            const [chooser] = await Promise.all([
                page.waitForEvent('filechooser'),
                page.getByText('Import ODIN Designer Configuration', { exact: true }).click()
            ]);
            await chooser.setFiles({ name: 'designer.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(payload)) });
            await expect(page.locator('#infra-cidr')).toHaveValue('10.100.0.0/24');
            await expect(page.locator('#infra-ip-start')).toHaveValue('10.100.0.10');
            await expect(page.locator('#infra-ip-end')).toHaveValue('10.100.0.20');
            await expect(page.locator('#infra-default-gateway')).toHaveValue('10.100.0.1');
            const allowed = mode === 'new_2610_no_aks';
            await expect(page.locator('[data-arb-range-mode="pre_2610_or_aks"]')).toHaveAttribute('aria-pressed', String(mode === 'pre_2610_or_aks'));
            await expect(page.locator('[data-arb-range-mode="new_2610_no_aks"]')).toHaveAttribute('aria-pressed', String(allowed));
            await expect(page.locator('#generate-report-btn')).toHaveJSProperty('disabled', !allowed);
            await expect(page.locator('#generate-arm-btn')).toHaveJSProperty('disabled', !allowed);
            if (allowed) await expect(page.locator('#wizard-progress-text')).toContainText('100%');
            else await expect(page.locator('#wizard-progress-text')).not.toContainText('100%');
        }
        await page.locator('[data-arb-range-mode="pre_2610_or_aks"]').click();
        await expect(page.locator('#generate-report-btn')).toBeDisabled();
        await page.locator('[data-arb-range-mode="new_2610_no_aks"]').click();
        await expect(page.locator('#generate-report-btn')).toBeEnabled();
        await expect(page.locator('#generate-arm-btn')).toBeEnabled();
    });
});

test('Switchless three/four-node storage requires distinct custom subnets and survives switched inverse', { timeout: 90000 }, async t => {
    await visit(t, '/index.html?ui=switchless-subnets', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '4-Node High Performance');
        for (const nodes of [3, 4]) {
            await page.locator('#step-3 .node-chip').filter({ hasText: new RegExp('^' + nodes + '$') }).click();
            await page.locator('#step-4 .option-card[data-value="switchless"]').click();
            const dualLink = page.locator('#step-4 .option-card[data-value="dual_link"]');
            if (await dualLink.isVisible()) await dualLink.click();
            await page.locator('#step-5 .option-card[data-value="' + (nodes === 3 ? 6 : 8) + '"]').click();
            await page.locator('#port-config-confirm-btn').click();
            await page.locator('#step-6 .option-card[data-value="mgmt_compute"]').click();
            await expect(page.locator('#storage-auto-ip .option-card[data-value="enabled"]')).toHaveAttribute('aria-disabled', 'true');
            const subnets = page.locator('.custom-storage-subnet-input');
            const count = await subnets.count();
            assert.equal(count, nodes * (nodes - 1));
            for (let index = 0; index < count; index++) await edit(subnets.nth(index), '192.0.2.' + (16 * index) + '/28');
            const confirm = page.locator('#custom-storage-subnets-confirm-btn');
            await expect(confirm).toBeEnabled();
            await edit(subnets.nth(1), '192.0.2.0/28');
            await expect(confirm).toBeDisabled();
            await expect(page.locator('#generate-report-btn')).toBeDisabled();
            await expect(page.locator('#storage-subnet-error-1')).not.toBeEmpty();
            await edit(subnets.nth(1), 'invalid/24');
            await expect(confirm).toBeDisabled();
            await edit(subnets.nth(1), '192.0.2.16/28');
            await expect(confirm).toBeEnabled();
            await confirm.click();
        }
        await page.locator('#step-4 .option-card[data-value="switched"]').click();
        await page.locator('#step-5 .option-card[data-value="8"]').click();
        await page.locator('#port-config-confirm-btn').click();
        await page.locator('#step-6 .option-card[data-value="mgmt_compute"]').click();
        await page.locator('#storage-auto-ip .option-card[data-value="enabled"]').click();
        await expect(page.locator('#custom-storage-subnets')).not.toBeVisible();
        await expect(page.locator('#summary-content')).not.toContainText('192.0.2.0/28');
    });
});

test('Changing ports invalidates confirmations and the RDMA minimum cannot be removed', { timeout: 90000 }, async t => {
    await visit(t, '/index.html?ui=rdma-transitions', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '2-Node Standard Cluster');
        await page.locator('#port-config-confirmed-msg').getByRole('button', { name: 'Edit', exact: true }).click();
        const checked = page.locator('#port-config-grid .rdma-checkbox:checked');
        await expect(checked).toHaveCount(2);
        await checked.first().click();
        await expect(checked).toHaveCount(2);
        await expect(page.locator('#rdma-validation-warning')).toBeVisible();
        await expect(page.locator('#generate-arm-btn')).toBeDisabled();
        await page.locator('#port-config-grid .rdma-checkbox:not(:checked)').first().click();
        await expect(checked).toHaveCount(3);
        await checked.last().click();
        await expect(checked).toHaveCount(2);
        await expect(page.locator('#rdma-validation-warning')).not.toBeVisible();
        await page.locator('#port-config-confirm-btn').click();
        await expect(page.locator('#port-config-confirmed-msg')).toBeVisible();
        await page.locator('#step-5 .option-card[data-value="6"]').click();
        await expect(page.locator('#port-config-grid .port-config-card')).toHaveCount(6);
        await expect(page.locator('#port-config-confirm-btn')).toBeVisible();
        await expect(page.locator('#generate-report-btn')).toBeDisabled();
    });
});

test('Designer rejects Sizer files without changing the completed design', { timeout: 60000 }, async t => {
    await visit(t, '/index.html?ui=reciprocal-import', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '2-Node Standard Cluster');
        const summary = await page.locator('#summary-content').innerText();
        await page.getByRole('button', { name: '📁 Import', exact: true }).click();
        const [chooser] = await Promise.all([
            page.waitForEvent('filechooser'),
            page.getByText('Import ODIN Designer Configuration', { exact: true }).click()
        ]);
        await chooser.setFiles({ name: 'demo-sizer.json', mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify({ version: 5, clusterType: 'standard', workloads: [] })) });
        const dialog = page.getByRole('dialog', { name: 'Sizer configuration detected' });
        await expect(dialog).toContainText('Open Sizer, then use its Import button');
        await dialog.getByRole('button', { name: 'Stay in Designer', exact: true }).click();
        assert.equal(await page.locator('#summary-content').innerText(), summary);
        await expect(page.locator('#generate-arm-btn')).toBeEnabled();
    });
});

test('Custom NIC mapping validates required zones and invalidates on port changes', { timeout: 60000 }, async t => {
    await visit(t, '/index.html?ui=custom-nics', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '2-Node Standard Cluster');
        await page.locator('#step-5 .option-card[data-value="8"]').click();
        await page.locator('#port-config-confirm-btn').click();
        await page.locator('#step-6 .option-card[data-value="custom"]').click();
        const confirm = page.locator('#adapter-mapping-confirm-btn');
        const pool = page.locator('#adapter-pool-drop .adapter-pill');
        const ports = await pool.evaluateAll(elements => elements.map(element => element.dataset.portId));
        assert.equal(ports.length, 4);
        for (const id of ports) {
            await page.locator('#adapter-pool-drop .adapter-pill[data-port-id="' + id + '"]').click();
            await page.locator('#zone-drop-compute_1').click({ position: { x: 4, y: 4 } });
        }
        await expect(page.locator('#zone-drop-compute_1 .adapter-pill')).toHaveCount(4);
        await expect(confirm).toBeEnabled();
        const storage = page.locator('#zone-drop-storage .adapter-pill').first();
        const port = await storage.getAttribute('data-port-id');
        await storage.click();
        await page.locator('#adapter-pool-drop').click({ position: { x: 4, y: 4 } });
        await expect(page.locator('#zone-drop-storage .adapter-pill')).toHaveCount(1);
        await expect(confirm).toBeDisabled();
        await expect(page.locator('#generate-report-btn')).toBeDisabled();
        await page.locator('#adapter-pool-drop .adapter-pill[data-port-id="' + port + '"]').click();
        await page.locator('#zone-drop-storage').click({ position: { x: 4, y: 4 } });
        await expect(page.locator('#zone-drop-storage .adapter-pill')).toHaveCount(2);
        await expect(confirm).toBeEnabled();
        await confirm.click();
        await expect(page.locator('#adapter-mapping-status')).toHaveText('Mapping confirmed.');
        await page.locator('#overrides-confirm-btn').click();
        await page.locator('#step-5 .option-card[data-value="4"]').click();
        await expect(page.locator('#port-config-confirm-btn')).toBeVisible();
        await expect(page.locator('#adapter-mapping-container')).not.toBeVisible();
        await expect(page.locator('#generate-report-btn')).toBeDisabled();
        await expect(page.locator('#summary-content')).not.toContainText('Compute 1');
    });
});

test('ARM region validation and phase-specific downloads use the rendered choices', { timeout: 90000 }, async t => {
    await visit(t, '/index.html?ui=arm-downloads', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '2-Node Standard Cluster');
        const arm = await openOutput(page, '#generate-arm-btn');
        const unbound = await arm.locator('input[id^="input-"], select[id^="input-"]').evaluateAll(fields =>
            fields.filter(field => !field.labels.length).map(field => field.id));
        assert.deepEqual(unbound, []);
        await arm.locator('label[for="input-cluster-name"]').click();
        await expect(arm.locator('#input-cluster-name')).toBeFocused();
        await expect(arm.locator('meta[http-equiv="X-Content-Type-Options" i]')).toHaveCount(0);
        const location = arm.locator('#input-location');
        await expect(location.locator('option[value="usgovvirginia"]')).toHaveCount(0);
        await location.selectOption('');
        await expect(arm.locator('#location-error')).toBeVisible();
        await location.selectOption('custom');
        await edit(arm.locator('#input-location-custom'), 'not a region');
        await expect(arm.locator('#location-error')).toBeVisible();
        await edit(arm.locator('#input-location-custom'), 'northeurope');
        await expect(arm.locator('#location-error')).not.toBeVisible();
        await arm.locator('#input-deployment-mode').selectOption('Deploy');
        for (const mode of ['Validate', 'Deploy']) {
            const text = await downloadText(arm, arm.locator('#download-' + mode.toLowerCase() + '-parameters-btn'));
            const payload = JSON.parse(text);
            assert.equal(payload.parameters.location.value, 'northeurope');
            assert.equal(payload.parameters.deploymentMode.value, mode);
        }
        await edit(arm.locator('#input-subscription-id'), '00000000-0000-0000-0000-000000000001');
        await edit(arm.locator('#input-resource-group'), 'demo-azurelocal');
        for (const button of ['#gen-powershell-btn', '#gen-azcli-btn', '#export-devops-btn', '#export-github-btn']) {
            const text = await downloadText(arm, arm.locator(button));
            assert.match(text, /northeurope/);
            assert.match(text, /Validate/);
            assert.match(text, /Deploy/);
        }
        await location.selectOption('westeurope');
        await expect(arm.locator('#custom-location-code-container')).not.toBeVisible();
        const payload = JSON.parse(await downloadText(arm, arm.locator('#download-validate-parameters-btn')));
        assert.equal(payload.parameters.location.value, 'westeurope');
    });
});

test('Government cloud transition filters ARM regions and selects the government template', { timeout: 90000 }, async t => {
    await visit(t, '/index.html?ui=government-arm', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '2-Node Standard Cluster');
        await page.locator('.option-card[data-value="azure_government"]').click();
        const arizona = page.locator('.option-card[data-value="us_gov_arizona"]');
        await expect(arizona.locator('.preview-badge')).toHaveText('Preview');
        await arizona.click();
        await page.locator('#step-2 .option-card[data-value="medium"]').click();
        await page.locator('#step-3 .node-chip').filter({ hasText: /^2$/ }).click();
        for (const selector of [
            '#step-4 .option-card[data-value="switched"]', '#step-5 .option-card[data-value="4"]',
            '#port-config-confirm-btn', '#step-6 .option-card[data-value="mgmt_compute"]',
            '#adapter-mapping-confirm-btn', '#overrides-confirm-btn',
            '#step-7 .option-card[data-value="public"]', '#step-8 .option-card[data-value="no_arc"]',
            '#step-9 .option-card[data-value="no_proxy"]', '#step-9b .option-card[data-value="pe_disabled"]',
            '#step-10 .option-card[data-value="static"]', '#step-11 .option-card[data-value="default"]'
        ]) await page.locator(selector).click();
        for (const [input, value] of [
            [page.getByRole('textbox', { name: /^SAM Account name/ }).first(), 'demo01'],
            [page.getByRole('textbox', { name: /^IPv4 CIDR/ }).first(), '192.0.2.10/24'],
            [page.locator('#infra-cidr'), '192.0.2.0/24'], [page.locator('#infra-ip-start'), '192.0.2.50'],
            [page.locator('#infra-ip-end'), '192.0.2.55'], [page.locator('#infra-default-gateway'), '192.0.2.1']
        ]) await edit(input, value);
        await page.locator('#step-5-5 .option-card[data-value="Express"]').click();
        await expect(page.locator('#generate-arm-btn')).toBeEnabled();
        const arm = await openOutput(page, '#generate-arm-btn');
        await expect(arm.locator('#input-location option[data-cloud="azure_commercial"]')).toHaveCount(0);
        await expect(arm.locator('#input-location option[data-cloud="azure_government"]')).toHaveCount(2);
        await expect(arm.locator('#input-location')).toHaveValue('usgovarizona');
        await expect(arm.locator('#deploy-template-name')).toContainText('US Gov');
        const payload = JSON.parse(await downloadText(arm, arm.locator('#download-validate-parameters-btn')));
        assert.equal(payload.parameters.location.value, 'usgovarizona');
    });
});

test('Post-deployment connectivity changes are noted for connected designs only', { timeout: 90000 }, async t => {
    await visit(t, '/index.html?ui=post-deployment-connectivity', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '2-Node Standard Cluster');
        const note = page.locator('#post-deployment-connectivity-info');
        await expect(note).toBeVisible();
        await expect(note).toContainText('2610');
        await expect(note.getByRole('link', { name: 'move from public path to private path' }))
            .toHaveAttribute('href', /move-public-path-to-private-path/);
        const report = await openOutput(page, '#generate-report-btn');
        await expect(report.locator('body')).toContainText('Can be changed after deployment (preview, Azure Local 2610 or later)');
        const markdown = await downloadText(report, report.getByRole('button', { name: 'Download Markdown', exact: false }));
        assert.match(markdown, /- Can be changed after deployment \(preview, Azure Local 2610 or later\)/);
        await report.close();
        await page.locator('#step-1 .option-card[data-value="disconnected"]').click();
        await expect(note).toBeHidden();
    });
});

test('iSCSI external SAN is presented as generally available in Designer and Sizer', { timeout: 90000 }, async t => {
    await visit(t, '/index.html?ui=iscsi-ga', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '64-Node Disaggregated Storage Cluster');
        const iscsi = page.locator('#step-da1 .option-card[data-value="iscsi_6nic"]');
        await expect(iscsi).toBeVisible();
        await expect(iscsi.locator('.preview-badge')).toHaveCount(0);
        const availability = page.locator('#step-da1 .da1-san-note');
        await expect(availability).toContainText('Fibre Channel and iSCSI are generally available');
        await expect(availability).toContainText('iSCSI requires Azure Local version 2607 or later');
        await expect(availability).not.toContainText('Preview');
        await page.goto(server.url + '/sizer/index.html?ui=iscsi-ga');
        const sizerNote = page.locator('p', { hasText: 'External SAN attach requires' });
        await expect(sizerNote).toContainText('Fibre Channel and iSCSI are generally available');
        await expect(sizerNote).toContainText('iSCSI requires Azure Local version 2607 or later');
        await expect(sizerNote).not.toContainText('preview');
    });
});

test('Reserved-range manual checks and gateway checks reach the Designer and report', { timeout: 90000 }, async t => {
    await visit(t, '/index.html?ui=reserved-range-manual-checks', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '2-Node Standard Cluster');
        await page.locator('#step-9b .option-card[data-value="pe_enabled"]').click();
        await expect(page.locator('#pe-aks-reserved-range-note')).toBeVisible();
        await expect(page.locator('#pe-aks-reserved-range-note')).toContainText('10.96.0.0/12');
        await page.locator('#step-9b .option-card[data-value="pe_disabled"]').click();
        const report = await openOutput(page, '#generate-report-btn');
        const guidance = report.locator('#report-reserved-range-checks');
        await expect(guidance).toContainText('VM logical networks');
        await expect(guidance).toContainText('AKS logical networks');
        await expect(guidance).toContainText('Private endpoints used by AKS workloads');
        await expect(guidance.getByRole('link', { name: /IP address planning for AKS/ }))
            .toHaveAttribute('href', /aks-hci-ip-address-planning/);
        await expect(report.locator('body')).toContainText('Default gateway: outside Arc Resource Bridge reserved ranges');
        await expect(report.locator('body')).toContainText('Default gateway: outside the AKS service range (10.96.0.0/12)');
        const markdown = await downloadText(report, report.getByRole('button', { name: 'Download Markdown', exact: false }));
        assert.match(markdown, /\*\*Reserved IP ranges - manual checks\*\*/);
        assert.match(markdown, /- \[ \] AKS logical networks: must not overlap/);
        assert.match(markdown, /Default gateway: outside the AKS service range/);
    });
});

test('Outbound guide separates Arc Resource Bridge and AKS reserved ranges', async t => {
    await visit(t, '/docs/outbound-connectivity/?ui=reserved-ranges', async page => {
        const rows = page.locator('#reserved-subnets .reserved-subnets-table tbody tr');
        await expect(rows).toHaveCount(3);
        await expect(rows.nth(0)).toContainText('starting with 2610');
        await expect(rows.nth(0)).toContainText('10.96.0.0/24');
        await expect(rows.nth(1)).toContainText('created before 2610');
        await expect(rows.nth(1)).toContainText('10.96.0.0/12');
        await expect(rows.nth(2)).toContainText('AKS on Azure Local');
        await expect(rows.nth(2)).toContainText('10.96.0.0/12');
        await expect(page.locator('#reserved-subnets a[href*="reserved-ip-ranges-to-avoid"]')).toHaveCount(1);
    });
});

test('Offline report diagram bundle matches the source SVG assets', async () => {
    const window = {};
    vm.runInNewContext(await fs.readFile(path.resolve('report', 'diagram-assets.js'), 'utf8'), { window });
    const source = path.resolve('images', 'disaggregated');
    const names = (await fs.readdir(source)).filter(name => name.endsWith('.svg')).sort();
    assert.deepEqual(Object.keys(window.ODIN_REPORT_DIAGRAM_ASSETS).sort(), names);
    for (const name of names) {
        assert.equal(window.ODIN_REPORT_DIAGRAM_ASSETS[name], (await fs.readFile(path.join(source, name), 'utf8')).replace(/\r\n/g, '\n'),
            name + ': regenerate with node scripts/generate-report-diagram-assets.js');
    }
});

test('Report PDF pagination covers every source pixel without empty slices', async () => {
    const source = await fs.readFile(path.resolve('report', 'report.js'), 'utf8');
    const exportFunction = source.slice(source.indexOf('function exportReportPDF()'));
    for (const height of [1, 2529, 2530, 2531, 10000]) {
        const slices = [];
        await new Promise((resolve, reject) => {
            const canvas = { width: 1800, height };
            const document = {
                querySelector: () => ({ querySelectorAll: () => [] }),
                createElement: () => {
                    let sliceHeight = 0;
                    return {
                        set height(value) { sliceHeight = Math.floor(value); },
                        getContext: () => ({ drawImage: (...args) => slices.push([args[2], sliceHeight]) }),
                        toDataURL: () => sliceHeight ? 'png' : 'data:,'
                    };
                }
            };
            class Pdf {
                constructor() { this.internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 } }; }
                setFontSize() {}
                setTextColor() {}
                text() {}
                addPage() {}
                addImage(png) { assert.equal(png, 'png'); }
                save() { resolve(); }
            }
            const window = {
                getComputedStyle: () => ({ backgroundColor: '#fff' }),
                jspdf: { jsPDF: Pdf }
            };
            document.body = { classList: { contains: () => false } };
            const context = { document, window, html2canvas: () => Promise.resolve(canvas),
                console: { error: (_, error) => reject(error) }, alert: () => {} };
            vm.runInNewContext(exportFunction + '\nexportReportPDF();', context);
        });
        let next = 0;
        for (const [start, sliceHeight] of slices) {
            assert.equal(start, next);
            assert.ok(sliceHeight > 0);
            next += sliceHeight;
        }
        assert.equal(next, height);
    }
});

for (const [label, template] of [
    ['hci', '2-Node Standard Cluster'],
    ['disaggregated', '64-Node Disaggregated Storage Cluster']
]) {
    test('Report ' + label + ' exports retain actual design and guidance', { timeout: 180000 }, async t => {
        await visit(t, '/index.html?ui=report-' + label, async page => {
            await page.getByRole('button', { name: 'Skip', exact: true }).click();
            await loadTemplate(page, template);
            const firstName = await page.getByRole('textbox', { name: /^SAM Account name/ }).first().inputValue();
            const report = await openOutput(page, '#generate-report-btn');
            await expect(report.locator('#report-summary')).toContainText(firstName);
            for (const format of ['Word', 'Markdown']) {
                const text = await downloadText(report, report.getByRole('button', { name: 'Download ' + format, exact: false }));
                assert.ok(text.includes(firstName), format + ' includes configured machine names');
                assert.ok(/low.level design/i.test(text), format + ' includes the LLD scope guidance');
                assert.ok(/business or technical requirements/i.test(text), format + ' includes requirements guidance');
            }
            const scopeColor = await report.locator('#report-scope-note').evaluate(element => getComputedStyle(element).color);
            await report.locator('#print-friendly-btn').click();
            await expect(report.locator('body')).toHaveClass(/print-friendly-mode/);
            await expect(report.locator('#report-scope-note')).toHaveCSS('color',
                await report.locator('body').evaluate(element => getComputedStyle(element).color));
            await report.locator('#print-friendly-btn').click();
            await expect(report.locator('body')).not.toHaveClass(/print-friendly-mode/);
            await expect(report.locator('#report-scope-note')).toHaveCSS('color', scopeColor);
            for (const [button, extension, signature] of [
                ['#pptx-export-btn', 'pptx', 'PK'],
                ['button[onclick="exportReportPDF()"]', 'pdf', '%PDF-']
            ]) {
                const [download] = await Promise.all([
                    report.waitForEvent('download', { timeout: 120000 }), report.locator(button).click({ timeout: 120000 })
                ]);
                const target = path.join(artifacts, label + '.' + extension);
                await download.saveAs(target);
                const bytes = await fs.readFile(target);
                assert.equal(bytes.subarray(0, signature.length).toString(), signature);
                assert.ok(bytes.length > 10000, extension + ' is not an empty package');
            }
        });
    });
}

for (const [label, template] of [
    ['hci', '2-Node Standard Cluster'],
    ['disaggregated', '64-Node Disaggregated Storage Cluster']
]) {
    for (const [protocol, theme] of [['http', 'light'], ['file', 'dark'], ['file', 'light'], ['http', 'print-friendly']]) {
        test('Report PDF ' + label + ' ' + protocol + ' ' + theme + ' preserves readable diagrams', { timeout: 120000 }, async t => {
            const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
            const page = await context.newPage();
            let report;
            const pageErrors = [];
            context.on('page', child => child.on('pageerror', error => pageErrors.push(error.message)));
            page.on('pageerror', error => pageErrors.push(error.message));
            try {
                await page.goto(protocol === 'file' ? pathToFileURL(path.resolve('index.html')).href :
                    server.url + '/index.html?ui=pdf-palette');
                await page.getByRole('button', { name: 'Skip', exact: true }).click();
                if (theme === 'light') await page.locator('#theme-toggle').click();
                await loadTemplate(page, template);
                report = await openOutput(page, '#generate-report-btn');
                if (theme === 'print-friendly') await report.locator('#print-friendly-btn').click();
                const scopeColors = await report.locator('#report-scope-note').evaluate(element => ({
                    foreground: getComputedStyle(element).color.match(/\d+/g).slice(0, 3).map(Number),
                    background: getComputedStyle(document.body).backgroundColor.match(/\d+/g).slice(0, 3).map(Number)
                }));
                const sourceDiagram = report.locator('svg.switchless-diagram__svg').first();
                const diagramLabel = await sourceDiagram.getAttribute('aria-label');
                const primaryLabel = sourceDiagram.locator('text[fill="var(--text-primary)"]').first();
                const labelBox = await primaryLabel.evaluate(element => {
                    const box = element.getBBox();
                    const viewBox = element.ownerSVGElement.viewBox.baseVal;
                    return { x: box.x - viewBox.x, y: box.y - viewBox.y, width: box.width, height: box.height, svgWidth: viewBox.width };
                });
                const foreground = theme === 'print-friendly' ?
                    await report.locator('body').evaluate(element => getComputedStyle(element).color) :
                    await primaryLabel.evaluate(element => getComputedStyle(element).fill);
                const foregroundRgb = foreground.match(/\d+/g).slice(0, 3).map(Number);
                const fabricSvg = label === 'disaggregated' ?
                    await fs.readFile(path.resolve('images', 'disaggregated', 'leaf-spine-topology-four-racks.svg'), 'utf8') : null;
                const exportErrors = [];
                report.on('console', message => {
                    if (message.type() === 'error') exportErrors.push(message.text());
                });
                const failure = new Promise((resolve, reject) => {
                    report.once('dialog', async dialog => {
                        const message = dialog.message();
                        await dialog.accept();
                        reject(new Error(message + ' ' + exportErrors.join(' ')));
                    });
                });
                const download = report.waitForEvent('download', { timeout: 100000 });
                const capture = (async () => {
                    // Read cloned PNG sources atomically before html2canvas removes its iframe.
                    const imageSources = report.waitForFunction(({ diagramLabel, includeFabric }) => {
                        const frame = document.querySelector('iframe.html2canvas-container');
                        const images = Array.from(frame?.contentDocument?.images || []);
                        const png = images.find(image => image.alt === diagramLabel)?.getAttribute('src');
                        const fabricPng = images.find(image => image.alt === 'Leaf-spine topology for disaggregated Azure Local')?.getAttribute('src');
                        if (!png?.startsWith('data:image/png;base64,') ||
                            (includeFabric && !fabricPng?.startsWith('data:image/png;base64,'))) return null;
                        return { png, fabricPng };
                    }, { diagramLabel, includeFabric: !!fabricSvg }, { timeout: 30000 });
                    const [sources] = await Promise.all([
                        imageSources,
                        report.getByRole('button', { name: /Save as PDF/ }).click()
                    ]);
                    const { png, fabricPng } = await sources.jsonValue();
                    await sources.dispose();
                    return report.evaluate(async ({ png, fabricPng, fabricSvg, labelBox, foregroundRgb }) => {
                        const element = new Image();
                        element.src = png;
                        await element.decode();
                        const canvas = document.createElement('canvas');
                        const ctx = canvas.getContext('2d');
                        function sampleLabel(image, box, expectedForeground) {
                            canvas.width = Math.ceil(box.width);
                            canvas.height = Math.ceil(box.height);
                            ctx.drawImage(image, box.x, box.y, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
                            const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
                            let foregroundPixels = 0;
                            let foregroundColor;
                            let nearestColor = Infinity;
                            const colorCounts = new Map();
                            let backgroundColor;
                            let backgroundPixels = 0;
                            for (let i = 0; i < pixels.length; i += 4) {
                                if (pixels[i + 3] > 240) {
                                    const color = Array.from(pixels.slice(i, i + 3));
                                    const key = color.join(',');
                                    const count = (colorCounts.get(key) || 0) + 1;
                                    colorCounts.set(key, count);
                                    if (count > backgroundPixels) {
                                        backgroundPixels = count;
                                        backgroundColor = color;
                                    }
                                    const distance = expectedForeground.reduce((sum, channel, index) => sum + Math.abs(channel - pixels[i + index]), 0);
                                    if (distance < nearestColor) {
                                        nearestColor = distance;
                                        foregroundColor = color;
                                    }
                                    if (expectedForeground.every((channel, index) => Math.abs(channel - pixels[i + index]) <= 20)) foregroundPixels++;
                                }
                            }
                            return { foregroundPixels, foregroundColor, background: backgroundColor };
                        }
                        const scale = element.naturalWidth / labelBox.svgWidth;
                        const result = {
                            png,
                            ...sampleLabel(element, {
                                x: (labelBox.x - 2) * scale, y: (labelBox.y - 2) * scale,
                                width: (labelBox.width + 4) * scale, height: (labelBox.height + 4) * scale
                            }, foregroundRgb)
                        };
                        if (fabricPng) {
                            element.src = fabricPng;
                            await element.decode();
                            const source = new DOMParser().parseFromString(fabricSvg, 'image/svg+xml').documentElement;
                            const title = source.querySelector('text');
                            const colors = {};
                            canvas.width = canvas.height = 1;
                            for (const [key, color] of [
                                ['authoredBackground', source.style.backgroundColor],
                                ['foreground', title.getAttribute('fill')]
                            ]) {
                                ctx.clearRect(0, 0, 1, 1);
                                ctx.fillStyle = color;
                                ctx.fillRect(0, 0, 1, 1);
                                colors[key] = Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
                            }
                            const fontSize = Number(title.getAttribute('font-size'));
                            const fabricScale = element.naturalWidth / source.viewBox.baseVal.width;
                            result.fabric = {
                                png: fabricPng, authoredBackground: colors.authoredBackground,
                                ...sampleLabel(element, {
                                    x: 0, y: (Number(title.getAttribute('y')) - fontSize - 2) * fabricScale,
                                    width: element.naturalWidth, height: (fontSize + 4) * fabricScale
                                }, colors.foreground)
                            };
                        }
                        return result;
                    }, { png, fabricPng, fabricSvg, labelBox, foregroundRgb });
                })();
                const [file, diagram] = await Promise.race([Promise.all([download, capture]), failure]);
                const target = path.join(artifacts, 'pdf-' + label + '-' + protocol + '-' + theme);
                await file.saveAs(target + '.pdf');
                await fs.writeFile(target + '.png', Buffer.from(diagram.png.split(',')[1], 'base64'));
                const bytes = await fs.readFile(target + '.pdf');
                assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
                assert.ok(bytes.length > 10000, 'A complete PDF was downloaded');
                const luminance = rgb => rgb.map(value => {
                    const channel = value / 255;
                    return channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
                }).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
                const scopeForeground = luminance(scopeColors.foreground);
                const scopeBackground = luminance(scopeColors.background);
                const scopeContrast = (Math.max(scopeForeground, scopeBackground) + 0.05) /
                    (Math.min(scopeForeground, scopeBackground) + 0.05);
                assert.ok(scopeContrast >= 4.5, 'Report scope text contrast meets WCAG AA: ' + scopeContrast);
                assert.equal(luminance(foregroundRgb) < 0.5, theme !== 'dark', 'The requested report palette is active');
                t.diagnostic('Actual primary-label foreground pixels: ' + diagram.foregroundPixels);
                assert.ok(diagram.foregroundPixels >= 5, 'The rasterized label contains the expected foreground color');
                const textLuminance = luminance(diagram.foregroundColor);
                const backgroundLuminance = luminance(diagram.background);
                const contrast = (Math.max(textLuminance, backgroundLuminance) + 0.05) /
                    (Math.min(textLuminance, backgroundLuminance) + 0.05);
                t.diagnostic('Generated host-label local contrast: ' + contrast.toFixed(2) + ':1');
                assert.ok(contrast >= 4.5, 'Rasterized diagram text/background contrast must meet WCAG AA: ' + contrast);
                if (diagram.fabric) {
                    await fs.writeFile(target + '-fabric.png', Buffer.from(diagram.fabric.png.split(',')[1], 'base64'));
                    assert.deepEqual(diagram.fabric.background, diagram.fabric.authoredBackground,
                        'Fixed-palette fabric diagrams retain their authored background');
                    t.diagnostic('Actual fabric-label foreground pixels: ' + diagram.fabric.foregroundPixels);
                    assert.ok(diagram.fabric.foregroundPixels >= 5, 'Rasterized fabric diagram contains expected foreground glyph pixels');
                    const fabricText = luminance(diagram.fabric.foregroundColor);
                    const fabricBackground = luminance(diagram.fabric.background);
                    const fabricContrast = (Math.max(fabricText, fabricBackground) + 0.05) /
                        (Math.min(fabricText, fabricBackground) + 0.05);
                    t.diagnostic('Generated fabric-diagram local title contrast: ' + fabricContrast.toFixed(2) + ':1');
                    assert.ok(fabricContrast >= 4.5, 'Rasterized fabric diagram labels retain readable contrast');
                }
                assert.deepEqual(pageErrors, [], 'No uncaught exceptions');
                assert.deepEqual(exportErrors, [], 'No PDF export console errors');
            } catch (error) {
                await (report || page).screenshot({
                    path: path.join(artifacts, 'pdf-' + label + '-' + protocol + '-' + theme + '-failure.png'), timeout: 5000
                }).catch(captureError => t.diagnostic('Failure screenshot: ' + captureError.message));
                throw error;
            } finally {
                await context.close();
            }
        });
    }
}

test('Output Help is centered, keyboard-contained and independent across sizes and themes', { timeout: 180000 }, async t => {
    await visit(t, '/index.html?ui=output-help', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        await loadTemplate(page, '2-Node Standard Cluster');
        for (const [button, helpButton] of [
            ['#generate-arm-btn', '#arm-help-btn'], ['#generate-report-btn', '#report-help-btn']
        ]) {
            const [output] = await Promise.all([page.waitForEvent('popup'), page.locator(button).click()]);
            const guide = output.locator('dialog.odin-onboarding');
            await expect(guide).toBeVisible();
            await guide.getByRole('button', { name: 'Skip', exact: true }).click();
            for (const [width, height] of [[375, 667], [768, 1024], [1280, 900]]) {
                await output.setViewportSize({ width, height });
                for (let theme = 0; theme < 2; theme++) {
                    await page.locator('#theme-toggle').click();
                    await output.reload();
                    await expect(guide).toHaveCount(0);
                    await output.locator(helpButton).click();
                    for (let step = 0; step < 3; step++) {
                        const next = guide.getByRole('button', { name: step === 2 ? 'Get Started' : 'Next', exact: true });
                        await next.scrollIntoViewIfNeeded();
                        await output.waitForTimeout(300);
                        const geometry = await guide.evaluate(element => {
                            const bounds = element.getBoundingClientRect();
                            return { x: Math.abs(bounds.x + bounds.width / 2 - document.documentElement.clientWidth / 2),
                                y: Math.abs(bounds.y + bounds.height / 2 - innerHeight / 2) };
                        });
                        assert.ok(geometry.x <= 2 && geometry.y <= 2, 'Help is centered within 2 CSS pixels');
                        const first = guide.locator('a[href], button:not([hidden]):not([disabled])').first();
                        await first.focus();
                        await output.keyboard.press('Shift+Tab');
                        await expect(next).toBeFocused();
                        await output.keyboard.press('Tab');
                        await expect(first).toBeFocused();
                        await next.click();
                    }
                    await expect(guide).toHaveCount(0);
                    await expect(output.locator(helpButton)).toBeFocused();
                    await output.locator(helpButton).click();
                    await output.keyboard.press('Escape');
                    await expect(guide).toHaveCount(0);
                    await expect(output.locator(helpButton)).toBeFocused();
                    const actions = output.locator('.page-header-actions button');
                    for (const action of await actions.all()) {
                        await action.scrollIntoViewIfNeeded();
                        const bounds = await action.boundingBox();
                        assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 &&
                            bounds.x + bounds.width <= width && bounds.y + bounds.height <= height, 'Header action is in the viewport');
                        await action.click({ trial: true });
                    }
                }
            }
            if (button === '#generate-report-btn') {
                await output.locator('#print-friendly-btn').click();
                await output.locator(helpButton).click();
                await expect(guide).toBeVisible();
                await output.keyboard.press('Escape');
                await expect(output.locator('body')).toHaveClass(/print-friendly-mode/);
            }
            await output.close();
        }
    });
});

test('Designer handoffs replace stale topology in Sizer and ToR configuration', { timeout: 120000 }, async t => {
    await visit(t, '/index.html?ui=handoffs', async page => {
        await page.getByRole('button', { name: 'Skip', exact: true }).click();
        for (const [template, clusterType, nodes, profile] of [
            ['64-Node Disaggregated Storage Cluster', 'disaggregated', '64', 'disagg_fc'],
            ['2-Node Standard Cluster', 'standard', '2', 'hci_switched']
        ]) {
            await loadTemplate(page, template);
            const gateway = await page.locator('#infra-default-gateway').inputValue();
            const [sizer] = await Promise.all([page.waitForEvent('popup'), page.locator('#transfer-to-sizer-btn').click()]);
            await expect(sizer.locator('#designer-import-banner')).toBeVisible();
            const skip = sizer.getByRole('button', { name: 'Skip', exact: true });
            if (await skip.isVisible()) await skip.click();
            await expect(sizer.locator('#cluster-type')).toHaveValue(clusterType);
            await expect(sizer.locator('#node-count')).toHaveValue(nodes);
            await sizer.close();
            const [tor] = await Promise.all([page.waitForEvent('popup'),
                page.getByRole('button', { name: /Generate \/ Validate ToR Switch Configuration/ }).last().click()]);
            await expect(tor.locator('#sc-quick-start-mode-badge')).toHaveText('loaded from Designer');
            await expect(tor.locator('#sc-quick-start-profile')).toHaveValue(profile);
            await expect(tor.locator('#sc-infra-gateway')).toHaveValue(gateway);
            if (clusterType === 'disaggregated') await expect(tor.locator('#sc-quick-start-rack-count')).toHaveValue('4');
            await tor.close();
        }
    });
});

test('Published outbound SVG paths parse without malformed arc commands', { timeout: 60000 }, async t => {
    await visit(t, '/index.html?ui=svg-paths', async page => {
        for (const name of ['public-path-no-proxy-no-arc-gateway', 'public-path-no-proxy-with-arc-gateway',
            'public-path-proxy-no-arc-gateway', 'public-path-with-proxy-and-arc-gateway',
            'private-path-explicit-proxy-and-arc-gateway']) {
            const response = await page.request.get(server.url + '/docs/outbound-connectivity/images/' + name + '.svg');
            assert.equal(response.status(), 200, name + ': diagram asset is served');
            const result = await page.evaluate(text => {
                const svg = new DOMParser().parseFromString(text, 'image/svg+xml');
                const paths = Array.from(svg.querySelectorAll('path[d]'));
                return { count: paths.length, invalid: paths
                    .filter(element => !CSS.supports('d', 'path("' + element.getAttribute('d') + '")'))
                    .map(element => element.getAttribute('d')) };
            }, await response.text());
            assert.ok(result.count > 0, name + ': actual SVG paths are present');
            assert.deepEqual(result.invalid, [], name + ': all path data must parse, not just form valid XML');
        }
    });
});
