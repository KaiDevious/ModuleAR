// ==UserScript==
// @name         Chrome Modular
// @namespace    https://github.com/KaiDevious/Chrome-Modular
// @version      0.3.0
// @description  Modular Chrome webpage enhancements with the ModuleAR search module.
// @author       KaiDevious
// @match        http://*/*
// @match        https://*/*
// @run-at       document-idle
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_xmlhttpRequest
// @connect      html.duckduckgo.com
// ==/UserScript==

(() => {
  'use strict';

  // Userscripts can modify webpages, not Chrome's native toolbar, tab strip,
  // menus, or chrome:// pages. The store in this version is a curated local
  // catalogue; it does not execute remote code.

  const VERSION = '0.3.0';
  const STORAGE_KEY = 'chrome-modular-settings';
  const CATALOG = [
    { id: 'moduleAR', name: 'ModuleAR Search', description: 'Search the web from inside Chrome Modular, with results displayed in its own panel.', category: 'Search', defaultInstalled: true, defaultEnabled: true, apply: () => {} },
    { id: 'darkPage', name: 'Page Dark Mode', description: 'Apply an approximate dark theme to the current website.', category: 'Appearance', defaultInstalled: true, defaultEnabled: false,
      apply: on => document.documentElement.classList.toggle('cm-dark-page', on) },
    { id: 'focusMode', name: 'Focus Mode', description: 'Reduce visual distractions around the main content.', category: 'Productivity', defaultInstalled: true, defaultEnabled: false,
      apply: on => document.documentElement.classList.toggle('cm-focus-mode', on) },
    { id: 'readingWidth', name: 'Reading Width', description: 'Constrain wide article and main-content areas.', category: 'Reading', defaultInstalled: true, defaultEnabled: false,
      apply: on => document.documentElement.classList.toggle('cm-reading-width', on) },
    { id: 'pageInfo', name: 'Page Information', description: 'Show the current page title and hostname in the panel.', category: 'Utilities', defaultInstalled: true, defaultEnabled: true,
      apply: () => {} },
    { id: 'hideSticky', name: 'Hide Sticky Headers', description: 'Temporarily hide common sticky and fixed page headers.', category: 'Appearance', defaultInstalled: false, defaultEnabled: false,
      apply: on => document.documentElement.classList.toggle('cm-hide-sticky', on) },
    { id: 'compactMedia', name: 'Compact Media', description: 'Limit oversized images and videos so they do not dominate the page.', category: 'Appearance', defaultInstalled: false, defaultEnabled: false,
      apply: on => document.documentElement.classList.toggle('cm-compact-media', on) },
    { id: 'underlineLinks', name: 'Clear Links', description: 'Underline links to make clickable text easier to identify.', category: 'Accessibility', defaultInstalled: false, defaultEnabled: false,
      apply: on => document.documentElement.classList.toggle('cm-clear-links', on) }
  ];

  const defaultInstalled = CATALOG.filter(m => m.defaultInstalled).map(m => m.id);
  const defaults = { installed: defaultInstalled, enabled: Object.fromEntries(CATALOG.map(m => [m.id, m.defaultEnabled])) };
  let settings = GM_getValue(STORAGE_KEY, {}) || {};
  settings = {
    installed: Array.isArray(settings.installed) ? settings.installed.filter(id => CATALOG.some(m => m.id === id)) : [...defaults.installed],
    enabled: { ...defaults.enabled, ...(settings.enabled || {}) }
  };
  const save = () => GM_setValue(STORAGE_KEY, settings);
  const byId = id => CATALOG.find(m => m.id === id);
  const isInstalled = id => settings.installed.includes(id);

  GM_addStyle(`
    #chrome-modular-root { all:initial; position:fixed; z-index:2147483647; font-family:Inter,system-ui,sans-serif; color:#f4f4f5; }
    #chrome-modular-root * { box-sizing:border-box; }
    #cm-launcher { position:fixed; right:18px; bottom:18px; width:48px; height:48px; border:1px solid #555; border-radius:16px; background:#17171d; color:#fff; font:800 18px system-ui; cursor:pointer; box-shadow:0 8px 30px #0006; }
    #cm-panel { position:fixed; right:18px; bottom:76px; width:min(430px,calc(100vw - 28px)); max-height:min(680px,calc(100vh - 100px)); overflow:auto; border:1px solid #393943; border-radius:18px; background:#17171df5; color:#f4f4f5; box-shadow:0 18px 60px #0008; backdrop-filter:blur(18px); padding:16px; display:none; }
    #cm-panel.cm-open { display:block; }
    .cm-header { display:flex; align-items:center; justify-content:space-between; gap:12px; }
    .cm-brand { font-size:16px; font-weight:850; letter-spacing:-.4px; }
    .cm-version,.cm-muted { color:#a1a1aa; font-size:11px; }
    .cm-subtitle { color:#a1a1aa; font-size:12px; margin:4px 0 14px; }
    .cm-tabs { display:flex; gap:6px; border-bottom:1px solid #34343d; margin-bottom:8px; }
    .cm-tab { border:0; border-bottom:2px solid transparent; background:transparent; color:#a1a1aa; padding:9px 10px; font:600 12px system-ui; cursor:pointer; }
    .cm-tab[aria-selected="true"] { color:#fff; border-bottom-color:#8b72ff; }
    .cm-view[hidden] { display:none; }
    .cm-module { padding:12px 0; border-bottom:1px solid #34343d; }
    .cm-module-head { display:flex; align-items:center; justify-content:space-between; gap:12px; }
    .cm-module-name { font-size:13px; font-weight:700; }
    .cm-module-desc { color:#a1a1aa; font-size:11px; line-height:1.45; margin-top:4px; max-width:260px; }
    .cm-category { color:#9b8aff; font-size:10px; margin-top:5px; }
    .cm-switch { appearance:none; width:36px; height:21px; border-radius:20px; background:#52525b; position:relative; cursor:pointer; flex:none; }
    .cm-switch:checked { background:#7c5cff; }
    .cm-switch:after { content:''; position:absolute; width:15px; height:15px; border-radius:50%; background:white; top:3px; left:3px; transition:transform .15s; }
    .cm-switch:checked:after { transform:translateX(15px); }
    .cm-action { border:1px solid #555563; border-radius:9px; background:#292933; color:#fff; padding:7px 11px; font:650 11px system-ui; cursor:pointer; }
    .cm-action:hover { background:#383844; }
    .cm-action:disabled { opacity:.45; cursor:default; }
    .cm-page-info { border-top:1px solid #34343d; padding-top:12px; margin-top:12px; color:#a1a1aa; font-size:11px; overflow-wrap:anywhere; }
    .cm-footer { color:#71717a; font-size:10px; margin-top:14px; line-height:1.5; }
    .cm-empty { color:#a1a1aa; font-size:12px; padding:18px 4px; text-align:center; }
    .cm-search-form { display:flex; gap:7px; margin:12px 0; }
    .cm-search-input { min-width:0; flex:1; border:1px solid #494954; border-radius:10px; background:#22222b; color:#fff; padding:11px 12px; font:13px system-ui; outline:none; }
    .cm-search-input:focus { border-color:#8b72ff; box-shadow:0 0 0 2px #8b72ff33; }
    .cm-search-result { padding:12px 0; border-bottom:1px solid #34343d; }
    .cm-search-result a { color:#b5a8ff; font-size:13px; font-weight:700; text-decoration:none; overflow-wrap:anywhere; }
    .cm-search-result a:hover { text-decoration:underline; }
    .cm-result-url { color:#8f8f9b; font-size:10px; margin:4px 0; overflow-wrap:anywhere; }
    .cm-result-snippet { color:#d4d4d8; font-size:11px; line-height:1.5; }
    .cm-search-status { color:#a1a1aa; font-size:11px; padding:8px 2px; }
    html.cm-dark-page { background:#111 !important; filter:invert(.88) hue-rotate(180deg); }
    html.cm-dark-page img,html.cm-dark-page video,html.cm-dark-page canvas,html.cm-dark-page picture { filter:invert(1) hue-rotate(180deg); }
    html.cm-focus-mode body > *:not(main):not(article):not([role="main"]):not(#chrome-modular-root) { opacity:.22; transition:opacity .2s; }
    html.cm-focus-mode main,html.cm-focus-mode article,html.cm-focus-mode [role="main"] { outline:1px solid #7c5cff22; }
    html.cm-reading-width main,html.cm-reading-width article,html.cm-reading-width [role="main"] { max-width:850px !important; margin-left:auto !important; margin-right:auto !important; }
    html.cm-hide-sticky header[style*="fixed"],html.cm-hide-sticky header[style*="sticky"],html.cm-hide-sticky [role="banner"] { position:static !important; top:auto !important; }
    html.cm-compact-media img,html.cm-compact-media video { max-height:55vh !important; max-width:100% !important; object-fit:contain; }
    html.cm-clear-links a { text-decoration:underline !important; text-underline-offset:3px !important; }
  `);

  const root = document.createElement('div');
  root.id = 'chrome-modular-root';
  root.innerHTML = `
    <button id="cm-launcher" type="button" aria-label="Open Chrome Modular" title="Chrome Modular">M</button>
    <section id="cm-panel" aria-label="Chrome Modular panel">
      <div class="cm-header"><div class="cm-brand">CHROME MODULAR</div><div class="cm-version">v${VERSION}</div></div>
      <div class="cm-subtitle">Your browser. Your modules.</div>
      <div class="cm-tabs" role="tablist">
        <button class="cm-tab" id="cm-tab-installed" role="tab" aria-selected="true">Installed</button>
        <button class="cm-tab" id="cm-tab-store" role="tab" aria-selected="false">Module Store</button>
        <button class="cm-tab" id="cm-tab-search" role="tab" aria-selected="false">ModuleAR</button>
      </div>
      <div id="cm-installed-view" class="cm-view"></div>
      <div id="cm-store-view" class="cm-view" hidden></div>
      <div id="cm-search-view" class="cm-view" hidden></div>
      <div id="cm-page-info" class="cm-page-info"></div>
      <div class="cm-footer">Local curated catalogue · No remote code is downloaded or executed.<br>Userscript edition: webpage features only, not Chrome's native toolbar or tabs.</div>
    </section>`;
  (document.body || document.documentElement).appendChild(root);

  const panel = root.querySelector('#cm-panel');
  const launcher = root.querySelector('#cm-launcher');
  const installedView = root.querySelector('#cm-installed-view');
  const storeView = root.querySelector('#cm-store-view');
  const installedTab = root.querySelector('#cm-tab-installed');
  const storeTab = root.querySelector('#cm-tab-store');
  const searchTab = root.querySelector('#cm-tab-search');
  const searchView = root.querySelector('#cm-search-view');

  function setView(view) {
    const store = view === 'store';
    installedView.hidden = store;
    storeView.hidden = !store;
    searchView.hidden = view !== 'search';
    installedTab.setAttribute('aria-selected', String(view === 'installed'));
    storeTab.setAttribute('aria-selected', String(store));
    searchTab.setAttribute('aria-selected', String(view === 'search'));
  }

  function setupModuleAR() {
    searchView.replaceChildren();
    const heading = document.createElement('div');
    heading.className = 'cm-brand';
    heading.textContent = 'ModuleAR';
    const tagline = document.createElement('div');
    tagline.className = 'cm-subtitle';
    tagline.textContent = 'Search the web, right inside Chrome Modular.';
    const form = document.createElement('form');
    form.className = 'cm-search-form';
    const input = document.createElement('input');
    input.className = 'cm-search-input';
    input.type = 'search';
    input.placeholder = 'Search the web…';
    input.setAttribute('aria-label', 'Search the web');
    input.autocomplete = 'off';
    const submit = document.createElement('button');
    submit.className = 'cm-action';
    submit.type = 'submit';
    submit.textContent = 'Search';
    form.append(input, submit);
    const status = document.createElement('div');
    status.className = 'cm-search-status';
    status.textContent = 'Powered by DuckDuckGo search results.';
    const results = document.createElement('div');
    searchView.append(heading, tagline, form, status, results);

    form.addEventListener('submit', event => {
      event.preventDefault();
      const query = input.value.trim();
      if (!query) { input.focus(); return; }
      results.replaceChildren();
      status.textContent = 'Searching…';
      submit.disabled = true;
      const finish = () => { submit.disabled = false; };
      if (typeof GM_xmlhttpRequest !== 'function') {
        status.textContent = 'Search request access is unavailable. Open results on DuckDuckGo instead.';
        finish();
        return;
      }
      GM_xmlhttpRequest({
        method: 'GET',
        url: 'https://html.duckduckgo.com/html/?q=' + encodeURIComponent(query),
        timeout: 20000,
        onload: response => {
          finish();
          if (response.status < 200 || response.status >= 300) {
            status.textContent = 'Search failed (' + response.status + '). Try again.';
            return;
          }
          const parsed = new DOMParser().parseFromString(response.responseText, 'text/html');
          const entries = Array.from(parsed.querySelectorAll('.result')).slice(0, 10);
          let count = 0;
          entries.forEach(entry => {
            const sourceLink = entry.querySelector('.result__a');
            if (!sourceLink) return;
            let target;
            try {
              target = new URL(sourceLink.getAttribute('href'), 'https://html.duckduckgo.com');
              if (target.hostname.endsWith('duckduckgo.com') && target.pathname === '/l/') {
                const redirected = target.searchParams.get('uddg');
                if (redirected) target = new URL(redirected);
              }
            } catch (_) { return; }
            if (!['http:', 'https:'].includes(target.protocol)) return;
            const card = document.createElement('article');
            card.className = 'cm-search-result';
            const link = document.createElement('a');
            link.href = target.href;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.textContent = sourceLink.textContent.trim() || target.hostname;
            const url = document.createElement('div');
            url.className = 'cm-result-url';
            url.textContent = target.hostname + target.pathname;
            const snippet = document.createElement('div');
            snippet.className = 'cm-result-snippet';
            const snippetSource = entry.querySelector('.result__snippet');
            snippet.textContent = snippetSource ? snippetSource.textContent.trim() : '';
            card.append(link, url, snippet);
            results.append(card);
            count++;
          });
          status.textContent = count ? count + ' results · Search powered by DuckDuckGo.' : 'No results found. Try a different search.';
        },
        onerror: () => { finish(); status.textContent = 'Could not reach the search service. Check your connection.'; },
        ontimeout: () => { finish(); status.textContent = 'Search timed out. Please try again.'; }
      });
    });
  }

  function makeModuleCard(module, storeMode) {
    const card = document.createElement('div');
    card.className = 'cm-module';
    const head = document.createElement('div');
    head.className = 'cm-module-head';
    const info = document.createElement('div');
    const name = document.createElement('div');
    name.className = 'cm-module-name';
    name.textContent = module.name;
    const desc = document.createElement('div');
    desc.className = 'cm-module-desc';
    desc.textContent = module.description;
    const category = document.createElement('div');
    category.className = 'cm-category';
    category.textContent = module.category;
    info.append(name, desc, category);

    let control;
    if (storeMode) {
      control = document.createElement('button');
      control.className = 'cm-action';
      control.textContent = isInstalled(module.id) ? 'Installed' : 'Install';
      control.disabled = isInstalled(module.id);
      control.addEventListener('click', () => {
        if (!isInstalled(module.id)) {
          settings.installed.push(module.id);
          settings.enabled[module.id] = false;
          save();
          render();
        }
      });
    } else {
      control = document.createElement('input');
      control.className = 'cm-switch';
      control.type = 'checkbox';
      control.checked = Boolean(settings.enabled[module.id]);
      control.setAttribute('aria-label', 'Toggle ' + module.name);
      control.addEventListener('change', () => {
        settings.enabled[module.id] = control.checked;
        module.apply(control.checked);
        save();
        updatePageInfo();
      });
      const remove = document.createElement('button');
      remove.className = 'cm-action';
      remove.textContent = 'Remove';
      remove.title = 'Uninstall this module';
      remove.addEventListener('click', () => {
        module.apply(false);
        settings.installed = settings.installed.filter(id => id !== module.id);
        settings.enabled[module.id] = false;
        save();
        render();
      });
      const controls = document.createElement('div');
      controls.style.cssText = 'display:flex;align-items:center;gap:8px;flex:none';
      controls.append(control, remove);
      control = controls;
    }
    head.append(info, control);
    card.append(head);
    return card;
  }

  function render() {
    installedView.replaceChildren();
    storeView.replaceChildren();
    const installed = CATALOG.filter(m => isInstalled(m.id));
    const available = CATALOG.filter(m => !isInstalled(m.id));
    if (!installed.length) {
      const empty = document.createElement('div');
      empty.className = 'cm-empty';
      empty.textContent = 'No modules installed. Visit the Module Store to add some.';
      installedView.append(empty);
    } else installed.forEach(m => installedView.append(makeModuleCard(m, false)));

    if (!available.length) {
      const empty = document.createElement('div');
      empty.className = 'cm-empty';
      empty.textContent = 'You have installed every module in this catalogue.';
      storeView.append(empty);
    } else available.forEach(m => storeView.append(makeModuleCard(m, true)));
  }

  function updatePageInfo() {
    const info = root.querySelector('#cm-page-info');
    info.hidden = !settings.enabled.pageInfo || !isInstalled('pageInfo');
    if (!info.hidden) info.textContent = document.title + ' · ' + location.hostname;
  }

  function applyModules() {
    CATALOG.forEach(module => module.apply(isInstalled(module.id) && Boolean(settings.enabled[module.id])));
  }

  launcher.addEventListener('click', () => panel.classList.toggle('cm-open'));
  installedTab.addEventListener('click', () => setView('installed'));
  storeTab.addEventListener('click', () => setView('store'));
  searchTab.addEventListener('click', () => {
    if (isInstalled('moduleAR') && settings.enabled.moduleAR) setView('search');
    else setView('installed');
  });
  document.addEventListener('keydown', event => {
    if (event.altKey && event.shiftKey && event.code === 'KeyM') panel.classList.toggle('cm-open');
    if (event.key === 'Escape') panel.classList.remove('cm-open');
  });

  render();
  setupModuleAR();
  applyModules();
  updatePageInfo();

  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('Open Chrome Modular', () => panel.classList.add('cm-open'));
    GM_registerMenuCommand('Open Chrome Modular Store', () => { panel.classList.add('cm-open'); setView('store'); });
    GM_registerMenuCommand('Open ModuleAR Search', () => { panel.classList.add('cm-open'); setView('search'); });
    GM_registerMenuCommand('Reset Chrome Modular', () => {
      settings = { installed: [...defaults.installed], enabled: { ...defaults.enabled } };
      save();
      location.reload();
    });
  }
})();
