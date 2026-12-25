// ==UserScript==
// @name         Chrome Modular
// @namespace    https://github.com/KaiDevious/Chrome-Modular
// @version      0.1.0
// @description  A modular, user-configurable enhancement layer for websites in Google Chrome.
// @author       KaiDevious
// @match        http://*/*
// @match        https://*/*
// @run-at       document-idle
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(() => {
  'use strict';

  // Chrome Modular is a userscript layer, not a replacement for Chrome's
  // browser chrome. Userscripts cannot directly modify Chrome's address bar,
  // native tab strip, menus, or chrome:// pages.

  const VERSION = '0.1.0';
  const STORAGE_KEY = 'chrome-modular-settings';
  const DEFAULTS = {
    enabled: {
      darkPage: false,
      focusMode: false,
      readingWidth: false,
      pageInfo: true
    },
    panelPosition: 'right'
  };

  const MODULES = [
    {
      id: 'darkPage',
      name: 'Page Dark Mode',
      description: 'Apply a simple dark theme to the current website.',
      apply: (on) => document.documentElement.classList.toggle('cm-dark-page', on)
    },
    {
      id: 'focusMode',
      name: 'Focus Mode',
      description: 'Dim page distractions and emphasize the main content area.',
      apply: (on) => document.documentElement.classList.toggle('cm-focus-mode', on)
    },
    {
      id: 'readingWidth',
      name: 'Reading Width',
      description: 'Limit very wide text and article containers for easier reading.',
      apply: (on) => document.documentElement.classList.toggle('cm-reading-width', on)
    },
    {
      id: 'pageInfo',
      name: 'Page Information',
      description: 'Show the current page title and address in the Modular panel.',
      apply: () => {}
    }
  ];

  let settings = { ...DEFAULTS, ...(GM_getValue(STORAGE_KEY, {}) || {}) };
  settings.enabled = { ...DEFAULTS.enabled, ...(settings.enabled || {}) };

  const save = () => GM_setValue(STORAGE_KEY, settings);
  const applyModules = () => MODULES.forEach(module => module.apply(Boolean(settings.enabled[module.id])));

  GM_addStyle(`
    #chrome-modular-root { all: initial; position: fixed; z-index: 2147483647; font-family: Inter, system-ui, sans-serif; color: #f4f4f5; }
    #chrome-modular-root * { box-sizing: border-box; }
    #cm-launcher { position: fixed; right: 18px; bottom: 18px; width: 48px; height: 48px; border: 1px solid #555; border-radius: 16px; background: #17171d; color: #fff; font: 700 18px system-ui; cursor: pointer; box-shadow: 0 8px 30px #0006; }
    #cm-panel { position: fixed; right: 18px; bottom: 76px; width: min(340px, calc(100vw - 28px)); max-height: min(620px, calc(100vh - 100px)); overflow: auto; border: 1px solid #393943; border-radius: 18px; background: #17171df2; color: #f4f4f5; box-shadow: 0 18px 60px #0008; backdrop-filter: blur(18px); padding: 16px; display: none; }
    #cm-panel.cm-open { display: block; }
    .cm-header { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom: 4px; }
    .cm-brand { font-size: 17px; font-weight: 800; letter-spacing: -.4px; }
    .cm-version { color:#a1a1aa; font-size:11px; }
    .cm-subtitle { color:#a1a1aa; font-size:12px; margin: 4px 0 16px; }
    .cm-module { padding: 12px 0; border-top:1px solid #34343d; }
    .cm-module-head { display:flex; align-items:center; justify-content:space-between; gap:12px; }
    .cm-module-name { font-size:13px; font-weight:650; }
    .cm-module-desc { color:#a1a1aa; font-size:11px; line-height:1.45; margin-top:4px; max-width:245px; }
    .cm-switch { appearance:none; width:36px; height:21px; border-radius:20px; background:#52525b; position:relative; cursor:pointer; flex:none; }
    .cm-switch:checked { background:#7c5cff; }
    .cm-switch:after { content:''; position:absolute; width:15px; height:15px; border-radius:50%; background:white; top:3px; left:3px; transition:transform .15s; }
    .cm-switch:checked:after { transform:translateX(15px); }
    .cm-page-info { border-top:1px solid #34343d; padding-top:12px; margin-top:4px; color:#a1a1aa; font-size:11px; overflow-wrap:anywhere; }
    .cm-footer { color:#71717a; font-size:10px; margin-top:14px; }
    html.cm-dark-page { background:#111 !important; filter: invert(.88) hue-rotate(180deg); }
    html.cm-dark-page img, html.cm-dark-page video, html.cm-dark-page canvas, html.cm-dark-page picture { filter: invert(1) hue-rotate(180deg); }
    html.cm-focus-mode body > *:not(main):not(article):not([role="main"]):not(#chrome-modular-root) { opacity:.22; transition:opacity .2s; }
    html.cm-focus-mode main, html.cm-focus-mode article, html.cm-focus-mode [role="main"] { outline:1px solid #7c5cff22; }
    html.cm-reading-width main, html.cm-reading-width article, html.cm-reading-width [role="main"] { max-width: 850px !important; margin-left:auto !important; margin-right:auto !important; }
  `);

  const root = document.createElement('div');
  root.id = 'chrome-modular-root';
  root.innerHTML = `
    <button id="cm-launcher" type="button" aria-label="Open Chrome Modular" title="Chrome Modular">M</button>
    <section id="cm-panel" aria-label="Chrome Modular panel">
      <div class="cm-header"><div class="cm-brand">CHROME MODULAR</div><div class="cm-version">v${VERSION}</div></div>
      <div class="cm-subtitle">Your browser. Your modules.</div>
      <div id="cm-modules"></div>
      <div id="cm-page-info" class="cm-page-info"></div>
      <div class="cm-footer">Userscript edition · Modules run locally in this page</div>
    </section>`;

  (document.body || document.documentElement).appendChild(root);
  const panel = root.querySelector('#cm-panel');
  const launcher = root.querySelector('#cm-launcher');
  const modulesHost = root.querySelector('#cm-modules');

  MODULES.forEach(module => {
    const row = document.createElement('div');
    row.className = 'cm-module';
    const head = document.createElement('div');
    head.className = 'cm-module-head';
    const label = document.createElement('div');
    const name = document.createElement('div');
    name.className = 'cm-module-name';
    name.textContent = module.name;
    const desc = document.createElement('div');
    desc.className = 'cm-module-desc';
    desc.textContent = module.description;
    label.append(name, desc);
    const toggle = document.createElement('input');
    toggle.className = 'cm-switch';
    toggle.type = 'checkbox';
    toggle.checked = Boolean(settings.enabled[module.id]);
    toggle.setAttribute('aria-label', 'Toggle ' + module.name);
    toggle.addEventListener('change', () => {
      settings.enabled[module.id] = toggle.checked;
      module.apply(toggle.checked);
      save();
      updatePageInfo();
    });
    head.append(label, toggle);
    row.append(head);
    modulesHost.append(row);
  });

  function updatePageInfo() {
    const info = root.querySelector('#cm-page-info');
    if (!settings.enabled.pageInfo) {
      info.hidden = true;
      return;
    }
    info.hidden = false;
    info.textContent = document.title + ' · ' + location.hostname;
  }

  launcher.addEventListener('click', () => panel.classList.toggle('cm-open'));
  document.addEventListener('keydown', event => {
    if (event.altKey && event.shiftKey && event.code === 'KeyM') {
      panel.classList.toggle('cm-open');
    }
    if (event.key === 'Escape') panel.classList.remove('cm-open');
  });

  applyModules();
  updatePageInfo();
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('Open Chrome Modular', () => panel.classList.add('cm-open'));
    GM_registerMenuCommand('Reset Chrome Modular modules', () => {
      settings = structuredClone(DEFAULTS);
      save();
      location.reload();
    });
  }
})();
