/**
 * Shared navigation bar component for all ODIN pages.
 *
 * Usage:
 *   <nav id="odin-nav" data-active="designer" data-base=""></nav>
 *   <script src="js/nav.js"></script>
 *
 *   data-active : "designer" | "knowledge" | "sizer" | "switch" | "s2d"  (which tab is highlighted)
 *   data-base   : relative path prefix to repo root, e.g. "" (root), "../" (sizer), "../../" (docs/outbound)
 */
(function() {
    'use strict';

    const nav = document.getElementById('odin-nav');
    if (!nav) return;

    const active = nav.getAttribute('data-active') || 'designer';
    let base = (nav.getAttribute('data-base') || '').replace(/[^a-zA-Z0-9\-._~/:]/g, '');

    // Ensure base ends with '/' if non-empty
    if (base && base.charAt(base.length - 1) !== '/') base += '/';

    const svgDesigner  = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>';
    const svgKnowledge = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>';
    const svgSizer     = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>';
    const svgSwitch    = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg>';
    const svgS2d       = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/></svg>';

    const tabs = [
        {
            id: 'knowledge',
            label: 'Knowledge',
            svg: svgKnowledge,
            href: (base || './') + '?tab=knowledge',
            badge: null
        },
        {
            id: 'sizer',
            label: 'Sizer',
            svg: svgSizer,
            href: base + 'sizer/',
            badge: null
        },
        {
            id: 'designer',
            label: 'Designer',
            svg: svgDesigner,
            href: (base || './') + '?tab=designer',
            badge: null
        },
        {
            id: 'switch',
            label: 'ToR Switch',
            svg: svgSwitch,
            href: base + 'switch-config/',
            badge: null
        },
        {
            id: 's2d',
            label: 'S2D Calc',
            svg: svgS2d,
            href: base + 's2d-calc/',
            badge: null
        }
    ];

    // On the Designer page the Designer "tab" is a <button> that calls switchOdinTab,
    // everywhere else it's a plain <a> link.
    let html = '<div class="odin-tab-container">';

    // Logo
    if (active === 'designer') {
        html += '<div class="odin-tab-logo">';
    } else {
        html += '<a href="' + (base || './') + '?tab=designer" class="odin-tab-logo">';
    }
    let logoFile = 'odin-logo.png';
    if (active === 'knowledge') {
        try {
            if (localStorage.getItem('odin-theme') === 'light') logoFile = 'odin-logo-white-background.png';
        } catch (error) {
            console.warn('Unable to read the saved navigation theme:', error);
        }
    }
    html += '<img src="' + base + 'images/' + logoFile + '" alt="Odin">';
    html += '<span>ODIN</span>';
    html += active === 'designer' ? '</div>' : '</a>';

    // Tab buttons
    for (let i = 0; i < tabs.length; i++) {
        const t = tabs[i];
        const isActive = t.id === active;
        const cls = 'odin-tab-btn' + (isActive ? ' active' : '');

        // On the main (designer) page, both Designer and Knowledge tabs are <button>s
        // that call switchOdinTab to swap content in-page.
        const isMainPage = (active === 'designer');

        if (isMainPage && (t.id === 'designer' || t.id === 'knowledge')) {
            html += '<button type="button" class="' + cls + '" data-tab="' + t.id + '" onclick="switchOdinTab(\'' + t.id + '\')">';
        } else if (isActive) {
            html += '<a href="#" class="' + cls + '" data-tab="' + t.id + '">';
        } else {
            html += '<a href="' + t.href + '" class="' + cls + '" data-tab="' + t.id + '">';
        }

        html += t.svg + ' ' + t.label;
        if (t.badge) {
            html += ' <span class="odin-tab-badge">' + t.badge + '</span>';
        }

        html += (isMainPage && (t.id === 'designer' || t.id === 'knowledge')) ? '</button>' : '</a>';
    }

    // Feedback link — open in a full new browser tab (no features string = tab, not popup)
    html += '<a href="https://github.com/Azure/odinforazurelocal/issues" onclick="event.preventDefault(); window.open(this.href, \'_blank\');" class="nav-theme-toggle" title="Raise feedback or issue" style="text-decoration: none; display: flex; align-items: center; gap: 6px;">\uD83D\uDCA1<span class="nav-feedback-text"> Feedback</span></a>';

    // Help button — re-launch the onboarding walkthrough for the active tool.
    if (active === 'designer' || active === 'sizer' || active === 'switch' || active === 's2d') {
        let helpFn = 'showNavHelp()';
        if (active === 'sizer') helpFn = 'showSizerOnboarding()';
        else if (active === 'switch') helpFn = 'showSwitchOnboarding()';
        else if (active === 's2d') helpFn = 'showS2dOnboarding()';
        html += '<button type="button" onclick="' + helpFn + '" class="nav-theme-toggle nav-help-btn" title="Show Getting Started guide">';
        html += '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 2.5-3 4"/><circle cx="12" cy="18" r="0.5" fill="currentColor"/></svg>';
        html += '<span class="nav-help-text"> Help</span></button>';
    }

    // Theme toggle
    html += '<button type="button" onclick="toggleTheme()" id="theme-toggle" class="nav-theme-toggle" style="margin-left: 0;" title="Toggle light/dark theme">\uD83C\uDF19</button>';

    // Page-views opt-out toggle — excludes this browser from the anonymous
    // page-view / feature-use counters. Persists in localStorage; also auto-on
    // when the browser sends Do Not Track or Global Privacy Control.
    // margin-left:0 keeps it adjacent to the theme toggle (the nav-theme-toggle
    // class applies margin-left:auto, which would otherwise push it to the far right).
    html += '<label id="nav-optout" class="nav-theme-toggle nav-optout" title="Page-views opt-out: when ticked, this browser is excluded from the anonymous page-view and feature-use counters. The setting is remembered in localStorage; browser Do Not Track and Global Privacy Control signals are also honoured automatically." style="display:flex; align-items:center; cursor:pointer; margin-left:0;">'
        + '<span class="nav-optout-text" style="margin-right:10px;">Page views opt-out</span>'
        + '<input type="checkbox" id="nav-optout-checkbox" style="margin:0; cursor:pointer;">'
        + '</label>';

    html += '</div>';

    nav.innerHTML = html;

    // Wire up the opt-out checkbox. analytics.js exposes isAnalyticsOptedOut() /
    // setAnalyticsOptOut(); if it loaded after nav.js or is missing, fall back
    // to the same localStorage key directly so the toggle still works.
    const optoutBox = document.getElementById('nav-optout-checkbox');
    if (optoutBox) {
        // Reflect saved opt-out state at render time. We can't rely on
        // isAnalyticsOptedOut() existing yet (analytics.js may load later, or
        // not at all on some pages), so read the localStorage key and the
        // DNT / GPC signals directly here.
        try {
            let optedOut = false;
            try {
                if (localStorage.getItem('odin-analytics-opt-out') === '1') optedOut = true;
            } catch (_) { /* localStorage blocked */ }
            if (!optedOut && (navigator.doNotTrack === '1' || navigator.doNotTrack === 'yes')) optedOut = true;
            if (!optedOut && navigator.globalPrivacyControl === true) optedOut = true;
            if (optedOut) optoutBox.checked = true;
        } catch (_) { /* defensive — leave unchecked */ }
        optoutBox.addEventListener('change', () => {
            if (typeof setAnalyticsOptOut === 'function') {
                setAnalyticsOptOut(optoutBox.checked);
            } else {
                try {
                    if (optoutBox.checked) localStorage.setItem('odin-analytics-opt-out', '1');
                    else localStorage.removeItem('odin-analytics-opt-out');
                } catch (_) { /* localStorage blocked */ }
            }
        });
    }

    // Define showNavHelp globally so the Help button works regardless of script load order.
    // Checks if the Knowledge tab is active; if so, calls showKnowledgeOnboarding()
    // (context-aware help for the Architecture Guide or AzLoFlows). Otherwise falls
    // back to the Designer onboarding walkthrough.
    if (active === 'designer' && !window.showNavHelp) {
        window.showNavHelp = function() {
            const knowledgeTab = document.getElementById('tab-knowledge');
            if (knowledgeTab && knowledgeTab.classList.contains('active')) {
                if (typeof window.showKnowledgeOnboarding === 'function') {
                    window.showKnowledgeOnboarding();
                    return;
                }
            }
            if (typeof showOnboarding === 'function') {
                showOnboarding();
            }
        };
    }
})();
