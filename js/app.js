/* CVilized — application (router, home, gallery, editor) */
(function () {
  'use strict';
  const RF = window.RF;
  const { ICONS: IC, SECTION_TYPES, SIDE_TYPES, FONTS, PALETTE, ACTION_VERBS, TEMPLATES, CATEGORIES, DEFAULT_SETTINGS,
    settingsFromTemplate, renderResume, renderSection, fontStack, ensureFont, esc, uid, sampleResume, blankResume, dateRange, paperDims } = RF;

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const app = $('#app');
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const tplById = (id) => RF.ALL_TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
  const isAts = (t) => t.cats.includes('ATS-Friendly');

  /* ================= Storage ================= */
  const KEY = 'rf.docs.v1';
  const cleanDoc = (d) => Object.assign(d, { name: String(d.name || 'Untitled résumé'), settings: RF.cleanSettings(d.settings), data: RF.cleanData(d.data) });
  function readDisk() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { return []; }
    if (!raw) return [];
    try {
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) throw new Error('not a list');
      return list.filter((d) => d && d.id && d.data).map(cleanDoc);
    } catch (e) {
      // unreadable: keep a copy instead of letting the next save overwrite it
      try { localStorage.setItem(KEY + '.damaged', raw); } catch (er) { /* */ }
      return [];
    }
  }
  let docs = readDisk();
  let known = new Set(docs.map((d) => d.id)); // ids this tab has seen in storage
  let saveTimer = null;
  /* Another tab may have saved since we last looked. For each résumé the newest version wins;
     one that vanished from storage was deleted there, one we have never seen was created there. */
  function mergeDisk() {
    const disk = readDisk(), onDisk = new Map(disk.map((d) => [d.id, d]));
    let openChanged = false;
    docs = docs.filter((d) => onDisk.has(d.id) || !known.has(d.id) || (saveTimer && E.doc === d));
    const mine = new Set(docs.map((d) => d.id));
    docs.forEach((d) => {
      const o = onDisk.get(d.id);
      if (o && (o.updatedAt || 0) > (d.updatedAt || 0)) { Object.assign(d, o); if (E.doc === d) openChanged = true; }
    });
    disk.forEach((o) => { if (!mine.has(o.id) && !known.has(o.id)) docs.unshift(o); });
    return openChanged;
  }
  function persist() {
    mergeDisk();
    saveTimer = null;
    try { localStorage.setItem(KEY, JSON.stringify(docs)); known = new Set(docs.map((d) => d.id)); setSaveState('saved'); return true; }
    catch (e) { setSaveState('error'); toast('Could not save — browser storage is full. Try a smaller photo.', 'alert'); return false; }
  }
  function scheduleSave() { setSaveState('saving'); clearTimeout(saveTimer); saveTimer = setTimeout(persist, 450); }
  function setSaveState(st) {
    const el = $('#save-state'); if (!el) return;
    el.innerHTML = st === 'saving' ? 'Saving…' : st === 'error' ? `<span style="color:var(--bad)">Not saved</span>` : `${IC.check} Saved`;
  }
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return;
    const openChanged = mergeDisk();
    known = new Set(readDisk().map((d) => d.id));
    if (view === 'editor' && E.doc) {
      if (!docs.includes(E.doc)) { E.doc = null; clearTimeout(E.histTimer); location.hash = '#/'; toast('This résumé was deleted in another tab', 'alert'); return; }
      if (openChanged) { commitNow(); renderPanel(); renderPreview(); const n = $('#docname'); if (n) n.value = E.doc.name; toast('Updated with changes from another tab'); }
    } else if (view === 'home' && !modalStack.length && !document.hasFocus()) { const y = scrollY; renderHome(); scrollTo(0, y); }
  });
  function createDoc(templateId, withSample) {
    const t = tplById(templateId);
    const d = { id: uid(), name: withSample ? 'My Résumé' : 'Untitled Résumé', createdAt: Date.now(), updatedAt: Date.now(), settings: settingsFromTemplate(t), data: withSample ? sampleResume() : blankResume(), jd: '' };
    docs.unshift(d); persist();
    return d;
  }

  /* gallery sample (with a neutral avatar) */
  const AVATAR = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c7d2fe"/><stop offset="1" stop-color="#a5b4fc"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><circle cx="50" cy="40" r="17" fill="#eef2ff"/><path d="M16 100c2-22 17-33 34-33s32 11 34 33z" fill="#eef2ff"/></svg>');
  const GALLERY_DATA = (() => { const d = sampleResume(); d.basics.photo = AVATAR; return d; })();

  /* ================= UI helpers ================= */
  function toast(msg, icon, action) {
    const root = $('#toast-root');
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `${IC[icon || 'check']}<span>${esc(msg)}</span>`;
    if (icon === 'alert') t.querySelector('svg').style.color = '#f87171';
    const gone = () => { t.classList.add('out'); setTimeout(() => t.remove(), 300); };
    if (action) {
      $$('.toast', root).forEach((x) => { if (x.querySelector('button')) x.remove(); }); // only the latest action can be taken
      const b = document.createElement('button'); b.type = 'button'; b.textContent = action.label;
      b.addEventListener('click', () => { gone(); action.fn(); }); t.appendChild(b);
    }
    root.appendChild(t);
    setTimeout(gone, action ? 9000 : 2600);
  }

  let menuEl = null;
  function closeMenu(refocus) { if (menuEl) { const from = menuEl._from; menuEl.remove(); menuEl = null; if (refocus === true && from && from.isConnected) from.focus(); } }
  function openMenu(anchor, html, onPick, cls) {
    closeMenu();
    const m = document.createElement('div');
    m.className = 'menu ' + (cls || '');
    m.innerHTML = html;
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect();
    const mw = m.offsetWidth, mh = m.offsetHeight;
    let left = r.right - mw; if (left < 8) left = Math.min(r.left, window.innerWidth - mw - 8);
    let top = r.bottom + 6; if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 6);
    m.style.left = Math.max(8, left) + 'px'; m.style.top = top + 'px';
    m.addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (!b) return; e.stopPropagation(); const keep = onPick(b.dataset.v, b); if (!keep) closeMenu(); });
    m._from = anchor;
    m.addEventListener('keydown', (e) => {
      const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return;
      e.preventDefault(); const bs = $$('button', m); bs[(bs.indexOf(document.activeElement) + d + bs.length) % bs.length].focus();
    });
    menuEl = m;
    const first = m.querySelector('button'); if (first) first.focus({ preventScroll: true });
    return m;
  }
  const mi = (v, icon, label, extra, cls) => `<button data-v="${v}" class="${cls || ''}">${icon ? IC[icon] : ''}<span class="mi-text">${label}${extra && !extra.startsWith('kbd:') ? `<small>${extra}</small>` : ''}</span>${extra && extra.startsWith('kbd:') ? `<kbd>${extra.slice(4)}</kbd>` : ''}</button>`;
  document.addEventListener('mousedown', (e) => { if (menuEl && !menuEl.contains(e.target)) closeMenu(); });
  window.addEventListener('resize', () => closeMenu());

  let modalStack = [];
  function openModal({ title, body, foot, wide, cls, keep, onMount, onClose }) { // keep: a stray click outside must not lose a half-filled form
    const bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal ${wide ? 'wide' : ''} ${cls || ''}" role="dialog" aria-modal="true" aria-label="${title}"><div class="modal-head"><h3>${title}</h3><button class="icon-btn" data-close aria-label="Close">${IC.x}</button></div><div class="modal-body scroll">${body}</div>${foot ? `<div class="modal-foot">${foot}</div>` : ''}</div>`;
    const from = document.activeElement;
    $('#modal-root').appendChild(bg);
    bg.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const f = $$('button, a[href], input, select, textarea, [tabindex="0"]', bg).filter((x) => !x.disabled && x.offsetParent && !x.closest('[inert]')); if (!f.length) return;
      const at = document.activeElement;
      if (e.shiftKey && (at === f[0] || !bg.contains(at))) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && at === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    const close = () => { bg.remove(); if (from && from.isConnected && from.focus) from.focus({ preventScroll: true }); modalStack = modalStack.filter((x) => x !== close); if (onClose) onClose(); };
    bg.addEventListener('mousedown', (e) => { if (e.target === bg && !keep) close(); });
    bg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
    modalStack.push(close);
    if (onMount) onMount(bg, close);
    if (!bg.contains(document.activeElement)) { const box = bg.querySelector('.modal'); box.tabIndex = -1; box.focus({ preventScroll: true }); }
    return close;
  }
  function confirmBox(title, msg, okLabel, danger) {
    return new Promise((res) => {
      let ok = false;
      openModal({
        title, body: `<p>${msg}</p>`,
        foot: `<button class="btn" data-close>Cancel</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${okLabel || 'OK'}</button>`,
        onMount: (bg, close) => { const b = bg.querySelector('[data-ok]'); b.focus(); b.addEventListener('click', () => { ok = true; close(); }); },
        onClose: () => res(ok),
      });
    });
  }
  function promptBox(title, label, value) {
    return new Promise((res) => {
      let out = null;
      openModal({
        title, body: `<div class="field"><label>${label}</label><input class="input" id="prompt-in" value="${esc(value || '')}"></div>`,
        foot: `<button class="btn" data-close>Cancel</button><button class="btn btn-primary" data-ok>Save</button>`,
        onMount: (bg, close) => {
          const inp = bg.querySelector('#prompt-in'); inp.focus(); inp.select();
          const go = () => { out = inp.value.trim(); close(); };
          bg.querySelector('[data-ok]').addEventListener('click', go);
          inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
        },
        onClose: () => res(out),
      });
    });
  }

  /* thumbnails */
  function thumbHtml(data, settings, extraCls) {
    return `<div class="thumb ${settings.paper === 'letter' ? 'letter' : ''} ${extraCls || ''}"><div class="thumb-inner" inert>${renderResume(data, settings, {})}</div></div>`;
  }
  function lazyThumb(tplId, data, base) {
    return `<div class="thumb" data-lazy="${tplId}" ${base ? 'data-mine="1"' : ''}><div class="thumb-inner" inert></div></div>`;
  }
  function fitThumbs(root) {
    $$('.thumb', root).forEach((t) => {
      const inner = t.firstElementChild; const r = inner && inner.firstElementChild;
      if (!r) return;
      inner.style.transform = `scale(${t.clientWidth / r.offsetWidth})`;
    });
  }
  let io = null;
  function observeLazy(root, dataFor) {
    if (io) io.disconnect();
    io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target; io.unobserve(el);
        const t = tplById(el.dataset.lazy);
        const { data, settings } = dataFor(t, el);
        el.firstElementChild.innerHTML = renderResume(data, settings, {});
        fitThumbs(el.parentElement);
      });
    }, { rootMargin: '400px' });
    $$('[data-lazy]', root).forEach((el) => io.observe(el));
  }
  window.addEventListener('resize', () => fitThumbs(document));
  if (document.fonts) document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', () => { fitThumbs(document); if (view === 'editor') renderPreview(); });

  /* theme */
  const THEME_KEY = 'rf.theme';
  function applyTheme(t, save = true) { document.documentElement.dataset.theme = t; if (save) { try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* */ } } }
  let savedTheme = null; try { savedTheme = localStorage.getItem(THEME_KEY); } catch (e) { /* storage blocked */ }
  applyTheme(savedTheme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'), false);
  const themeBtn = () => `<button class="icon-btn" data-act="theme" title="Toggle dark mode" aria-label="Toggle dark mode">${document.documentElement.dataset.theme === 'dark' ? IC.sun : IC.moon}</button>`;

  const LOGO_MARK = `<svg class="lm" viewBox="0 0 40 40" aria-hidden="true"><g class="lm-sheet"><path class="lm-paper" d="M6 2H27L38 13V34A4 4 0 0 1 34 38H6A4 4 0 0 1 2 34V6A4 4 0 0 1 6 2Z"/><path class="lm-fold" d="M27 2V9A4 4 0 0 0 31 13H38Z"/><path class="lm-c" pathLength="1" d="M19.5 16.8A6.5 6.5 0 1 0 19.5 25.2"/><path class="lm-v" pathLength="1" d="M22.5 15.5L26.5 26.5L30.5 15.5"/><path class="lm-hl" pathLength="1" d="M8.5 32.3L31.5 31"/></g></svg>`;
  const logoMark = (attrs) => `<span class="logo-mark" ${attrs || ""}>${LOGO_MARK}</span>`;
  const logo = () => `<a class="logo" href="#/" aria-label="CVilized home">${logoMark()}<span class="logo-word"><i>CV</i>ilized</span></a>`;

  /* 5×5 pixel icons (Verseo-style) */
  const PIX = {
    import: '..#..|..#..|#.#.#|.###.|#####', score: '.###.|#...#|#.#.#|#...#|.###.', match: '#...#|.#.#.|..#..|.#.#.|#...#',
    grid: '##.##|##.##|.....|##.##|##.##', eye: '.....|.###.|##.##|.###.|.....', brush: '...##|..###|.###.|##...|#....',
    export: '..#..|.###.|#.#.#|..#..|..#..', lock: '.###.|.#.#.|#####|##.##|#####', user: '.###.|.###.|..#..|#####|#####',
    bag: '.###.|#####|#.#.#|#####|#####', cap: '..#..|.###.|#####|.#.#.|.###.', star: '..#..|#####|.###.|.#.#.|#...#', globe: '.###.|#.#.#|#####|#.#.#|.###.',
  };
  const FIC = { import: 'upload', score: 'chart', match: 'target', grid: 'grid', eye: 'eye', brush: 'palette', export: 'download', lock: 'lock' };
  function pix(name, color) {
    const rows = (PIX[name] || PIX.grid).split('|');
    let r = '';
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') r += `<rect x="${x + .1}" y="${y + .1}" width=".8" height=".8" rx=".14" fill="${color}"/>`; }));
    return `<svg class="pix" viewBox="0 0 5 5" aria-hidden="true">${r}</svg>`;
  }
  const ARROW = `<svg viewBox="0 0 60 40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 6c18-6 40-2 48 22"/><path d="M43 24l8 6 3-9"/></svg>`;
  const STAR = `<svg viewBox="0 0 60 150" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" aria-hidden="true"><path d="M40 40v70a12 12 0 0 1-24 0V28a20 20 0 0 1 40 0v86a26 26 0 0 1-52 0V44"/></svg>`;

  function navHtml(active) {
    return `<div class="progress"></div>
    <nav class="nav">${logo()}<span style="flex:1"></span>
      <div class="nav-right">${themeBtn()}<button class="btn" data-act="open-import">${IC.upload}<span class="hide-sm">Import</span></button><a class="btn btn-primary" href="#/templates"><span>Create résumé</span></a></div></nav>
    <nav class="dock" aria-label="Sections">
      <a href="#/" data-dock="top" class="${active === 'home' ? 'on' : ''}">Home</a>
      <a href="#/templates" data-dock="templates" class="${active === 'templates' ? 'on' : ''}">Templates</a>
      <a href="#/applications" data-dock="jobs" class="${active === 'jobs' ? 'on' : ''}">Applications</a>
      <a role="button" tabindex="0" data-act="open-import" data-dock="import" class="opt-sm">Import</a>
      <a href="#/#features" data-dock="features" class="opt-sm">Features</a>
      <a href="#/#faq" data-dock="faq" class="opt-sm">FAQ</a>
    </nav>`;
  }
  const finalHtml = () => `<section class="final"><span class="asterisk a1">${STAR}</span><span class="asterisk a2">${STAR}</span><div class="wrap">
      <span class="kicker" data-reveal><span>Get started</span></span>
      <h2 class="display" data-split>Your next job starts on <b class="hl">page one.</b></h2>
      <p data-reveal>Pick a template or bring your old résumé. Your work saves itself as you go — right here in your browser.</p>
      <div class="hero-cta" data-reveal><a class="btn btn-primary btn-lg" href="#/templates">Choose a template</a><button class="btn btn-lg btn-pill" data-act="open-import">Import my résumé</button></div>
      <div class="foot"><span>© ${new Date().getFullYear()} CVilized · Free, private, open source (AGPL-3.0)</span><span><a href="https://github.com/iboopathiraja/cvilized" target="_blank" rel="noopener noreferrer">Source code</a><a href="#/templates">Templates</a><a role="button" tabindex="0" data-act="open-import">Import</a><a role="button" tabindex="0" data-act="readback-file">Test a PDF</a><a role="button" tabindex="0" data-act="theme2">Light / Dark</a><a role="button" tabindex="0" data-act="wipe-data">Erase my data</a></span></div>
    </div></section>`;

  /* ================= Router ================= */
  let view = '';
  let pageTimers = [];
  const later = (fn, ms) => { const id = setTimeout(fn, ms); pageTimers.push(() => clearTimeout(id)); };
  const every = (fn, ms) => { const id = setInterval(fn, ms); pageTimers.push(() => clearInterval(id)); return id; };
  function clearPage() { pageTimers.forEach((f) => f()); pageTimers = []; RF.motion.destroy(); }
  function mount(html, quiet) {
    app.innerHTML = html; if (quiet) return;
    app.classList.remove('entering'); void app.offsetWidth; app.classList.add('entering');
    setTimeout(() => app.classList.remove('entering'), 800);
  }
  function route() {
    closeMenu(); modalStack.slice().forEach((c) => c());
    clearPage();
    document.body.classList.remove('in-editor');
    const h = location.hash.replace(/^#\/?/, '');
    const [p, arg] = h.split('/');
    if (p === 'edit' && arg) {
      const d = docs.find((x) => x.id === arg);
      if (d) { document.body.classList.add('in-editor'); return openEditor(d); }
      location.hash = '#/'; return;
    }
    if (p === 'templates') return renderGallery();
    if (p === 'applications') { view = 'jobs'; J.render(); RF.motion.init(app); return; }
    renderHome();
  }
  window.addEventListener('hashchange', route);

  /* ================= Home ================= */
  const HERO_CYCLE = ['standard', 'aurora', 'executive', 'consultant', 'silicon', 'boardroom', 'cascade', 'sapphire'];
  const PLAIN = () => Object.assign(settingsFromTemplate(tplById('compact')), { fontBody: 'Inter', fontHead: 'Inter', accent: '#111111', titleStyle: 'plain', showIcons: false });
  function heroSettings(id) { return settingsFromTemplate(tplById(id)); }
  function docCard(d) {
    const main = J.mainOf(d);
    return `<div class="doc-card" data-open="${d.id}"><div class="tframe">${thumbHtml(d.data, d.settings)}</div><div class="doc-meta"><div><b><a href="#/edit/${d.id}">${esc(d.name)}</a></b><small>${d.baseId ? `Tailored${main ? ' from ' + esc(main.name) : ''}` : esc(tplById(d.settings.templateId).name)} · ${timeAgo(d.updatedAt)}</small></div><button class="icon-btn sm" data-act="doc-menu" data-id="${d.id}" aria-label="More options">${IC.more}</button></div></div>`;
  }
  let allDocs = false; // home shows the 8 latest until asked for the rest
  function docsSection() {
    const list = docs.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)), n = J.count(), due = J.due();
    return `<section class="continue" id="my-resumes"><div class="wrap"><div class="continue-head"><div><span class="kicker" data-reveal><span>Your résumés</span></span><h3 data-reveal>Pick up where you left off</h3></div><div class="jstrip-b" data-reveal>${due ? `<a class="btn" href="#/applications">${due} follow-up${due > 1 ? 's' : ''} due</a>` : n ? `<a class="btn" href="#/applications">Applications (${n})</a>` : ''}<button class="btn" data-act="job-tailor">${IC.target} Tailor for a job</button><a class="btn btn-primary" href="#/templates">${IC.plus} New</a></div></div>
      <div class="continue-row ${allDocs ? 'all' : ''}">${(allDocs ? list : list.slice(0, 8)).map(docCard).join('')}<a class="doc-card" href="#/templates" style="text-decoration:none"><span class="doc-new"><span class="plus">${IC.plus}</span>New résumé</span></a></div>${list.length > 8 ? `<button class="btn btn-sm" data-act="all-docs">${allDocs ? 'Show fewer' : `Show all ${list.length} résumés`}</button>` : ''}</div></section>`;
  }
  function renderHome() {
    view = 'home'; document.title = 'CVilized — Free résumé builder';
    const mq = TEMPLATES.map((t) => `<span>${esc(t.name)}</span><span class="star">✳</span>`).join('');
    const showcase = ['standard', 'harvard', 'aurora', 'consultant', 'executive', 'silicon'];
    const C = { g: '#7ccf6f', y: '#f5b62e', v: '#8f8bff', r: '#ec6b5e', b: '#5aa7ff', k: '#181818' };
    const features = [
      ['import', C.k, 'Smart import', 'Drop in an old PDF or Word résumé and every field is filled in for you.', 'No retyping.'],
      ['score', C.g, 'Résumé check', 'Checks your writing and layout, then reads your finished PDF back to show what an employer’s system finds in it.', 'Know before you apply.'],
      ['match', C.y, 'Tailor and track', 'Make a copy for each job, see which of its skills you never mention, and log what you sent, where and when.', 'Remember every application.'],
      ['grid', C.v, `${TEMPLATES.length} templates`, 'Classic, modern, creative and ATS-safe designs. Switch any time, keep your words.', 'One click to restyle.'],
      ['eye', C.b, 'Live preview', 'See every keystroke on a real A4 or Letter page, with page-break guides.', 'What you see is the PDF.'],
      ['brush', C.r, 'Full control', `Colours, ${Object.keys(FONTS).length} fonts, layouts, headings, spacing, and fit to one page.`, 'Make it yours.'],
      ['export', C.k, 'Every format', 'Selectable-text PDF, Word, Markdown, plain text and JSON backups.', 'Ready for any form.'],
      ['lock', C.g, 'Private', 'No account, no uploads, no tracking. Everything stays in your browser.', 'Your data, your device.'],
    ];
    const faqs = [
      ['Is CVilized really free?', 'Yes. Every template, the analyzer, import and every download format are free. There is no paywall at the download step and no account to create.'],
      ['Where is my résumé stored?', 'Only in your own browser, on your device. Nothing is uploaded to a server. To move to another computer, open Applications and choose “Back up everything”, then restore that file there.'],
      ['Do you track me or show ads?', 'No. There are no ads, analytics, cookies or accounts. CVilized is open source (AGPL-3.0 licence), so anyone can check the code. A security policy in the page limits it to the font and file-reader libraries it needs, and your résumé is never sent to them. Use “Erase my data” at the bottom of the page to delete everything stored in this browser.'],
      ['Can I import my existing résumé?', 'Yes — PDF (including two-column layouts and LinkedIn exports), Word .docx, text, Markdown, RTF, or a photo/scan. You review every detected field before it is saved.'],
      ['Will my résumé pass applicant tracking systems?', 'PDFs keep real, selectable text, and templates marked ATS use a single-column layout that parses cleanly. You can also <button type="button" class="jlink" data-act="readback-file">test any résumé PDF</button> to see which details software finds in it. No tool can promise a pass: every employer sets up its system differently.'],
      ['Can I use it on my phone?', 'Yes. The editor switches to an Edit / Preview toggle on small screens, and your work saves automatically.'],
    ];
    const cases = [
      ['Students & graduates', 'Little experience? Lead with education, projects and skills. Clean one-page templates keep the focus on your potential.', ['Graduate', 'Fresh Graduate', 'Compact ATS']],
      ['Career changers', 'Re-frame what you have done for where you are going. Job match shows the keywords your new field expects.', ['Cascade', 'Clarity', 'Atlas']],
      ['Experienced professionals', 'Years of roles on two pages, not five. Executive layouts, fit-to-page and a strict analyzer keep it sharp.', ['Executive', 'Pinnacle', 'Harvard']],
    ];
    mount(`${navHtml('home')}
    <section class="hero" id="top">
      <span class="asterisk a1">${STAR}</span><span class="asterisk a2">${STAR}</span>
      <div class="wrap">
        <div class="tape" data-reveal><span>FREE</span><i></i><span>NO SIGN-UP</span><i></i><span>${TEMPLATES.length} TEMPLATES</span><i></i><span>REAL PDF</span></div>
        <h1 class="display" data-split>
          <span class="row">Make your <button class="sheet" id="hero-tog" aria-pressed="false" aria-label="Design the résumé"><span class="sh-in"><i class="p"></i><i class="h"></i><i class="t"></i><i></i><i></i><i class="m"></i><i></i><i class="m"></i></span></button> résumé</span>
          <span class="row">hard to <button class="stamp off" id="hero-blob" aria-label="Design the résumé"><svg viewBox="0 0 100 100"><defs><path id="stp" d="M50 50m-37 0a37 37 0 1 1 74 0a37 37 0 1 1-74 0"/></defs><circle cx="50" cy="50" r="47" class="o"/><circle cx="50" cy="50" r="27" class="o2"/><g class="ring"><text><textPath href="#stp">HIRED ✦ HIRED ✦ HIRED ✦ HIRED ✦</textPath></text></g><path class="ck" d="M39 51l8 8 15-16"/></svg></button> <b class="hl">ignore.</b></span>
        </h1>
        <div class="hero-note-hand hand" data-reveal style="--d:200ms">${ARROW} tap the page &amp; watch it get designed</div>
        <p class="lead" data-reveal style="--d:300ms">Pick a template, type or import your story, download a real PDF. Free, private and done in minutes.</p>
        <div class="hero-cta" data-reveal style="--d:400ms"><a class="btn btn-primary btn-lg" href="#/templates">Create my résumé</a><button class="btn btn-lg btn-pill" data-act="open-import">Import old résumé</button></div>
      </div>
      <div class="hero-sky" data-reveal style="--d:500ms">
        <span class="hand hand-2">live preview, real PDF ${ARROW}</span>
        <div class="window">
          <div class="win-bar"><span class="win-tab on">${IC.file} Jordan_Rivera.pdf</span><span class="win-stat"><b></b>Saved</span></div>
          <div class="win-body">
            <div class="win-side">
              <div class="win-tabs"><span class="on">Content</span><span>Design</span><span>Analyze</span></div>
              ${[['user', C.k, 'Personal details', ''], ['bag', C.b, 'Experience', '3 roles'], ['cap', C.v, 'Education', '1'], ['star', C.y, 'Skills', '7'], ['globe', C.g, 'Languages', '2']].map(([i, c, l, s], k) => `<div class="win-row ${k === 1 ? 'on' : ''}" data-wrow="${k}">${pix(i, c)}${l}<small>${s}</small></div>`).join('')}
              <div class="win-field">Senior Product Engineer</div><div class="win-field">Northwind Labs · Austin, TX</div>
            </div>
            <div class="win-canvas" id="hero-page">${thumbHtml(GALLERY_DATA, PLAIN())}</div>
            <div class="win-panel">
              <h5>Writing check</h5><div class="win-score"><b>${RF.analyze(GALLERY_DATA, 1).score}</b><small>out of 100<br>for this example</small></div>
              <h5>Accent</h5><div class="win-sw" id="hero-sw">${['#2563eb', '#0d9488', '#e11d48', '#7c3aed', '#ea580c', '#111827'].map((c) => `<i style="background:${c}"></i>`).join('')}</div>
              <h5>Font</h5><div class="win-font" id="hero-font">Inter</div>
              <div class="win-dl">Download PDF</div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <div class="marquee" aria-hidden="true"><div class="marquee-label">${TEMPLATES.length} templates, including</div><div class="marquee-track">${mq}${mq}</div></div>

    ${docs.length ? docsSection() : ''}

    <section class="band" id="why"><div class="wrap">
      <div class="sec-head"><span class="kicker" data-reveal><span>The difference</span></span><h2 class="h2" data-split>Where résumé stress ends, <b>interviews begin</b></h2><p class="lead" data-reveal>Most tools either fight your formatting or ask for money at the download button. This one does neither.</p></div>
      <div class="diff" data-reveal>
        <div><h4>Word processors</h4><ul><li>Layout breaks every time you edit</li><li>No idea if it parses in ATS</li><li>Starting from a blank page</li></ul></div>
        <div><h4>Typical builders</h4><ul><li>Pay to download your own work</li><li>Account and email required</li><li>Your data on their servers</li></ul></div>
        <div class="best"><h4>CVilized</h4><ul><li>Free PDF, Word and text downloads</li><li>Import your old résumé in seconds</li><li>Writing, layout and job-match checks</li><li>Nothing leaves your browser</li></ul></div>
      </div>
    </div></section>

    <section class="band" id="features"><div class="wrap">
      <div class="sec-head"><span class="kicker" data-reveal><span>Features</span></span><h2 class="h2" data-split>Everything you need to <b>stand out</b></h2><p class="lead" data-reveal>Create, refine and tailor a résumé without starting from scratch every time.</p></div>
      <div class="fgrid">${features.map(([i, c, t, d, e], k) => `<div class="fcard" data-reveal style="--d:${(k % 4) * 70}ms"><span class="ftile">${IC[FIC[i]] || IC.file}</span><span class="fno">${String(k + 1).padStart(2, '0')}</span><h3>${t}</h3><p>${d}</p><em>${e}</em></div>`).join('')}</div>
    </div></section>

    <section class="band"><div class="wrap stack-wrap">
      <div class="stack-intro"><span class="kicker" data-reveal><span>How it helps</span></span><h2 class="h2" data-split style="text-align:left">What you can <b>do</b></h2><p class="lead" data-reveal>From the first import to the last download, each step does the tedious part for you. Keep scrolling and watch them stack up.</p><span class="hand" data-reveal>keep scrolling, they stack ${ARROW}</span></div>
      <div class="stack">
        <div class="scard" data-observe><div class="vis vis-a"><span class="paper-mini old"><i class="h"></i><i></i><i></i><i style="width:70%"></i><i></i><i></i><i style="width:60%"></i></span><span class="paper-mini new"><i class="h"></i><i class="s"></i><i></i><i></i><i style="width:70%"></i><i class="s"></i><i></i><i></i></span><span class="chip-float" style="left:12%;top:16%">PDF, Word or photo</span></div><div class="txt"><h3><b>Import</b> your old résumé</h3><p>Two-column PDFs, Word files, LinkedIn exports and even photos become clean, editable sections.</p></div></div>
        <div class="scard" data-observe><div class="vis vis-b"><div class="ring-big"><svg viewBox="0 0 150 150"><circle cx="75" cy="75" r="64" fill="none" stroke="rgba(0,0,0,.08)" stroke-width="12"/><circle class="v" cx="75" cy="75" r="64" fill="none" stroke="#181818" stroke-width="12" stroke-linecap="round"/></svg><b>94</b></div><span class="chip-float" style="right:12%;top:20%">Quantified bullets ✓</span><span class="chip-float" style="left:10%;bottom:18%">Contact details ✓</span></div><div class="txt"><h3><b>Analyze</b> before you send</h3><p>Weak verbs, missing numbers, thin roles and layouts that parsers misread, each with a button that takes you to it.</p></div></div>
        <div class="scard" data-observe><div class="vis vis-c"><div class="kw-cloud"><span>React</span><span>TypeScript</span><span class="miss">+ Kubernetes</span><span>Design systems</span><span>Accessibility</span><span class="miss">+ CI/CD</span><span>Mentoring</span></div></div><div class="txt"><h3><b>Tailor</b> to every job</h3><p>Paste a job description, see which of its skills your résumé leaves out, and add the ones you really have.</p></div></div>
        <div class="scard" data-observe><div class="vis vis-d"><div class="files"><span>PDF</span><span>DOCX</span><span>MD</span><span>TXT</span></div></div><div class="txt"><h3><b>Export</b> in any format</h3><p>A PDF that matches the preview, with real text, plus Word, Markdown and plain text for online application forms.</p></div></div>
      </div>
    </div></section>

    <section class="band" id="templates"><div class="wrap">
      <div class="sec-head"><span class="kicker" data-reveal><span>Templates</span></span><h2 class="h2" data-split>Selected <b>templates</b></h2><p class="lead" data-reveal>A few favourites from the collection. Every one is fully editable — colours, fonts, layout and spacing.</p></div>
      <div class="tshow">${showcase.map((id, i) => `<div data-reveal style="--d:${(i % 3) * 80}ms">${tcardHtml(tplById(id))}</div>`).join('')}</div>
      <div style="text-align:center;margin-top:54px" data-reveal><a class="btn btn-lg btn-pill" href="#/templates">View all ${TEMPLATES.length} templates</a></div>
    </div></section>

    <section class="band"><div class="wrap">
      <div class="sec-head"><span class="kicker" data-reveal><span>Use cases</span></span><h2 class="h2" data-split>Built for <b>every stage</b> of a career</h2><p class="lead" data-reveal>Whether it is your first job or your fifteenth, the tools adapt to what you need to show.</p></div>
      <div class="cases" data-reveal>${cases.map(([t, d, tags], i) => `<div class="case ${i ? '' : 'on'}" data-case="${i}"><span class="no">${'ABC'[i]}</span><h3>${t}</h3><div class="more"><div><p>${d}</p><div class="tags">${tags.map((x) => `<span>${x}</span>`).join('')}</div></div></div></div>`).join('')}</div>
    </div></section>

    <section class="band steps-band" id="how"><div class="wrap">
      <div class="sec-head"><span class="kicker" data-reveal><span>How it works</span></span><h2 class="h2" data-split>From old file to <b>new offer</b></h2><p class="lead" data-reveal>Three steps. No sign-up in between.</p></div>
      <div class="steps2" data-reveal>
        <div class="stepcol">
          <button class="step2 on" data-step2="0"><span class="tag2">STEP 1</span><h3>Import or start fresh</h3><p>Drop in your current résumé or begin from a template with example content.</p></button>
          <button class="step2" data-step2="1"><span class="tag2">STEP 2</span><h3>Edit and design</h3><p>Fill guided sections and restyle with any template, colour or font.</p></button>
          <button class="step2" data-step2="2"><span class="tag2">STEP 3</span><h3>Check and download</h3><p>Fix what the analyzer flags, then download a polished PDF.</p></button>
        </div>
        <div class="stepview">
          <div class="cap">The simpler the start, the faster you finish</div>
          <div class="sv-pane on" data-pane="0"><div class="sv-box"><div class="sv-drop">Drop your résumé here<small>PDF · DOCX · TXT · LinkedIn PDF</small></div></div><div class="sv-box">${[['Name', 'Jordan Rivera'], ['Experience', '3 roles · 6 bullets'], ['Education', 'B.S. Computer Science'], ['Skills', '7 skills']].map(([k, v]) => `<div class="sv-line"><b>${k}</b>${v}<small>✓ found</small></div>`).join('')}</div></div>
          <div class="sv-pane" data-pane="1"><div class="sv-bubble">Switch to a classic serif and make it navy</div><div class="sv-thumbs">${['harvard', 'oxford', 'ivy'].map((id) => thumbHtml(GALLERY_DATA, Object.assign(heroSettings(id), id === 'oxford' ? {} : {}))).join('')}</div></div>
          <div class="sv-pane" data-pane="2"><div class="sv-box"><div class="sv-line"><b>Writing</b>14 checks<small>1 to fix</small></div><div class="sv-line"><b>Pages</b>1 page<small>✓ ideal</small></div><div class="sv-line"><b>Job match</b>12 of 14 skills<small>2 missing</small></div></div><div class="sv-box" style="display:flex;gap:8px;flex-wrap:wrap"><span class="btn btn-primary btn-sm">Download PDF</span><span class="btn btn-sm">Word</span><span class="btn btn-sm">Text</span></div></div>
        </div>
      </div>
    </div></section>

    <section class="band" id="faq"><div class="wrap">
      <div class="sec-head"><span class="kicker" data-reveal><span>FAQ</span></span><h2 class="h2" data-split>Questions, <b>answered</b></h2><p class="lead" data-reveal>Everything people usually ask before they start.</p></div>
      <div class="faq" data-reveal>${faqs.map(([q, a], i) => `<details ${i ? '' : 'open'}><summary>${q}<i>+</i></summary><p>${a}</p></details>`).join('')}</div>
    </div></section>

    ${finalHtml()}`);
    requestAnimationFrame(() => fitThumbs(app));
    RF.motion.init(app);
    homeEffects();
    const hash = location.hash.split('#')[2];
    if (hash) { const el = document.getElementById(hash); if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 60); } else window.scrollTo(0, 0);
  }

  function swapThumb(holder, data, settings) {
    const inner = holder.querySelector('.thumb-inner'); if (!inner) return;
    inner.classList.add('out');
    later(() => { inner.innerHTML = renderResume(data, settings, {}); fitThumbs(holder); requestAnimationFrame(() => inner.classList.remove('out')); }, 360);
  }
  function homeEffects() {
    const tog = $('#hero-tog'), blob = $('#hero-blob'), page = $('#hero-page');
    let on = false, hi = 0, cycle = null, touched = false;
    const font = $('#hero-font'), sws = $$('#hero-sw i');
    const show = (s) => {
      ensureFont(s.fontHead);
      swapThumb(page, GALLERY_DATA, s);
      later(() => { if (font) font.textContent = s.fontHead; }, 360);
      sws.forEach((x) => x.classList.remove('on'));
      const m = sws.find((x) => x.style.background && x.style.background.replace(/\s/g, '') === hexToRgb(s.accent)); if (m) m.classList.add('on');
    };
    const setOn = (v) => {
      on = v;
      tog.classList.toggle('on', on); tog.setAttribute('aria-pressed', on);
      blob.classList.toggle('off', !on);
      clearInterval(cycle);
      if (on) {
        show(heroSettings(HERO_CYCLE[hi]));
        cycle = every(() => { if (document.hidden) return; hi = (hi + 1) % HERO_CYCLE.length; show(heroSettings(HERO_CYCLE[hi])); }, 3200);
      } else show(PLAIN());
    };
    [tog, blob].forEach((el) => el && el.addEventListener('click', (e) => { e.preventDefault(); touched = true; setOn(!on); }));
    later(() => { if (!touched) setOn(true); }, 2200);
    // highlight sidebar rows in the mock editor
    let wr = 1;
    every(() => { const rows = $$('[data-wrow]'); if (!rows.length) return; wr = (wr + 1) % rows.length; rows.forEach((r, i) => r.classList.toggle('on', i === wr)); }, 1800);
    // use cases accordion
    app.querySelectorAll('[data-case]').forEach((c) => c.addEventListener('click', () => app.querySelectorAll('[data-case]').forEach((x) => x.classList.toggle('on', x === c))));
    // steps: click or auto-advance
    let si = 0, stepTouched = false;
    const setStep = (n) => { si = n; app.querySelectorAll('[data-step2]').forEach((b) => b.classList.toggle('on', +b.dataset.step2 === n)); app.querySelectorAll('[data-pane]').forEach((p) => p.classList.toggle('on', +p.dataset.pane === n)); requestAnimationFrame(() => fitThumbs($('#how'))); };
    app.querySelectorAll('[data-step2]').forEach((b) => b.addEventListener('click', () => { stepTouched = true; setStep(+b.dataset.step2); }));
    every(() => { if (!stepTouched && !document.hidden) setStep((si + 1) % 3); }, 4200);
    // dock follows the section in view
    const map = { top: 'top', templates: 'templates', features: 'features', faq: 'faq' };
    const io = new IntersectionObserver((ens) => ens.forEach((en) => {
      if (!en.isIntersecting) return;
      const k = map[en.target.id]; if (!k) return;
      $$('.dock a').forEach((a) => a.classList.toggle('on', a.dataset.dock === k));
    }), { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(map).forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
    pageTimers.push(() => io.disconnect());
  }
  function hexToRgb(h) { const n = parseInt(String(h).slice(1), 16); return `rgb(${n >> 16},${(n >> 8) & 255},${n & 255})`; }

  function timeAgo(t) {
    const s = (Date.now() - t) / 1000;
    if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + 'm ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    if (s < 604800) return Math.floor(s / 86400) + 'd ago';
    return new Date(t).toLocaleDateString();
  }

  /* ================= Gallery ================= */
  let gFilter = 'All', gQuery = '';
  function tcardHtml(t, current, mine, i) {
    const idx = TEMPLATES.indexOf(t) + 1;
    const label = current ? 'Current template' : mine ? 'Apply template' : 'Use this template';
    return `<div class="tcard ${current ? 'current' : ''}" data-tpl="${t.id}" style="--i:${i || 0}">
      <div class="tframe">${mine ? lazyThumb(t.id, null, true) : thumbHtml(GALLERY_DATA, settingsFromTemplate(t))}<button type="button" class="peek" data-peek="${t.id}" title="Preview ${esc(t.name)}" aria-label="Preview ${esc(t.name)}">${IC.eye}<span>Preview</span></button><button type="button" class="use" aria-label="${label}: ${esc(t.name)}" title="${label}">${IC.right}</button></div>
      <div class="tinfo"><div><b>${esc(t.name)}</b><small>${esc(t.cats.slice(0, 2).join(' · '))}</small></div>${isAts(t) ? `<span class="badge ats" title="Single-column layout that parses cleanly in applicant tracking systems">ATS-friendly</span>` : `<span class="tnum">${String(idx).padStart(2, '0')}</span>`}</div>
    </div>`;
  }
  function filtered() {
    const q = gQuery.trim().toLowerCase();
    return TEMPLATES.filter((t) => (gFilter === 'All' || t.cats.includes(gFilter)) && (!q || (t.name + ' ' + t.cats.join(' ') + ' ' + (t.desc || '')).toLowerCase().includes(q)));
  }
  function galleryControls() {
    return `<div class="g-tools"><div class="chips">${CATEGORIES.map((c) => `<button class="chip ${gFilter === c ? 'active' : ''}" data-cat="${c}">${c}<span class="count">${c === 'All' ? TEMPLATES.length : TEMPLATES.filter((t) => t.cats.includes(c)).length}</span></button>`).join('')}</div>
      <div class="search">${IC.search}<input class="input" id="g-search" placeholder="Search templates" value="${esc(gQuery)}" aria-label="Search templates"></div></div>`;
  }
  function renderGallery() {
    view = 'gallery'; document.title = 'Templates — CVilized';
    const atsN = TEMPLATES.filter(isAts).length;
    mount(`${navHtml('templates')}<section class="g-hero"><span class="asterisk a1">${STAR}</span><span class="asterisk a2">${STAR}</span><div class="wrap">
      <header class="g-head">
        <div class="tape" data-reveal><span>${TEMPLATES.length} TEMPLATES</span><i></i><span>${atsN} ATS-FRIENDLY</span><i></i><span>ALL FREE</span></div>
        <h1 class="display" data-split>Pick a design. Change it <b class="hl">any time.</b></h1>
        <p class="lead" data-reveal>Every template is fully editable — colours, fonts, layout and spacing — and your words carry over when you switch.</p>
        <div class="g-stats" data-reveal>${[[TEMPLATES.length, 'designs'], [atsN, 'ATS-friendly'], [Object.keys(FONTS).length, 'fonts'], [CATEGORIES.length - 1, 'styles']].map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('')}</div>
        <span class="hand g-hand" data-reveal>${ARROW} switch freely, nothing gets lost</span>
      </header></div></section>
      <div class="wrap g-body">${galleryControls()}
      <div class="tgrid" id="tgrid"></div></div>${finalHtml()}`);
    paintGrid();
    RF.motion.init(app);
    window.scrollTo(0, 0);
  }
  function paintGrid(container, mine, curId) {
    const grid = container || $('#tgrid');
    const list = filtered();
    grid.innerHTML = list.length ? list.map((t, i) => tcardHtml(t, t.id === curId, mine, Math.min(i, 12))).join('') : `<div class="empty-note" style="grid-column:1/-1;padding:60px">No templates match “${esc(gQuery)}”.</div>`;
    if (mine) observeLazy(grid, (t) => ({ data: E.doc.data, settings: settingsFromTemplate(t, E.doc.settings) }));
    else requestAnimationFrame(() => fitThumbs(grid));
  }
  function bindGalleryControls(root, repaint) {
    root.addEventListener('click', (e) => {
      const c = e.target.closest('[data-cat]'); if (!c) return;
      gFilter = c.dataset.cat; $$('[data-cat]', root).forEach((x) => x.classList.toggle('active', x === c)); repaint();
    });
    root.addEventListener('input', (e) => { if (e.target.id === 'g-search') { gQuery = e.target.value; repaint(); } });
  }
  app.addEventListener('click', (e) => {
    if (view !== 'gallery' && view !== 'home') return;
    if (e.target.closest('[data-act]')) return;
    const peek = e.target.closest('[data-peek]');
    if (peek) {
      const inGrid = !!peek.closest('#tgrid');
      return openTemplatePreview(peek.dataset.peek, { list: inGrid ? filtered() : TEMPLATES, onUse: (t, ov) => chooseStart(t.id, ov) });
    }
    const card = e.target.closest('.tcard');
    if (card) return chooseStart(card.dataset.tpl);
    const open = e.target.closest('[data-open]');
    if (open) location.hash = '#/edit/' + open.dataset.open;
  });
  app.addEventListener('input', (e) => { if (view === 'gallery' && e.target.id === 'g-search') { gQuery = e.target.value; paintGrid(); } });
  app.addEventListener('click', (e) => {
    if (view !== 'gallery') return;
    const c = e.target.closest('[data-cat]'); if (!c) return;
    gFilter = c.dataset.cat; $$('[data-cat]').forEach((x) => x.classList.toggle('active', x === c)); paintGrid();
  });


  /* ================= Template preview ================= */
  const PV_SWATCHES = ['#111827', '#1e3a8a', '#2563eb', '#0f766e', '#047857', '#7c2d12', '#b45309', '#be123c', '#6d28d9'];
  const PV_VIEWS = [['page', 'Fit page'], ['width', 'Fit width'], ['spread', 'Two pages']];
  const pvClone = (d) => JSON.parse(JSON.stringify(d));
  function pvContent(kind, mineData) {
    if (kind === 'mine' && mineData) return mineData;
    const d = pvClone(GALLERY_DATA);
    const sec = (type) => d.sections.find((s) => s.type === type);
    if (kind === 'short') {
      const sum = sec('summary'); if (sum) sum.content = sum.content.split(/(?<=\.)\s/)[0];
      const ex = sec('experience'); if (ex) { ex.items = ex.items.slice(0, 2); ex.items.forEach((it) => { it.description = (it.description || '').split('\n').slice(0, 2).join('\n'); }); }
      d.sections = d.sections.filter((s) => !['projects', 'languages', 'interests', 'awards', 'certifications', 'references'].includes(s.type));
    } else if (kind === 'long') {
      const ex = sec('experience');
      if (ex) ex.items.push(
        { id: uid(), title: 'Junior Web Developer', subtitle: 'Cobalt Commerce', location: 'Boulder, CO', start: '2015-01', end: '2016-06', current: false, url: '',
          description: '- Shipped 40+ storefront features across a React and Rails stack\n- Cut image payloads by 55% with responsive loading, lifting mobile conversion 6%\n- Wrote the team’s first end-to-end test suite, catching 120+ regressions before release\n- Mentored three interns through their first production releases' },
        { id: uid(), title: 'Web Development Intern', subtitle: 'Front Range Media', location: 'Denver, CO', start: '2014-05', end: '2014-12', current: false, url: '',
          description: '- Rebuilt the newsroom CMS templates, halving page weight\n- Built an analytics dashboard used daily by 25 editors\n- Automated the weekly newsletter build, saving 6 hours a week' });
      if (ex) ex.items.forEach((it) => { if ((it.description || '').split('\n').length < 3) it.description += '\n- Partnered with design and product on quarterly roadmap planning and discovery\n- Ran code reviews and wrote engineering guides adopted across the team'; });
      const pr = sec('projects');
      if (pr) pr.items.push({ id: uid(), title: 'a11y-lint', subtitle: 'Maintainer · TypeScript, ESLint', start: '2020-04', end: '', current: true, url: 'github.com/jrivera/a11y-lint', description: 'Accessibility lint rules downloaded **90k times a month**, used by 300+ companies.' });
    }
    return d;
  }
  function latestDocData() {
    if (!docs.length) return null;
    return docs.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0].data;
  }
  function pvPagesHtml(data, s) {
    const r = RF.renderPaged(data, s);
    const dims = paperDims(s.paper), W = dims.w * 96 / 25.4, H = r.pageHeight;
    const html = r.el.outerHTML;
    let out = '';
    for (let i = 0; i < r.pages; i++) out += `<div class="tpv-sheet" style="width:${W}px;height:${H}px"><div class="tpv-shift" style="transform:translateY(${-i * H}px)">${html}</div><span class="tpv-pno">${i + 1}</span></div>`;
    return { html: out, pages: r.pages, W, H };
  }

  /* opts: { list: [templates], mineData, startContent, currentId, onUse(t, overrides) } */
  function openTemplatePreview(tplId, opts) {
    opts = opts || {};
    const list = opts.list && opts.list.length ? opts.list : TEMPLATES;
    let idx = Math.max(0, list.findIndex((t) => t.id === tplId));
    const mine = opts.mineData || latestDocData();
    const st = { accent: null, paper: (opts.paper || 'a4'), content: opts.startContent || 'example', view: innerWidth < 760 ? 'width' : 'page', photo: null };
    let layout = null, bgEl = null;

    const body = `<div class="tpv">
      <div class="tpv-stage">
        <div class="tpv-bar">
          <button class="tpv-nav" data-pv="prev" title="Previous template (←)" aria-label="Previous template">${IC.left}</button>
          <div class="tpv-title"><b id="pv-name"></b><small id="pv-pos"></small></div>
          <button class="tpv-nav" data-pv="next" title="Next template (→)" aria-label="Next template">${IC.right}</button>
          <span class="tpv-sp"></span>
          <div class="seg tpv-views">${PV_VIEWS.map(([v, l]) => `<button data-view="${v}">${l}</button>`).join('')}</div>
          <button class="tpv-nav tpv-x" data-close title="Close (Esc)" aria-label="Close preview">${IC.x}</button>
        </div>
        <div class="tpv-canvas scroll" id="pv-canvas"><div class="tpv-pages" id="pv-pages"></div></div>
      </div>
      <aside class="tpv-side scroll">
        <div class="tpv-info" id="pv-info"></div>
        <div class="tpv-opt"><h5>Colour</h5><div class="tpv-sw" id="pv-sw"></div></div>
        <div class="tpv-opt"><h5>Sample content</h5><div class="seg seg-wrap" id="pv-content">
          <button data-content="short">One page</button><button data-content="example">Standard</button><button data-content="long">Two pages</button>${mine ? `<button data-content="mine">My résumé</button>` : ''}</div></div>
        <div class="tpv-opt"><h5>Paper</h5><div class="seg" id="pv-paper"><button data-paper="a4">A4</button><button data-paper="letter">US Letter</button></div></div>
        <div class="tpv-opt" id="pv-photo-opt"><h5>Photo</h5><div class="seg" id="pv-photo"><button data-photo="1">Show</button><button data-photo="0">Hide</button></div></div>
        <div class="tpv-cta"><button class="btn btn-primary btn-block" data-pv="use" id="pv-use"></button><small>Colour and paper choices carry over. Everything stays editable.</small></div>
      </aside></div>`;

    const settingsNow = () => {
      const t = list[idx];
      const s = settingsFromTemplate(t, opts.baseSettings || null);
      if (st.accent) s.accent = st.accent;
      s.paper = st.paper;
      if (st.photo != null && !t.ats) s.showPhoto = st.photo;
      return s;
    };
    const dataNow = () => pvContent(st.content, mine);
    const setOn = (root, attr, val) => $$(`[${attr}]`, root).forEach((b) => b.classList.toggle('on', b.getAttribute(attr) === String(val)));

    function fit() {
      if (!layout || !bgEl) return;
      const cv = bgEl.querySelector('#pv-canvas'), pg = bgEl.querySelector('#pv-pages');
      const pad = 2 * parseFloat(getComputedStyle(cv).paddingLeft), aw = cv.clientWidth - pad, ah = cv.clientHeight - pad;
      let z;
      if (st.view === 'width') z = aw / layout.W;
      else if (st.view === 'spread') z = Math.min(aw / (2 * layout.W + 28), ah / layout.H);
      else z = Math.min(aw / layout.W, ah / layout.H);
      z = Math.max(0.2, Math.min(z, 1.6));
      pg.style.zoom = z;
      pg.classList.toggle('spread', st.view === 'spread');
    }
    function paint(keepScroll) {
      const t = list[idx];
      const s = settingsNow();
      const cv = bgEl.querySelector('#pv-canvas'), pg = bgEl.querySelector('#pv-pages');
      const top = keepScroll ? cv.scrollTop : 0;
      layout = pvPagesHtml(dataNow(), s);
      pg.innerHTML = layout.html;
      fit();
      cv.scrollTop = top;
      bgEl.querySelector('#pv-name').textContent = t.name;
      bgEl.querySelector('#pv-pos').textContent = `${String(idx + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}`;
      const two = t.layout !== 'single';
      const fonts = [...new Set([s.fontHead, s.fontBody])].join(' + ');
      bgEl.querySelector('#pv-info').innerHTML = `
        <div class="tpv-tags">${isAts(t) ? `<span class="badge ats">ATS-friendly</span>` : ''}${t.cats.filter((c) => c !== 'ATS-Friendly').map((c) => `<span>${esc(c)}</span>`).join('')}</div>
        <h4>${esc(t.name)}</h4>${t.desc ? `<p>${esc(t.desc)}</p>` : ''}
        <dl><div><dt>Layout</dt><dd>${two ? 'Two columns' : 'One column'}</dd></div><div><dt>Fonts</dt><dd>${esc(fonts)}</dd></div>
        <div><dt>Pages</dt><dd>${layout.pages} ${layout.pages === 1 ? 'page' : 'pages'}</dd></div><div><dt>Photo</dt><dd>${t.ats ? 'Not used (ATS)' : s.showPhoto ? 'Yes' : 'Optional'}</dd></div></dl>`;
      const sw = [...new Set([t.accent, ...PV_SWATCHES])].slice(0, 9);
      const cur = st.accent || t.accent;
      bgEl.querySelector('#pv-sw').innerHTML = sw.map((c, i) => `<button data-accent="${c}" class="${c === cur ? 'on' : ''}" style="--c:${c}" title="${i === 0 ? 'Template colour' : c}" aria-label="${i === 0 ? 'Template colour' : 'Colour ' + c}">${i === 0 ? '<i></i>' : ''}</button>`).join('') +
        `<label class="tpv-pick" title="Custom colour"><input type="color" value="${/^#[0-9a-f]{6}$/i.test(cur) ? cur : '#000000'}" data-accent-pick aria-label="Custom colour"></label>`;
      bgEl.querySelector('#pv-photo-opt').style.display = t.ats ? 'none' : '';
      setOn(bgEl, 'data-photo', s.showPhoto ? 1 : 0);
      setOn(bgEl, 'data-content', st.content);
      setOn(bgEl, 'data-paper', st.paper);
      setOn(bgEl, 'data-view', st.view);
      const isCur = opts.currentId === t.id && !st.accent;
      bgEl.querySelector('#pv-use').innerHTML = `${IC.check} ${opts.useLabel ? opts.useLabel(t, isCur) : 'Use this template'}`;
    }
    const go = (d) => { idx = (idx + d + list.length) % list.length; st.accent = null; paint(); };
    const onKey = (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    };
    const onResize = () => fit();

    openModal({
      title: 'Template preview', cls: 'tpv-modal', wide: true, body,
      onClose: () => { document.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize); },
      onMount: (bg, close) => {
        bgEl = bg;
        document.addEventListener('keydown', onKey);
        window.addEventListener('resize', onResize);
        bg.addEventListener('click', (e) => {
          const b = e.target.closest('[data-pv],[data-view],[data-content],[data-paper],[data-photo],[data-accent]'); if (!b) return;
          const d = b.dataset;
          if (d.pv === 'prev') go(-1);
          else if (d.pv === 'next') go(1);
          else if (d.pv === 'use') {
            const t = list[idx], ov = { paper: st.paper };
            if (st.accent) ov.accent = st.accent;
            if (st.photo != null && !t.ats) ov.showPhoto = st.photo;
            close(); if (opts.onUse) opts.onUse(t, ov);
          } else if (d.view) { st.view = d.view; setOn(bg, 'data-view', st.view); fit(); }
          else if (d.content) { st.content = d.content; paint(); }
          else if (d.paper) { st.paper = d.paper; paint(true); }
          else if (d.photo) { st.photo = d.photo === '1'; paint(true); }
          else if (d.accent) { st.accent = d.accent === list[idx].accent ? null : d.accent; paint(true); }
        });
        bg.addEventListener('input', (e) => { if (e.target.matches('[data-accent-pick]')) { st.accent = e.target.value; paint(true); } });
        paint();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (bgEl.isConnected) paint(true); });
      },
    });
  }

  function chooseStart(tplId, ov) {
    const t = tplById(tplId);
    openModal({
      title: `Start with ${esc(t.name)}`, cls: 'choices',
      body: `<p>How would you like to begin? Everything can be changed later.</p><div class="choice-grid">
        <button class="choice" data-c="import"><div class="fi">${IC.upload}</div><b>Import my résumé</b><small>Upload a PDF, Word or text file and we'll fill everything in.</small></button>
        <button class="choice" data-c="sample"><div class="fi">${IC.sparkles}</div><b>Example content</b><small>A complete sample résumé to replace with your own details.</small></button>
        <button class="choice" data-c="blank"><div class="fi">${IC.file}</div><b>Blank page</b><small>The essential sections, empty and ready to fill.</small></button></div>`,
      onMount: (bg, close) => bg.addEventListener('click', (e) => {
        const c = e.target.closest('[data-c]'); if (!c) return;
        close();
        if (c.dataset.c === 'import') return openImporter({ templateId: tplId, overrides: ov });
        const d = createDoc(tplId, c.dataset.c === 'sample');
        if (ov) { Object.assign(d.settings, ov); persist(); }
        location.hash = '#/edit/' + d.id;
      }),
    });
  }

  /* ================= Import ================= */
  function openImporter(opts) {
    opts = opts || {};
    RF.importer.open({
      current: opts.current || null,
      file: opts.file || null,
      onApply: (data, dest) => {
        data.basics.photo = dest === 'replace' && opts.current ? opts.current.data.basics.photo : '';
        if (dest === 'replace' && opts.current && E.doc === opts.current) {
          E.doc.data = data; E.open = new Set(['basics']); changed({ now: true }); renderPanel(); toast('Résumé imported — review each section');
          return;
        }
        const tid = opts.templateId || (opts.current ? opts.current.settings.templateId : 'aurora');
        const d = createDoc(tid, false);
        if (opts.overrides) Object.assign(d.settings, opts.overrides);
        d.data = data; d.name = (data.basics.name ? data.basics.name.split(' ')[0] + '’s résumé' : 'Imported résumé');
        persist();
        location.hash = '#/edit/' + d.id;
        setTimeout(() => toast('Résumé imported — check each section, then pick a design'), 600);
      },
    });
  }
  /* test a finished PDF: this résumé's, or any file */
  function openReadback(d) {
    RF.readback.open({
      doc: d || null,
      design: () => {
        const st = d.settings;
        return [st.layout !== 'single' && 'two columns', st.header === 'split' && 'contact details beside your name', ['left', 'timeline'].includes(st.dateStyle) && 'dates in their own column', st.titleStyle === 'side' && 'headings in the margin', st.skillStyle === 'grid' && 'skills in columns', ['bars', 'dots'].includes(st.skillStyle) && 'skill bars or dots'].filter(Boolean);
      },
      simplify: () => { if (d.settings.skillStyle === 'grid') d.settings.skillStyle = 'text'; makeAtsSafe(); },
      rename: (sec, title) => { sec.title = title; changed({ now: true }); renderPanel(); toast(`Heading changed to “${title}”`); },
      importFile: (file) => openImporter({ file }),
    });
  }
  RF.ui = { openModal: (o) => openModal(o), toast: (m, i) => toast(m, i), importJsonText: (txt, opts) => importJsonText(txt, !!(opts && opts.current)) };

  /* ================= Editor ================= */
  const E = { doc: null, tab: 'content', open: new Set(['basics']), openItems: new Set(), zoom: null, history: [], future: [], pages: 1, mview: 'edit', histTimer: null };

  function snap() { return JSON.stringify({ data: E.doc.data, settings: E.doc.settings, name: E.doc.name }); }
  function commitNow() {
    clearTimeout(E.histTimer); E.histTimer = null;
    if (!E.doc) return;
    const s = snap();
    if (E.history[E.history.length - 1] === s) return;
    E.history.push(s); if (E.history.length > 150) E.history.shift();
    E.future = []; updateHistBtns();
  }
  function commitSoon() { clearTimeout(E.histTimer); E.histTimer = setTimeout(commitNow, 550); }
  function restore(s) {
    const o = JSON.parse(s);
    E.doc.data = o.data; E.doc.settings = o.settings; E.doc.name = o.name;
    E.doc.updatedAt = Date.now(); scheduleSave();
    const focusPath = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.path : null;
    renderPanel(); renderPreview(); updateHistBtns();
    const dn = $('#docname'); if (dn) dn.value = E.doc.name;
    if (focusPath) { const el = $(`[data-path="${CSS.escape(focusPath)}"]`); if (el) el.focus(); }
  }
  function undo() { if (E.histTimer) commitNow(); if (E.history.length < 2) return; E.future.push(E.history.pop()); restore(E.history[E.history.length - 1]); }
  function redo() { if (!E.future.length) return; const s = E.future.pop(); E.history.push(s); restore(s); }
  function updateHistBtns() { const u = $('#btn-undo'), r = $('#btn-redo'); if (u) u.disabled = E.history.length < 2 && !E.histTimer; if (r) r.disabled = !E.future.length; }

  function changed(opts) {
    E.doc.updatedAt = Date.now(); scheduleSave();
    schedulePreview();
    if (opts && opts.now) commitNow(); else commitSoon();
    if (E.tab === 'analyze' && !(opts && opts.noAnalyze)) { clearTimeout(E.anTimer); E.anTimer = setTimeout(() => { if (E.tab === 'analyze') renderPanel(); }, 900); }
    updateHistBtns();
  }
  let pvRaf = 0;
  function schedulePreview() { cancelAnimationFrame(pvRaf); pvRaf = requestAnimationFrame(renderPreview); }

  const findSec = (id) => E.doc.data.sections.find((s) => s.id === id);
  const findItem = (sid, iid) => { const s = findSec(sid); return s && (s.items || []).find((i) => i.id === iid); };

  function openEditor(d) {
    view = 'editor';
    if (!E.doc || E.doc.id !== d.id) {
      E.doc = d; E.history = []; E.future = []; E.open = new Set(['basics']); E.openItems = new Set(); E.zoom = null;
      E.history.push(snap());
    }
    document.title = `${d.name} — CVilized`;
    app.innerHTML = `<div class="editor" data-mview="${E.mview}">
      <header class="ebar">
        ${logoMark(`data-act="home" title="All résumés"`)}
        <input class="docname" id="docname" data-path="doc.name" value="${esc(d.name)}" aria-label="Résumé name" spellcheck="false">
        <span class="save-state hide-sm" id="save-state">${IC.check} Saved</span>
        <span class="spacer"></span>
        <button class="icon-btn" id="btn-undo" data-act="undo" title="Undo (Ctrl+Z)">${IC.undo}</button>
        <button class="icon-btn" id="btn-redo" data-act="redo" title="Redo (Ctrl+Y)">${IC.redo}</button>
        <span class="sep hide-sm"></span>
        <button class="btn btn-sm hide-sm" data-act="templates">${IC.grid} Templates</button>
        <div class="zoom hide-md"><button class="icon-btn sm" data-act="zoom-out" title="Zoom out">${IC.zoomout}</button><span data-act="zoom-fit" id="zoom-val" title="Fit to screen">100%</span><button class="icon-btn sm" data-act="zoom-in" title="Zoom in">${IC.zoomin}</button></div>
        ${themeBtn()}
        <button class="icon-btn" data-act="more" title="More">${IC.more}</button>
        <button class="btn btn-primary btn-sm" data-act="export">${IC.download}<span class="hide-sm">Download</span></button>
      </header>
      <div class="ebody">
        <section class="panel">
          <nav class="tabs">
            <button class="tab" data-tab="content">${IC.edit} Content</button>
            <button class="tab" data-tab="design">${IC.palette} Design</button>
            <button class="tab" data-tab="analyze">${IC.chart} Analyze <span class="badge" id="score-badge"></span></button>
          </nav>
          <div class="panel-body" id="pbody"></div>
        </section>
        <section class="canvas" id="canvas">
          <div class="canvas-inner"><div class="paper-wrap" id="pwrap"><div class="paper" id="paper"></div></div></div>
          <div class="canvas-hud"><div><span id="hud-info"></span><span class="pnav" id="pnav"></span><button class="btn btn-sm" data-act="templates">${IC.grid} Change template</button></div></div>
          <div class="page-hint" id="page-hint" hidden></div>
        </section>
      </div>
      <div class="mobile-switch"><button data-act="mview" data-v="edit" class="${E.mview === 'edit' ? 'on' : ''}">${IC.edit} Edit</button><button data-act="mview" data-v="preview" class="${E.mview === 'preview' ? 'on' : ''}">${IC.eye} Preview</button></div>
    </div>`;
    renderPanel(); renderPreview(); updateHistBtns();
    const pp = $('#paper'); if (pp) pp.classList.add('enter');
    const onPhone = $('.mobile-switch').offsetParent !== null;
    try { if (!onPhone && !localStorage.getItem('rf.tip1')) { setTimeout(() => toast('Click any part of the page to edit it', 'sparkles'), 900); localStorage.setItem('rf.tip1', '1'); } } catch (e) { /* storage blocked */ }
  }

  /* ---------- Preview ---------- */
  function renderPreview() {
    const paper = $('#paper'); if (!paper || !E.doc) return;
    const s = E.doc.settings;
    paper.innerHTML = renderResume(E.doc.data, s, { pages: 1 });
    const el = paper.firstElementChild;
    const w = el.offsetWidth;
    const ph = (w / paperDims(s.paper).w) * paperDims(s.paper).h;
    const pg = RF.paginate(el, s, { data: E.doc.data });
    const pages = pg.pages;
    E.pages = pages; E.fill = pg.fill;
    const canvas = $('#canvas');
    let z = E.zoom;
    if (z == null) z = Math.max(0.25, Math.min(1, (canvas.clientWidth - (canvas.clientWidth < 600 ? 24 : 64)) / w));
    paper.style.transform = `scale(${z})`;
    const wrap = $('#pwrap');
    wrap.style.width = w * z + 'px'; wrap.style.height = ph * pages * z + 'px';
    $$('.page-break, .page-tag', wrap).forEach((x) => x.remove());
    for (let i = 0; i < pages; i++) {
      if (i) { const pb = document.createElement('div'); pb.className = 'page-break'; pb.style.top = i * ph * z + 'px'; wrap.appendChild(pb); }
      const tg = document.createElement('div'); tg.className = 'page-tag'; tg.style.top = i * ph * z + 'px';
      tg.innerHTML = `<b>${i + 1}</b><span>of ${pages}</span>`; wrap.appendChild(tg);
    }
    renderPageNav();
    const pm = $('.page-meter'); if (pm) pm.outerHTML = pageMeterHtml();
    canvas.onscroll = () => { const tags = $$('.page-tag', wrap); let c = 1; const ct = canvas.getBoundingClientRect().top + canvas.clientHeight * 0.45; tags.forEach((t, i) => { if (t.getBoundingClientRect().top < ct) c = i + 1; }); if (c !== E.curPage) { E.curPage = c; renderPageNav(); } };
    const zv = $('#zoom-val'); if (zv) zv.textContent = Math.round(z * 100) + '%';
    const hud = $('#hud-info'); if (hud) hud.textContent = `${tplById(s.templateId).name} · ${s.paper === 'letter' ? 'US Letter' : 'A4'}`;
    const sb = $('#score-badge'); if (sb) { const sc = RF.analyze(E.doc.data, pages).score; sb.textContent = sc; sb.style.background = scoreColor(sc, .16); sb.style.color = scoreColor(sc); }
  }
  /* page navigator + "nearly empty last page" hint */
  function renderPageNav() {
    const nav = $('#pnav'); if (!nav) return;
    const n = E.pages, cur = Math.min(E.curPage || 1, n);
    nav.innerHTML = n > 1 ? `<button data-act="page-go" data-d="-1" aria-label="Previous page" ${cur <= 1 ? 'disabled' : ''}>${IC.left}</button><span>Page ${cur} / ${n}</span><button data-act="page-go" data-d="1" aria-label="Next page" ${cur >= n ? 'disabled' : ''}>${IC.right}</button>` : '<span>1 page</span>';
    const hint = $('#page-hint'); if (!hint) return;
    const lowFill = n > 1 && E.fill < 0.22;
    hint.hidden = !lowFill;
    if (lowFill) hint.innerHTML = `${IC.alert}<span>Page ${n} is only ${Math.max(1, Math.round(E.fill * 100))}% full</span><button class="btn btn-sm" data-act="fit-pages" data-n="${n - 1}">${IC.sparkles} Fit to ${n - 1} page${n - 1 > 1 ? 's' : ''}</button>`;
  }
  function pageMeterHtml() {
    return `<div class="page-meter"><div><b>${E.pages}</b> page${E.pages > 1 ? 's' : ''}<small>${E.pages > 1 ? `last page ${Math.round((E.fill || 0) * 100)}% full` : `${Math.round((E.fill || 0) * 100)}% of the page used`}</small></div><span class="pm-bars">${Array.from({ length: E.pages }, (_, i) => `<i style="--f:${i < E.pages - 1 ? 100 : Math.round((E.fill || 0) * 100)}%"></i>`).join('')}</span></div>`;
  }
  function goPage(p) {
    const canvas = $('#canvas'), wrap = $('#pwrap'); if (!canvas || !wrap) return;
    E.curPage = Math.max(1, Math.min(E.pages, p));
    const tag = $$('.page-tag', wrap)[E.curPage - 1];
    if (tag) canvas.scrollTo({ top: tag.offsetTop + wrap.offsetTop - 24, behavior: 'smooth' });
    renderPageNav();
  }
  const scoreColor = (sc, a) => { const c = sc >= 80 ? '22,163,74' : sc >= 60 ? '217,119,6' : '220,38,38'; return a ? `rgba(${c},${a})` : `rgb(${c})`; };
  window.addEventListener('resize', () => { if (view === 'editor') schedulePreview(); });

  /* ---------- Panel ---------- */
  function renderPanel() {
    const body = $('#pbody'); if (!body) return;
    const st = body.scrollTop;
    $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === E.tab));
    body.innerHTML = E.tab === 'content' ? contentTab() : E.tab === 'design' ? designTab() : analyzeTab();
    body.classList.toggle('anim', E.lastTab !== E.tab); E.lastTab = E.tab;
    body.scrollTop = st;
    if (E.tab === 'design') requestAnimationFrame(() => fitThumbs(body));
  }

  /* --- dates ---
     A plain text box instead of <input type="month">: Firefox and Safari have no month picker, and
     the picker cannot hold "2019" or "Expected 2027", which imported résumés are full of. */
  function parseDate(text) {
    const t = String(text || '').trim();
    const short = t.match(/^(\d{1,2})\s*[/.-]\s*(\d{2})$/);
    const r = window.RFParser.toDate(short ? short[1] + '/20' + short[2] : t);
    return r.current ? { current: true, v: '' } : { v: r.v || '' };
  }
  const showDate = (v) => RF.fmtDate(v, 'MMM YYYY');

  /* --- content tab --- */
  function inputField(path, label, value, ph, attrs) {
    return `<div class="field ${attrs && attrs.span ? 'span2' : ''}"><label>${label}</label><input class="input" aria-label="${esc(label)}" data-path="${path}" value="${esc(value || '')}" placeholder="${esc(ph || '')}" ${attrs && attrs.type ? `type="${attrs.type}"` : ''} ${attrs && attrs.disabled ? 'disabled' : ''}></div>`;
  }
  function richEditor(path, value, ph, rows) {
    const wc = (String(value || '').match(/\S+/g) || []).length;
    return `<div class="field span2"><div class="rich">
      <div class="rich-tb">
        <button class="icon-btn" data-act="rt" data-op="bold" title="Bold (Ctrl+B)">${IC.bold}</button>
        <button class="icon-btn" data-act="rt" data-op="italic" title="Italic (Ctrl+I)">${IC.italic}</button>
        <button class="icon-btn" data-act="rt" data-op="link" title="Insert link">${IC.link}</button>
        <button class="icon-btn" data-act="rt" data-op="bullet" title="Toggle bullet points">${IC.list}</button>
        <span class="tb-sep"></span>
        <button class="tb-txt" data-act="verbs">${IC.zap} Action verbs ${IC.down}</button>
        <button class="tb-txt" data-act="rt" data-op="clean" title="Normalize bullets and spacing">${IC.sparkles} Tidy</button>
      </div>
      <textarea class="textarea" data-path="${path}" rows="${rows || 5}" placeholder="${esc(ph || '')}" spellcheck="true">${esc(value || '')}</textarea>
      <div class="rich-foot"><span>Start lines with “- ” for bullets · **bold** · *italic*</span><span data-wc>${wc} words</span></div>
    </div></div>`;
  }
  function photoUploader(b) {
    return `<div class="photo-row"><div class="photo-box" data-act="photo-pick" title="Upload photo">${b.photo ? `<img src="${b.photo}" alt="">` : IC.image}</div>
      <div class="btns"><div style="display:flex;gap:6px"><button class="btn btn-sm" data-act="photo-pick">${IC.upload} ${b.photo ? 'Replace' : 'Upload'} photo</button>${b.photo ? `<button class="btn btn-sm btn-ghost btn-danger" data-act="photo-remove">${IC.trash}</button>` : ''}</div>
      <label class="check"><input type="checkbox" data-path="set.showPhoto" ${E.doc.settings.showPhoto ? 'checked' : ''}> Show photo on résumé</label>
      <small>JPG or PNG. Cropped to a square automatically.</small></div></div>`;
  }
  function contentTab() {
    const b = E.doc.data.basics, open = E.open.has('basics');
    const basics = `<div class="card ${E.open.has('basics') ? 'open' : ''}" data-card="basics">
      <div class="card-head" data-act="toggle-card" data-id="basics"><span class="card-icon">${IC.user}</span><div class="card-title"><b>Personal details</b><small>${esc([b.name, b.title].filter(Boolean).join(' · ') || 'Name, title, contact info')}</small></div><button type="button" class="chev" aria-expanded="${!!open}" aria-label="Open or close">${IC.down}</button></div>
      <div class="card-body">${photoUploader(b)}<div class="grid2">
        ${inputField('basics.name', 'Full name', b.name, 'Jane Doe')}${inputField('basics.title', 'Job title / headline', b.title, 'Product Designer')}
        ${inputField('basics.email', 'Email', b.email, 'jane@email.com', { type: 'email' })}${inputField('basics.phone', 'Phone', b.phone, '+1 555 123 4567', { type: 'tel' })}
        ${inputField('basics.location', 'Location', b.location, 'City, Country')}${inputField('basics.website', 'Website / Portfolio', b.website, 'janedoe.com')}
        ${inputField('basics.linkedin', 'LinkedIn', b.linkedin, 'linkedin.com/in/janedoe')}${inputField('basics.github', 'GitHub / Other', b.github, 'github.com/janedoe')}
      </div></div></div>`;
    const secs = E.doc.data.sections.map(sectionCard).join('');
    const imp = `<button class="import-cta" data-act="open-import-current"><span class="ic">${IC.upload}</span><span><b>Import from your old résumé</b><small>PDF, Word, text or LinkedIn export — fills these sections for you</small></span></button>`;
    return `${J.strip(E.doc)}${imp}${basics}<div id="sec-list" data-dnd="sections">${secs}</div>
      <button class="btn btn-block add-item" data-act="add-section" style="height:46px">${IC.plus} Add section</button>
      <p class="empty-note" style="margin-top:14px">Drag ${IC.grip.replace('<svg', '<svg style="width:12px;height:12px;vertical-align:-2px"')} to reorder · Changes save automatically</p>`;
  }
  function itemSummary(sec, it) {
    const def = SECTION_TYPES[sec.type];
    const title = it.title || it.subtitle || `New ${def.itemLabel}`;
    let sub = def.kind === 'entries' ? [it.title ? it.subtitle : '', dateRange(it, E.doc.settings)].filter(Boolean).join(' · ') : (it.keywords || (it.level ? (def.levelLabels ? def.levelLabels[it.level] : `Level ${it.level}/5`) : ''));
    return { title, sub };
  }
  function sectionCard(sec) {
    const def = SECTION_TYPES[sec.type];
    const open = E.open.has(sec.id);
    const count = def.kind === 'text' ? ((sec.content || '').match(/\S+/g) || []).length + ' words' : `${(sec.items || []).length} ${def.itemLabel}${(sec.items || []).length === 1 ? '' : 's'}`;
    const hasSide = E.doc.settings.layout !== 'single';
    const col = sec.column || (SIDE_TYPES.includes(sec.type) ? 'side' : 'main');
    let inner = `<div class="sec-tools">${inputField(`s.${sec.id}.title`, 'Section title', sec.title, def.label)}
      ${hasSide ? `<div class="field" style="flex:0 0 130px"><label>Column</label><select class="select" data-path="s.${sec.id}.column"><option value="main" ${col === 'main' ? 'selected' : ''}>Main</option><option value="side" ${col === 'side' ? 'selected' : ''}>Sidebar</option></select></div>` : ''}</div>`;
    if (def.kind === 'text') inner += `<div class="grid2">${richEditor(`s.${sec.id}.content`, sec.content, def.placeholder, 5)}</div>`;
    else {
      inner += `<div data-dnd="items" data-sid="${sec.id}">${(sec.items || []).map((it) => itemCard(sec, it)).join('')}</div>`;
      if (!(sec.items || []).length) inner += `<div class="empty-note">No ${def.itemLabel}s yet.</div>`;
      inner += `<button class="btn btn-block add-item" data-act="add-item" data-sid="${sec.id}">${IC.plus} Add ${def.itemLabel}</button>`;
      if (sec.type === 'skills') inner += `<div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap"><button class="btn btn-sm btn-ghost" data-act="bulk-skills" data-sid="${sec.id}">${IC.list} Add many at once</button></div>`;
    }
    return `<div class="card ${open ? 'open' : ''} ${sec.visible === false ? 'hidden-sec' : ''}" data-card="${sec.id}" data-dnd-item="${sec.id}">
      <div class="card-head" data-act="toggle-card" data-id="${sec.id}">
        <span class="grip" data-grip title="Drag to reorder">${IC.grip}</span>
        <span class="card-icon">${IC[def.icon]}</span>
        <div class="card-title"><b>${esc(sec.title || def.label)}</b><small>${def.label !== sec.title ? esc(def.label) + ' · ' : ''}${count}</small></div>
        <div class="actions">
          <button class="icon-btn sm" data-act="toggle-vis" data-sid="${sec.id}" title="${sec.visible === false ? 'Show section' : 'Hide section'}">${sec.visible === false ? IC.eyeoff : IC.eye}</button>
          <button class="icon-btn sm" data-act="sec-menu" data-sid="${sec.id}" title="Section options">${IC.more}</button>
        </div>
        <button type="button" class="chev" aria-expanded="${!!open}" aria-label="Open or close">${IC.down}</button>
      </div>
      <div class="card-body">${open ? inner : ''}</div>
    </div>`;
  }
  function itemCard(sec, it) {
    const def = SECTION_TYPES[sec.type];
    const open = E.openItems.has(it.id);
    const { title, sub } = itemSummary(sec, it);
    let fields = '';
    if (open) {
      for (const [k, label, kind, oo] of def.fields) {
        const o = oo || {};
        const path = `i.${sec.id}.${it.id}.${k}`;

        if (kind === 'text') fields += inputField(path, label, it[k], o.ph, { span: k === 'url' && !def.fields.some((f) => f[0] === 'location') });
        else if (kind === 'month') {
          fields += `<div class="field"><label>${label}${o.current ? `<span class="check" style="font-weight:500"><input type="checkbox" data-path="i.${sec.id}.${it.id}.current" ${it.current ? 'checked' : ''}> Present</span>` : ''}</label>
            <input class="input" data-date data-path="${path}" aria-label="${esc(label)}" placeholder="Mar 2021 or 2021" autocomplete="off" value="${esc(showDate(it[k]))}" ${o.current && it.current ? 'disabled' : ''}></div>`;
        } else if (kind === 'rich') fields += richEditor(path, it[k], o.ph, 4);
        else if (kind === 'tags') fields += inputField(path, label, it[k], o.ph, { span: true });
        else if (kind === 'level') {
          const lv = +it[k] || 0;
          const lbl = def.levelLabels ? def.levelLabels[lv] : ['Not shown', 'Beginner', 'Basic', 'Intermediate', 'Advanced', 'Expert'][lv];
          fields += `<div class="field"><label>${label}</label><div class="level">${[1, 2, 3, 4, 5].map((n) => `<button data-act="level" data-path="${path}" data-val="${n}" class="${n <= lv ? 'on' : ''}" title="${n}/5"></button>`).join('')}<small>${lbl}</small></div></div>`;
        }
      }
    }
    return `<div class="item ${open ? 'open' : ''}" data-dnd-item="${it.id}" data-iid="${it.id}">
      <div class="item-head" data-act="toggle-item" data-sid="${sec.id}" data-iid="${it.id}">
        <span class="grip" data-grip title="Drag to reorder">${IC.grip}</span>
        <div class="it"><b data-ititle>${esc(RF.plain(title))}</b>${sub ? `<small data-isub>${esc(sub)}</small>` : '<small data-isub></small>'}</div>
        <button class="icon-btn sm" data-act="dup-item" data-sid="${sec.id}" data-iid="${it.id}" title="Duplicate">${IC.copy}</button>
        <button class="icon-btn sm" data-act="del-item" data-sid="${sec.id}" data-iid="${it.id}" title="Delete">${IC.trash}</button>
        <button type="button" class="chev" aria-expanded="${!!open}" aria-label="Open or close">${IC.down}</button>
      </div>
      <div class="item-body"><div class="grid2">${fields}</div>${open && sec.items.length > 1 ? `<div class="item-move"><button class="btn btn-sm btn-ghost" data-act="move-item" data-d="-1" data-sid="${sec.id}" data-iid="${it.id}" ${sec.items[0] === it ? 'disabled' : ''}>${IC.up} Move up</button><button class="btn btn-sm btn-ghost" data-act="move-item" data-d="1" data-sid="${sec.id}" data-iid="${it.id}" ${sec.items[sec.items.length - 1] === it ? 'disabled' : ''}>${IC.down} Move down</button></div>` : ''}</div>
    </div>`;
  }

  /* --- design tab --- */
  function optBtn(key, val, label, cur, inner) {
    return `<button class="opt ${String(cur) === String(val) ? 'on' : ''}" data-act="set" data-key="${key}" data-val="${val}">${inner || ''}<span>${label}</span></button>`;
  }
  const mini = (bars) => `<span class="mini">${bars.map(([x, y, w, h, a]) => `<i class="${a ? 'a' : ''}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"></i>`).join('')}</span>`;
  function microResume(s, inner, attrs) {
    return `<div class="resume" ${attrs} style="--accent:${s.accent};--fb:${fontStack(s.fontBody)};--fh:${fontStack(s.fontHead)};--fs:6.4pt;--lh:1.3;--page-w:100%;min-height:0;background:transparent;width:100%;pointer-events:none">${inner}</div>`;
  }
  const MARGIN_PRESETS = [
    ['compact', 'Compact', 10, 8, '10 × 8 mm'], ['narrow', 'Narrow', 12.7, 12.7, '½ inch'], ['balanced', 'Balanced', 14, 14, '14 mm'],
    ['standard', 'Standard', 19.1, 19.1, '¾ inch'], ['wide', 'Wide', 22, 20, '22 × 20 mm'], ['classic', 'Classic', 25.4, 25.4, '1 inch'],
  ];
  function designTab() {
    const s = E.doc.settings, t = tplById(s.templateId);
    const hasSide = s.layout !== 'single';
    const fontOpts = (cur) => ['sans', 'serif', 'mono'].map((c) => `<optgroup label="${c === 'sans' ? 'Sans-serif' : c === 'serif' ? 'Serif' : 'Monospace'}">${Object.keys(FONTS).filter((f) => FONTS[f].cat === c).map((f) => `<option ${f === cur ? 'selected' : ''}>${f}</option>`).join('')}</optgroup>`).join('');
    const range = (key, label, min, max, step, unit) => `<div class="field"><label>${label}</label><div class="range-row"><input type="range" data-path="set.${key}" data-num min="${min}" max="${max}" step="${step}" value="${s[key]}"><output>${s[key]}${unit}</output></div></div>`;
    const my = s.marginY == null || s.marginY === '' ? s.margin : s.marginY;
    if (s.marginY == null) s.marginY = s.margin;
    const titleStyles = [['underline', 'Underline'], ['bar', 'Side bar'], ['caps-line', 'Line'], ['pill', 'Pill'], ['boxed', 'Boxed'], ['plain', 'Minimal'], ['dot', 'Dot'], ['double', 'Double rule'], ['highlight', 'Highlight'], ['rule', 'Rule'], ['band', 'Band'], ['topline', 'Top line'], ['center-rule', 'Centred rule'], ['smallcaps', 'Small caps'], ['ink', 'Short mark'], ['side', 'In margin']];
    const skillSec = { id: 'x', type: 'skills', title: 'Skills', visible: true, items: [{ id: 'a', title: 'Design', level: 5 }, { id: 'b', title: 'Research', level: 3 }] };
    return `
    <div class="dgroup"><h4>${IC.grid} Template</h4>
      <div class="cur-template">${thumbHtml(E.doc.data, s)}<div><b>${esc(t.name)}</b><small>${esc(t.desc || '')}</small><div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap"><button class="btn btn-sm btn-primary" data-act="templates">Change template</button><button class="btn btn-sm" data-act="reset-design" title="Restore this template's original design">Reset design</button></div></div></div>
    </div>
    <div class="dgroup"><h4>${IC.palette} Accent colour</h4>
      <div class="swatches">${PALETTE.map((c) => `<button class="swatch ${c.toLowerCase() === String(s.accent).toLowerCase() ? 'on' : ''}" style="background:${c}" data-act="set" data-key="accent" data-val="${c}" title="${c}"></button>`).join('')}
      <label class="color-input" title="Custom colour"><input type="color" data-path="set.accent" value="${s.accent}"></label></div>
      ${hasSide && s.side === 'dark' ? `<div class="field" style="margin-top:14px"><label>Sidebar colour</label><div class="swatches">
        <button class="opt ${!s.sideBg ? 'on' : ''}" style="padding:5px 10px;flex-direction:row" data-act="set" data-key="sideBg" data-val="">Match accent</button>
        ${['#0f172a', '#111827', '#1e293b', '#0a0a0a', '#27272a', '#1e3a8a', '#14532d', '#4c0519'].map((c) => `<button class="swatch ${c === s.sideBg ? 'on' : ''}" style="background:${c}" data-act="set" data-key="sideBg" data-val="${c}"></button>`).join('')}
        <label class="color-input" title="Custom sidebar colour"><input type="color" data-path="set.sideBg" value="${s.sideBg || s.accent}"></label></div></div>` : ''}
    </div>
    <div class="dgroup"><h4>${IC.layout} Layout</h4><div class="stack">
      <div class="opts">
        ${optBtn('layout', 'single', 'Single column', s.layout, mini([[12, 8, 50, 6, 1], [12, 20, 76, 3], [12, 26, 76, 3], [12, 36, 40, 4, 1], [12, 44, 76, 3], [12, 50, 76, 3], [12, 60, 40, 4, 1], [12, 68, 76, 3]]))}
        ${optBtn('layout', 'side-left', 'Sidebar left', s.layout, mini([[0, 0, 34, 100, 1], [42, 8, 48, 5], [42, 18, 48, 3], [42, 24, 48, 3], [42, 34, 48, 3], [42, 40, 48, 3]]))}
        ${optBtn('layout', 'side-right', 'Sidebar right', s.layout, mini([[66, 0, 34, 100, 1], [8, 8, 50, 5], [8, 18, 50, 3], [8, 24, 50, 3], [8, 34, 50, 3], [8, 40, 50, 3]]))}
      </div>
      ${hasSide ? `<div class="field"><label>Sidebar style</label><div class="opts" style="grid-template-columns:repeat(3,1fr)">${optBtn('side', 'dark', 'Solid', s.side)}${optBtn('side', 'light', 'Tinted', s.side)}${optBtn('side', 'plain', 'No fill', s.side)}</div></div>
      ${range('sideWidth', 'Sidebar width', 24, 42, 1, '%')}` : ''}
    </div></div>
    <div class="dgroup"><h4>${IC.user} Header</h4><div class="opts">
      ${[['left', 'Left aligned'], ['center', 'Centered'], ['split', 'Split'], ['stacked', 'Bold rule'], ['rule-top', 'Top edge'], ['banner', 'Colour banner'], ['banner-light', 'Soft banner'], ['minimal', 'Minimal']].concat(hasSide ? [['side', 'In sidebar']] : []).map(([v, l]) => optBtn('header', v, l, s.header === 'side' && !hasSide ? 'left' : s.header)).join('')}
    </div></div>
    <div class="dgroup"><h4>${IC.list} Bullets</h4><div class="opts" style="grid-template-columns:repeat(4,1fr)">${[['disc', '• Dot'], ['square', '▪ Square'], ['dash', '– Dash'], ['arrow', '› Arrow']].map(([v, l]) => optBtn('bulletStyle', v, l, s.bulletStyle || 'disc')).join('')}</div></div>
    <div class="dgroup"><h4>${IC.type} Section titles</h4><div class="opts" style="grid-template-columns:repeat(3,1fr)">
      ${titleStyles.map(([v, l]) => `<button class="opt ${s.titleStyle === v ? 'on' : ''}" data-act="set" data-key="titleStyle" data-val="${v}" title="${l}">${microResume(s, `<h2 class="r-title" style="margin:0"><span>Experience</span></h2>`, `data-title="${v}"`)}<span>${l}</span></button>`).join('')}
    </div></div>
    <div class="dgroup"><h4>${IC.zap} Skills & languages display</h4><div class="opts" style="grid-template-columns:repeat(3,1fr)">
      ${[['bars', 'Bars'], ['dots', 'Dots'], ['tags', 'Tags'], ['text', 'Inline text'], ['grid', 'Grid list']].map(([v, l]) => `<button class="opt ${s.skillStyle === v ? 'on' : ''}" data-act="set" data-key="skillStyle" data-val="${v}">${microResume(s, `<div class="r-side" style="width:100%;padding:0;background:none">${renderSection(skillSec, Object.assign({}, s, { skillStyle: v })).replace(/<h2[\s\S]*?<\/h2>/, '')}</div>`, `data-skill="${v}"`)}<span>${l}</span></button>`).join('')}
    </div></div>
    <div class="dgroup"><h4>${IC.list} Dates & entries</h4><div class="opts">
      ${[['right', 'Right aligned'], ['below', 'Below title'], ['left', 'Left column'], ['timeline', 'Timeline']].map(([v, l]) => optBtn('dateStyle', v, l, s.dateStyle)).join('')}
    </div>
    <div class="grid2" style="margin-top:14px">
      <div class="field"><label>Date format</label><select class="select" data-path="set.dateFormat">${['MMM YYYY', 'MMMM YYYY', 'MM/YYYY', "MMM 'YY", 'YYYY'].map((f) => `<option ${s.dateFormat === f ? 'selected' : ''} value="${f}">${RF.fmtDate('2024-09', f)}</option>`).join('')}</select></div>
      ${inputField('set.presentLabel', '“Present” label', s.presentLabel, 'Present')}
    </div></div>
    <div class="dgroup"><h4>${IC.type} Typography</h4><div class="stack">
      <div class="grid2">
        <div class="field"><label>Headings font</label><select class="select" data-path="set.fontHead">${fontOpts(s.fontHead)}</select></div>
        <div class="field"><label>Body font</label><select class="select" data-path="set.fontBody">${fontOpts(s.fontBody)}</select></div>
      </div>
      ${range('fontSize', 'Font size', 8, 13, 0.5, 'pt')}
      ${range('lineHeight', 'Line spacing', 1.1, 1.9, 0.05, '')}
    </div></div>
    <div class="dgroup"><h4>${IC.fit} Spacing</h4><div class="stack">
      <div class="field"><label>Margin presets</label><div class="mpresets">${MARGIN_PRESETS.map(([id, name, x, y, note]) => { const on = Math.abs(s.margin - x) < .05 && Math.abs(my - y) < .05; return `<button class="mp ${on ? 'on' : ''}" data-act="margin-preset" data-x="${x}" data-y="${y}" title="${note}"><span class="mp-sheet" style="--x:${x / 2.1}%;--y:${y / 2.97}%"><i></i></span><b>${name}</b><small>${note}</small></button>`; }).join('')}</div></div>
      ${range('margin', 'Left & right margins', 6, 32, 0.1, 'mm')}
      ${range('marginY', 'Top & bottom margins', 6, 32, 0.1, 'mm')}
      ${range('sectionGap', 'Space between sections', 4, 28, 1, 'pt')}
    </div></div>
    <div class="dgroup"><h4>${IC.file} Pages & breaks</h4><div class="stack">
      ${pageMeterHtml()}
      <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn btn-sm" data-act="fit-pages" data-n="1" title="Shrink spacing and font size until the résumé fits on one page">${IC.sparkles} Fit to 1 page</button><button class="btn btn-sm" data-act="fit-pages" data-n="2" title="Shrink spacing and font size until the résumé fits on two pages">${IC.sparkles} Fit to 2 pages</button></div>
      <div class="field"><label>Page numbers</label><div class="opts" style="grid-template-columns:repeat(3,1fr)">${optBtn('pageNumbers', 'off', 'None', s.pageNumbers || 'off')}${optBtn('pageNumbers', 'right', 'Page 1 of 2', s.pageNumbers)}${optBtn('pageNumbers', 'center', '1 / 2', s.pageNumbers)}</div></div>
      <label class="check" style="justify-content:space-between"><span>Repeat name on pages 2+<small class="muted-s">Small running header with your name and contact</small></span><span class="switch"><input type="checkbox" data-path="set.runHeader" ${s.runHeader ? 'checked' : ''}><span></span></span></label>
      <label class="check" style="justify-content:space-between"><span>Keep short entries together<small class="muted-s">Never split a job or degree across pages</small></span><span class="switch"><input type="checkbox" data-path="set.keepTogether" ${s.keepTogether !== false ? 'checked' : ''}><span></span></span></label>
      <div class="field"><label>Start a section on a new page</label><div class="brk-list">${E.doc.data.sections.filter((x) => x.visible !== false).map((x) => `<label class="brk"><input type="checkbox" data-path="s.${x.id}.pageBreak" ${x.pageBreak ? 'checked' : ''}><span>${esc(x.title || SECTION_TYPES[x.type].label)}</span></label>`).join('')}</div></div>
    </div></div>
    <div class="dgroup"><h4>${IC.image} Photo</h4><div class="stack">
      <label class="check" style="justify-content:space-between"><span>Show profile photo</span><span class="switch"><input type="checkbox" data-path="set.showPhoto" ${s.showPhoto ? 'checked' : ''}><span></span></span></label>
      <div class="opts" style="grid-template-columns:repeat(3,1fr)">${optBtn('photoShape', 'circle', 'Circle', s.photoShape)}${optBtn('photoShape', 'rounded', 'Rounded', s.photoShape)}${optBtn('photoShape', 'square', 'Square', s.photoShape)}</div>
    </div></div>
    <div class="dgroup"><h4>${IC.file} Page</h4><div class="stack">
      <div class="opts" style="grid-template-columns:repeat(2,1fr)">${optBtn('paper', 'a4', 'A4 (210 × 297 mm)', s.paper)}${optBtn('paper', 'letter', 'US Letter (8.5 × 11 in)', s.paper)}</div>
      <label class="check" style="justify-content:space-between"><span>Show contact icons</span><span class="switch"><input type="checkbox" data-path="set.showIcons" ${s.showIcons ? 'checked' : ''}><span></span></span></label>
    </div></div>`;
  }

  /* --- analyze tab --- */
  /* ATS compatibility of the current design (the content checks live in analyzer.js) */
  const ATS_FONTS = ['Arial', 'Calibri', 'Georgia', 'Times New Roman', 'Roboto', 'Open Sans', 'Lato', 'Source Sans 3', 'Inter', 'IBM Plex Sans', 'Merriweather', 'EB Garamond', 'PT Serif', 'Libre Baskerville', 'Lora', 'Manrope', 'Work Sans', 'DM Sans', 'Montserrat', 'Poppins'];
  const STD_HEADS = /^(professional\s+)?(summary|profile|objective|about( me)?|experience|work experience|professional experience|employment( history)?|work history|education|skills|technical skills|core competencies|key skills|projects|certifications?|licen[cs]es?( (&|and) certifications)?|languages|awards|honou?rs|publications|volunteer(ing| experience)?|interests|references|training|courses|achievements|leadership|activities)$/i;
  function atsChecks() {
    const st = E.doc.settings;
    const secs = E.doc.data.sections.filter((x) => x.visible !== false);
    const odd = secs.filter((x) => !STD_HEADS.test(String(x.title || SECTION_TYPES[x.type].label).trim())).map((x) => x.title);
    const wide = ['caps-line', 'plain', 'double', 'boxed', 'pill'].includes(st.titleStyle) && !st.ats;
    return [
      [st.layout === 'single', 'Single-column layout', st.layout === 'single' ? 'Read top to bottom in the right order.' : 'Some ATS read two columns line by line and mix them up.'],
      [!st.showIcons, 'No contact icons', st.showIcons ? 'Icons can land in the middle of your email or phone number.' : 'Contact details are plain text.'],
      [!st.showPhoto, 'No photo', st.showPhoto ? 'Photos are ignored by ATS and discouraged in the US, UK and Canada.' : 'No image to trip the parser.'],
      [['text', 'grid', 'tags'].includes(st.skillStyle), 'Skills as text', ['text', 'grid', 'tags'].includes(st.skillStyle) ? 'Every skill is a readable word.' : 'Bars and dots are graphics — the level is lost.'],
      [!wide, 'Readable headings', wide ? 'Wide letter-spacing can be read as “E X P E R I E N C E”.' : 'Headings come through as normal words.'],
      [ATS_FONTS.includes(st.fontBody), 'Standard body font', ATS_FONTS.includes(st.fontBody) ? st.fontBody + ' is widely supported.' : st.fontBody + ' is decorative — prefer Arial, Calibri or Georgia.'],
      [!['split'].includes(st.header), 'Simple header', st.header === 'split' ? 'Contact details beside your name can merge with your job title.' : 'Name, title and contact read in order.'],
      [!['left', 'timeline'].includes(st.dateStyle), 'Dates beside the job', ['left', 'timeline'].includes(st.dateStyle) ? 'Dates in a separate column can be read before the job title.' : 'Each date stays with its role.'],
      [st.titleStyle !== 'side' && st.bulletStyle !== 'arrow', 'Standard structure', st.titleStyle === 'side' ? 'Headings in the margin are read alongside the content and break sections.' : st.bulletStyle === 'arrow' ? 'Arrow bullets are not recognised by every parser — use dots, squares or dashes.' : 'Headings sit above content with standard bullets.'],
      [!odd.length, 'Standard section names', odd.length ? 'Rename: ' + odd.join(', ') + ' (e.g. “Experience”, “Skills”).' : 'Parsers recognise every heading.'],
    ];
  }
  function atsPanel() {
    const c = atsChecks(), ok = c.filter((x) => x[0]).length, all = ok === c.length;
    return `<div class="dgroup"><h4>${IC.shield} ATS compatibility</h4>
      <div class="ats-head ${all ? 'ok' : ''}"><b>${ok}/${c.length}</b><span>${all ? 'No layout problems found.' : 'A few design choices can confuse applicant tracking systems.'}</span>${all ? '' : `<button class="btn btn-sm btn-primary" data-act="ats-fix">${IC.sparkles} Make it ATS-safe</button>`}</div>
      <div class="checks">${c.map(([good, t, d]) => `<div class="chk ${good ? 'ok' : 'warn'}"><span class="ci">${good ? IC.check : IC.alert}</span><div><b>${t}</b><small>${esc(d)}</small></div></div>`).join('')}</div></div>`;
  }
  function makeAtsSafe() {
    const st = E.doc.settings;
    Object.assign(st, { layout: 'single', side: 'plain', showIcons: false, showPhoto: false, titleStyle: 'rule', ats: true });
    if (st.header === 'side' || st.header === 'banner' || st.header === 'banner-light') st.header = 'left';
    if (!['text', 'grid', 'tags'].includes(st.skillStyle)) st.skillStyle = 'text';
    if (st.dateStyle === 'timeline' || st.dateStyle === 'left') st.dateStyle = 'right';
    if (st.header === 'split') st.header = 'left';
    if (st.bulletStyle === 'arrow') st.bulletStyle = 'disc';
    if (!ATS_FONTS.includes(st.fontBody)) st.fontBody = 'Arial';
    if (!ATS_FONTS.includes(st.fontHead)) st.fontHead = st.fontBody;
    changed({ now: true }); renderPanel(); toast('Design switched to an ATS-safe layout — undo with Ctrl+Z');
  }
  function analyzeTab() {
    const a = RF.analyze(E.doc.data, E.pages);
    const c = scoreColor(a.score);
    const label = a.score >= 85 ? 'Excellent' : a.score >= 70 ? 'Good' : a.score >= 50 ? 'Fair' : 'Needs work';
    const circ = 2 * Math.PI * 42;
    const icon = { ok: IC.check, warn: IC.alert, bad: IC.x };
    const jd = E.doc.jd || '';
    let match = '';
    if (jd.trim().length > 30) {
      const m = RF.matchJob(E.doc.data, jd);
      const mc = scoreColor(m.pct);
      match = m.total < 3 ? '<small style="color:var(--text-3)">We could not find enough specific skills in this text. Paste the full post, including its requirements.</small>' : `<div style="margin-top:14px"><div style="display:flex;justify-content:space-between;align-items:baseline"><b>Keyword match</b><b style="color:${mc};font-size:20px">${m.pct}%</b></div>
        <div class="meter"><i style="width:${m.pct}%;background:${mc}"></i></div>
        <small style="color:var(--text-3)">${m.hits.length} of the ${m.total} skills and requirements we found in this post are in your résumé.</small>
        ${m.misses.length ? `<div style="margin-top:12px"><b style="font-size:13px">Not in your résumé</b> <small style="color:var(--text-3)">Add the ones you really have. Expect to be asked about them.</small><div class="kw-list">${m.misses.map((x) => `<button type="button" class="kw miss" data-act="kw-add" data-kw="${esc(x.k)}" title="Add to Skills">${IC.plus}${esc(x.k)}</button>`).join('')}</div></div>` : ''}
        ${m.hits.length ? `<div style="margin-top:12px"><b style="font-size:13px">Matched</b><div class="kw-list">${m.hits.map((x) => `<span class="kw hit">${IC.check}${esc(x.k)}</span>`).join('')}</div></div>` : ''}
      </div>`;
    }
    const jobGroup = `<div class="dgroup"><h4>${IC.target} Tailor to a job</h4>
      <div class="field"><label>Paste the job description</label><textarea class="textarea" data-path="doc.jd" rows="6" placeholder="Paste the full job posting here to see which keywords your résumé is missing…">${esc(jd)}</textarea></div>
      <div id="jd-result">${match || '<small style="color:var(--text-3)">Results appear as soon as you paste a job description.</small>'}</div>
      ${E.doc.baseId ? '' : `<div class="jtail"><small>Applying for this job? Edit a copy, so this résumé stays as it is. It is added to your application log.</small><button class="btn btn-sm" data-act="job-tailor">Make a tailored copy</button></div>`}
    </div>`;
    return `${J.strip(E.doc)}${E.doc.baseId ? jobGroup : ''}<div class="score-card"><div class="ring"><svg viewBox="0 0 96 96"><circle cx="48" cy="48" r="42" fill="none" stroke="var(--surface-3)" stroke-width="9"/><circle cx="48" cy="48" r="42" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${circ * (1 - a.score / 100)}" style="transition:stroke-dashoffset .6s"/></svg><b>${a.score}</b></div>
      <div><h3>Writing check: <span style="color:${c}">${label}</span></h3><p>${a.checks.length} checks on what you wrote. It is our own checklist, not a score any employer sees. Layout is checked separately below.</p></div></div>
    <div class="stats"><div class="stat"><b>${a.stats.words}</b><span>Words</span></div><div class="stat"><b>${a.stats.bullets}</b><span>Bullets</span></div><div class="stat"><b>${E.pages}</b><span>Pages</span></div><div class="stat"><b>${a.stats.read}m</b><span>Read time</span></div></div>
    <div class="dgroup"><h4>${IC.eye} What the employer’s system sees</h4><div class="rb-card"><p>Makes your real PDF, reads it back the way application software does, and shows which of your details come through.</p><div><button class="btn btn-sm btn-primary" data-act="readback">Test my PDF</button><button class="btn btn-sm" data-act="readback-file">Test another file</button></div></div></div>
    ${atsPanel()}
    <div class="dgroup"><h4>${IC.shield} Checklist</h4><div class="checks">${a.checks.map((k) => `<div class="chk ${k.status}"><span class="ci">${icon[k.status]}</span><div><b>${k.title}</b><small>${esc(k.detail)}</small>${k.extra && k.extra.length ? `<ul class="issue-list">${k.extra.slice(0, 3).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>${k.target && k.status !== 'ok' ? `<button class="btn btn-sm go" data-act="fix" data-target="${k.target}">Fix</button>` : ''}</div>`).join('')}</div></div>
    ${E.doc.baseId ? '' : jobGroup}
    <div class="dgroup"><h4>${IC.sparkles} Action verb library</h4><small style="color:var(--text-3);display:block;margin-bottom:8px">Click a verb to copy it.</small>
      ${Object.entries(ACTION_VERBS).map(([cat, vs]) => `<div style="margin-bottom:10px"><b style="font-size:12.5px;color:var(--text-2)">${cat}</b><div class="kw-list">${vs.map((v) => `<span class="kw" style="background:var(--surface-2);cursor:pointer" data-act="copy-verb" data-v="${v}">${v}</span>`).join('')}</div></div>`).join('')}
    </div>`;
  }

  /* ---------- Data mutations ---------- */
  function setPath(path, value, el) {
    const p = path.split('.');
    const d = E.doc;
    if (p[0] === 'doc') { d[p[1]] = value; if (p[1] === 'name') { document.title = `${value} — CVilized`; } if (p[1] === 'jd') { clearTimeout(E.jdTimer); E.jdTimer = setTimeout(updateJd, 350); E.doc.updatedAt = Date.now(); scheduleSave(); return; } changed({ noAnalyze: true }); return; }
    if (p[0] === 'basics') { d.data.basics[p[1]] = value; }
    else if (p[0] === 's') { const s = findSec(p[1]); if (!s) return; s[p[2]] = value; if (p[2] === 'title') { const card = el && el.closest('.card'); if (card) card.querySelector('.card-title b').textContent = value || SECTION_TYPES[s.type].label; } if (p[2] === 'column') { changed({ now: true }); return; } }
    else if (p[0] === 'i') {
      const sec = findSec(p[1]); const it = findItem(p[1], p[2]); if (!it) return;
      it[p[3]] = value;
      if (p[3] === 'current') { const end = el.closest('.field').querySelector('[data-date]'); if (end) end.disabled = !!value; }
      const card = el && el.closest('.item');
      if (card) { const sm = itemSummary(sec, it); card.querySelector('[data-ititle]').textContent = RF.plain(sm.title); card.querySelector('[data-isub]').textContent = sm.sub || ''; }
    } else if (p[0] === 'set') {
      const key = p[1];
      d.settings[key] = value;
      if (key === 'fontHead' || key === 'fontBody') ensureFont(value);
      if (el && el.type === 'range') { const o = el.parentElement.querySelector('output'); const unit = { fontSize: 'pt', margin: 'mm', marginY: 'mm', sectionGap: 'pt', sideWidth: '%' }[key] || ''; o.textContent = value + unit; }
      if (key === 'showPhoto' || key === 'sideBg' || key === 'accent') { if (el && el.type !== 'color') setTimeout(renderPanel); }
    }
    if (el && el.tagName === 'TEXTAREA') { const wc = el.closest('.rich'); if (wc) wc.querySelector('[data-wc]').textContent = (el.value.match(/\S+/g) || []).length + ' words'; }
    changed();
  }
  function updateJd() { if (E.tab !== 'analyze') return; const st = $('#pbody').scrollTop; const ta = $('[data-path="doc.jd"]'); const sel = ta ? [ta.selectionStart, ta.selectionEnd] : null; renderPanel(); const t2 = $('[data-path="doc.jd"]'); if (t2 && sel) { t2.focus(); t2.setSelectionRange(sel[0], sel[1]); } $('#pbody').scrollTop = st; }

  function setSetting(key, val) {
    const s = E.doc.settings;
    if (['fontSize', 'lineHeight', 'margin', 'marginY', 'sectionGap', 'sideWidth'].includes(key)) val = +val;
    s[key] = val;
    if (key === 'layout' && val !== 'single' && s.side === 'plain' && s.header === 'side') s.header = 'left';
    if (key === 'layout' && val === 'single' && s.header === 'side') s.header = 'left';
    if (key === 'header' && val === 'side' && s.side === 'plain') s.side = 'dark';
    changed({ now: true }); renderPanel();
  }

  function newItem(type) {
    const it = { id: uid() };
    SECTION_TYPES[type].fields.forEach(([k, , kind]) => { it[k] = kind === 'level' ? (type === 'languages' ? 3 : 0) : ''; });
    if (SECTION_TYPES[type].fields.some((f) => f[3] && f[3].current)) it.current = false;
    return it;
  }
  function addSection(type) {
    const def = SECTION_TYPES[type];
    const sec = { id: uid(), type, title: def.label, visible: true };
    if (def.kind === 'text') sec.content = ''; else sec.items = [newItem(type)];
    E.doc.data.sections.push(sec);
    E.open.add(sec.id); if (sec.items) E.openItems.add(sec.items[0].id);
    changed({ now: true }); renderPanel();
    focusCard(sec.id);
    return sec;
  }
  function focusCard(id, iid) {
    if (E.tab !== 'content') { E.tab = 'content'; }
    E.open.add(id); if (iid) E.openItems.add(iid);
    if (E.mview === 'preview') setMview('edit');
    renderPanel();
    requestAnimationFrame(() => {
      const card = $(`[data-card="${id}"]`); if (!card) return;
      const target = (iid && card.querySelector(`[data-iid="${iid}"]`)) || card;
      target.scrollIntoView({ block: 'start', behavior: 'smooth' });
      card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
      const first = target.querySelector('input, textarea'); if (first && id === 'basics') setTimeout(() => first.focus({ preventScroll: true }), 300);
    });
  }
  function setMview(v) { E.mview = v; const ed = $('.editor'); if (ed) ed.dataset.mview = v; $$('.mobile-switch button').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); if (v === 'preview') schedulePreview(); }

  /* photo */
  function pickPhoto() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return;
      if (!/^image\//.test(f.type)) return toast('Please choose an image file', 'alert');
      const rd = new FileReader();
      rd.onload = () => {
        const img = new Image();
        img.onload = () => {
          const S = 420, c = document.createElement('canvas'); c.width = c.height = S;
          const m = Math.min(img.width, img.height);
          const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); // transparent PNGs would turn black
          g.drawImage(img, (img.width - m) / 2, (img.height - m) / 2.6, m, m, 0, 0, S, S);
          E.doc.data.basics.photo = c.toDataURL('image/jpeg', 0.86);
          E.doc.settings.showPhoto = true;
          changed({ now: true }); renderPanel(); toast('Photo added');
        };
        img.onerror = () => toast('Could not read that image', 'alert');
        img.src = rd.result;
      };
      rd.readAsDataURL(f);
    };
    inp.click();
  }

  /* rich text toolbar */
  function richOp(btn, op) {
    const ta = btn.closest('.rich').querySelector('textarea');
    applyRich(ta, op);
  }
  function applyRich(ta, op, text) {
    const v = ta.value, a = ta.selectionStart, b = ta.selectionEnd;
    let nv = v, na = a, nb = b;
    const wrap = (m) => { const sel = v.slice(a, b) || 'text'; nv = v.slice(0, a) + m + sel + m + v.slice(b); na = a + m.length; nb = na + sel.length; };
    if (op === 'bold') wrap('**');
    else if (op === 'italic') wrap('*');
    else if (op === 'link') { const sel = v.slice(a, b) || 'link text'; const ins = `[${sel}](https://)`; nv = v.slice(0, a) + ins + v.slice(b); na = a + sel.length + 3; nb = na + 8; }
    else if (op === 'bullet') {
      const ls = v.lastIndexOf('\n', a - 1) + 1; let le = v.indexOf('\n', b); if (le < 0) le = v.length;
      const block = v.slice(ls, le).split('\n');
      const allB = block.every((l) => /^\s*[-•*]\s+/.test(l) || !l.trim());
      const out = block.map((l) => (!l.trim() ? l : allB ? l.replace(/^\s*[-•*]\s+/, '') : (/^\s*[-•*]\s+/.test(l) ? l : '- ' + l.trim()))).join('\n');
      nv = v.slice(0, ls) + out + v.slice(le); na = ls; nb = ls + out.length;
    } else if (op === 'clean') {
      nv = v.split('\n').map((l) => l.trim().replace(/^[•*▪◦–—]\s*/, '- ').replace(/^-(\S)/, '- $1').replace(/\s{2,}/g, ' ')).filter((l, i, arr) => l || (arr[i - 1] && arr[i - 1].trim())).join('\n').trim();
      na = nb = nv.length;
    } else if (op === 'verb') {
      const ls = v.lastIndexOf('\n', a - 1) + 1;
      const line = v.slice(ls, v.indexOf('\n', ls) < 0 ? v.length : v.indexOf('\n', ls));
      const m = line.match(/^(\s*[-•*]\s+)?/); const pre = m ? m[0].length : 0;
      const rest = line.slice(pre);
      const replaced = rest.replace(/^[A-Za-z]+(ed|ing)?\b\s*/, (w) => (/^(led|built|managed|created|developed|designed|helped|worked)/i.test(w) ? '' : w));
      const ins = text + ' ' + (replaced ? replaced.charAt(0).toLowerCase() + replaced.slice(1) : '');
      const prefix = line.trim() ? line.slice(0, pre) : '- ';
      nv = v.slice(0, ls) + prefix + ins.trimEnd() + (replaced ? '' : ' ') + v.slice(ls + line.length);
      na = nb = ls + prefix.length + ins.trimEnd().length + (replaced ? 0 : 1);
    }
    ta.value = nv; ta.focus(); ta.setSelectionRange(na, nb);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }

  /* fit-to-one-page */
  function fitPages(n) {
    n = Math.max(1, n || 1);
    const s = E.doc.settings;
    const label = n === 1 ? 'one page' : n + ' pages';
    if (s.marginY == null) s.marginY = s.margin;
    if (RF.measurePages(E.doc) <= n) return toast('Already fits on ' + label);
    const orig = { fontSize: s.fontSize, lineHeight: s.lineHeight, margin: s.margin, marginY: s.marginY, sectionGap: s.sectionGap };
    // gentlest first: spacing, then margins, then line height, font size last
    const steps = [['sectionGap', -2, 6], ['marginY', -2, 10], ['margin', -2, 10], ['lineHeight', -0.05, 1.2], ['fontSize', -0.5, 8.5]];
    let guard = 0;
    while (RF.measurePages(E.doc) > n && guard++ < 40) {
      let movedAny = false;
      for (const [k, d, min] of steps) { if (s[k] + d >= min - 1e-9) { s[k] = Math.round((s[k] + d) * 100) / 100; movedAny = true; if (RF.measurePages(E.doc) <= n) break; } }
      if (!movedAny) break;
    }
    if (RF.measurePages(E.doc) > n) { Object.assign(s, orig); toast(`Too much content to fit on ${label} — try removing some entries`, 'alert'); }
    else toast('Résumé now fits on ' + label);
    changed({ now: true }); renderPanel();
  }
  const fitOnePage = () => fitPages(1);

  /* templates modal */
  function openTemplatesModal() {
    const doc = E.doc;
    openModal({
      title: 'Choose a template', wide: true,
      body: `<div style="margin-bottom:18px">${galleryControls()}</div><div class="tgrid" id="m-tgrid" style="padding-bottom:10px"></div>`,
      foot: `<small style="flex:1;color:var(--text-3);align-self:center">Your content is kept when switching templates. Previews use your résumé.</small><button class="btn btn-primary" data-close>Done</button>`,
      onMount: (bg) => {
        const grid = bg.querySelector('#m-tgrid');
        const repaint = () => paintGrid(grid, true, doc.settings.templateId);
        bindGalleryControls(bg, repaint); repaint();
        const apply = (t, ov) => {
          doc.settings = settingsFromTemplate(t, doc.settings);
          if (ov) Object.assign(doc.settings, ov);
          const c = grid.querySelector(`.tcard[data-tpl="${t.id}"]`);
          $$('.tcard', grid).forEach((x) => {
            x.classList.toggle('current', x === c);
            const u = x.querySelector('.use'); if (u) { const l = x === c ? 'Current template' : 'Apply template'; u.title = l; u.setAttribute('aria-label', l + ': ' + tplById(x.dataset.tpl).name); }
          });
          changed({ now: true }); renderPanel(); toast(`Applied “${t.name}”`);
        };
        grid.addEventListener('click', (e) => {
          const p = e.target.closest('[data-peek]');
          if (p) return openTemplatePreview(p.dataset.peek, {
            list: filtered(), mineData: doc.data, startContent: 'mine', paper: doc.settings.paper, baseSettings: doc.settings, currentId: doc.settings.templateId,
            useLabel: (t, cur) => cur ? 'Current template' : 'Apply template', onUse: (t, ov) => apply(t, ov),
          });
          const c = e.target.closest('.tcard'); if (!c) return;
          apply(tplById(c.dataset.tpl));
        });
      },
    });
  }

  /* export / import */
  function exportAs(kind) {
    const d = E.doc, base = RF.fileBase(d);
    if (kind === 'pdf') return downloadPdf(d, base);
    if (kind === 'print') { toast(`Choose ${d.settings.paper === 'letter' ? 'Letter' : 'A4'} as the paper size`, 'printer'); setTimeout(() => RF.printPdf(d, E.pages), 300); }
    else if (kind === 'word') { RF.download(base + '.docx', RF.toDocx(d)); toast('Word document downloaded'); }
    else if (kind === 'md') { RF.download(base + '.md', RF.toMarkdown(d), 'text/markdown;charset=utf-8'); toast('Markdown downloaded'); }
    else if (kind === 'txt') { RF.download(base + '.txt', RF.toText(d)); toast('Plain text downloaded'); }
    else if (kind === 'json') { RF.download(base + '.resume.json', JSON.stringify({ app: 'CVilized', version: 1, name: d.name, settings: d.settings, data: d.data }, null, 2), 'application/json'); toast('Backup downloaded'); }
    else if (kind === 'copy') { if (!navigator.clipboard) return toast('Clipboard not available', 'alert'); navigator.clipboard.writeText(RF.toText(d)).then(() => toast('Copied as plain text'), () => toast('Clipboard not available', 'alert')); }
  }
  let makingPdf = false;
  async function downloadPdf(d, base) {
    if (makingPdf) return;
    makingPdf = true;
    const btn = $('.ebar [data-act=export]'); if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
    toast('Making your PDF…', 'file');
    try {
      const r = await RF.toPdf(d);
      RF.download(base + '.pdf', r.blob);
      const next = J.afterDownload(d);
      toast(`PDF downloaded · ${r.pages} page${r.pages > 1 ? 's' : ''}${next ? '. Sent it?' : ''}`, 'check', next);
    } catch (e) {
      console.warn('Direct PDF not possible:', e);
      const paper = d.settings.paper === 'letter' ? 'Letter' : 'A4';
      const why = e && e.code === 'script' ? 'Your résumé uses letters or symbols our PDF writer cannot draw correctly yet.' : 'The PDF tools could not be loaded. Check your internet connection and try again.';
      if (await confirmBox('Use the print window instead?', `${why} Your browser can make the PDF: set Destination to <b>Save as PDF</b> (not “Microsoft Print to PDF”) and Paper size to <b>${paper}</b>.`, 'Open print window')) RF.printPdf(d, E.pages);
    } finally { makingPdf = false; if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); } }
  }
  function restoreAll(o) {
    let n = 0;
    const isId = (v) => typeof v === 'string' && /^[\w-]{1,40}$/.test(v);
    const before = docs.slice(), swaps = [];
    (Array.isArray(o.docs) ? o.docs : []).forEach((x) => {
      if (!x || !x.data || !x.data.basics || !Array.isArray(x.data.sections)) return;
      const d = cleanDoc({ id: isId(x.id) ? x.id : uid(), name: x.name, createdAt: +x.createdAt || Date.now(), updatedAt: +x.updatedAt || 1, settings: x.settings, data: x.data, jd: typeof x.jd === 'string' ? x.jd : '' });
      if (isId(x.baseId)) d.baseId = x.baseId;
      const mine = docs.find((y) => y.id === d.id);
      if (!mine) { docs.push(d); n++; } else if (d.updatedAt > (mine.updatedAt || 0)) { swaps.push([mine, Object.assign({}, mine)]); Object.assign(mine, d); n++; }
    });
    if (!persist()) { docs = before; swaps.forEach(([d, old]) => Object.assign(d, old)); return; }
    const a = J.restore(o); if (a < 0) return;
    if (E.doc) { E.doc = null; clearTimeout(E.histTimer); E.histTimer = null; }
    toast(n || a ? `Restored ${n} résumé${n === 1 ? '' : 's'} and ${a} application${a === 1 ? '' : 's'}` : 'Everything in this backup is already here');
    if (view === 'editor') location.hash = '#/'; else route();
  }
  function importJson(intoCurrent) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return;
      f.text().then((txt) => importJsonText(txt, intoCurrent));
    };
    inp.click();
  }
  function importJsonText(txt, intoCurrent) {
      {
        let o; try { o = JSON.parse(txt); } catch (e) { return toast('That file is not valid JSON', 'alert'); }
        if (o && o.kind === 'full-backup') return restoreAll(o);
        const raw = o && (o.data || (o.basics && o.sections ? o : null));
        if (!raw || !raw.basics || !Array.isArray(raw.sections)) return toast('Not a CVilized backup', 'alert');
        const data = RF.cleanData(raw);
        if (intoCurrent && E.doc) {
          E.doc.data = data; if (o.settings) E.doc.settings = RF.cleanSettings(o.settings);
          changed({ now: true }); renderPanel(); toast('Résumé imported');
        } else {
          const d = { id: uid(), name: String(o.name || 'Imported résumé'), createdAt: Date.now(), updatedAt: Date.now(), settings: RF.cleanSettings(o.settings), data, jd: '' };
          docs.unshift(d); persist(); location.hash = '#/edit/' + d.id; toast('Résumé imported');
        }
      }
  }

  function docMenu(anchor, id) {
    const d = docs.find((x) => x.id === id); if (!d) return;
    openMenu(anchor, mi('open', 'edit', 'Open') + mi('rename', 'type', 'Rename') + mi('tailor', 'target', 'Tailor for a job') + mi('dup', 'copy', 'Duplicate') + mi('json', 'download', 'Download backup') + '<hr>' + mi('del', 'trash', 'Delete', '', 'danger'), async (v) => {
      if (v === 'open') location.hash = '#/edit/' + id;
      if (v === 'rename') { const n = await promptBox('Rename résumé', 'Name', d.name); if (n) { d.name = n; d.updatedAt = Date.now(); persist(); route(); } }
      if (v === 'tailor') J.tailor(d);
      if (v === 'dup') { duplicateDoc(d); route(); }
      if (v === 'json') RF.download(RF.fileBase(d) + '.resume.json', JSON.stringify({ app: 'CVilized', version: 1, name: d.name, settings: d.settings, data: d.data }, null, 2), 'application/json');
      if (v === 'del') { if (await confirmBox('Delete résumé?', `“${esc(d.name)}” will be permanently removed from this browser. ${J.jobForDoc(d) ? 'Its entry in your application log stays. ' : ''}This can't be undone.`, 'Delete', true)) { docs = docs.filter((x) => x !== d); persist(); route(); toast('Résumé deleted'); } }
    });
  }
  function duplicateDoc(d) {
    const c = clone(d); c.id = uid(); c.name = d.name + ' (copy)'; c.createdAt = c.updatedAt = Date.now();
    docs.unshift(c); persist(); toast('Résumé duplicated'); return c;
  }

  function shortcutsModal() {
    const rows = [['Undo', 'Ctrl', 'Z'], ['Redo', 'Ctrl', 'Y'], ['Download PDF', 'Ctrl', 'P'], ['Save', 'Ctrl', 'S'], ['Bold (in text)', 'Ctrl', 'B'], ['Italic (in text)', 'Ctrl', 'I'], ['Zoom in / out', 'Ctrl', '+ / −'], ['Fit to screen', 'Ctrl', '0'], ['Close dialog / menu', 'Esc']];
    openModal({ title: 'Keyboard shortcuts', body: `<table class="kbd-table">${rows.map(([l, ...k]) => `<tr><td>${l}</td><td style="text-align:right">${k.map((x) => `<kbd>${x}</kbd>`).join('')}</td></tr>`).join('')}</table>` });
  }

  /* ---------- Global event delegation ---------- */
  document.addEventListener('input', (e) => {
    const el = e.target; if (!el.dataset || !el.dataset.path || view !== 'editor') return;
    if (el.type === 'checkbox' || el.tagName === 'SELECT') return;
    let v = el.value; if (el.dataset.num != null) v = +v; else if (el.dataset.date != null) v = parseDate(v).v;
    setPath(el.dataset.path, v, el);
  });
  document.addEventListener('change', (e) => {
    const el = e.target; if (!el.dataset || !el.dataset.path || view !== 'editor') return;
    if (el.dataset.date != null) {
      const d = parseDate(el.value), box = d.current && el.closest('.field').querySelector('input[type=checkbox]');
      if (box) { el.value = ''; setPath(el.dataset.path, '', el); box.checked = true; setPath(box.dataset.path, true, box); } else el.value = showDate(d.v);
      return;
    }
    if (el.type === 'checkbox') setPath(el.dataset.path, el.checked, el);
    else if (el.tagName === 'SELECT') { setPath(el.dataset.path, el.value, el); if (el.dataset.path.endsWith('.column')) renderPanel(); }
    else if (el.type === 'color' || el.type === 'range') { commitNow(); if (el.type === 'color') renderPanel(); }
  });

  document.addEventListener('click', async (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab && view === 'editor') { E.tab = tab.dataset.tab; $('#pbody').scrollTop = 0; renderPanel(); return; }
    // preview click → jump to editor
    const paper = e.target.closest('#paper');
    if (paper) {
      e.preventDefault();
      const it = e.target.closest('[data-iid]'), sec = e.target.closest('[data-sid]'), ed = e.target.closest('[data-edit]');
      if (sec) focusCard(sec.dataset.sid, it && it.dataset.iid); else if (ed) focusCard('basics');
      return;
    }
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act, sid = a.dataset.sid, iid = a.dataset.iid;
    if (act !== 'toggle-card' && act !== 'toggle-item') e.stopPropagation();
    if (act.startsWith('job-')) return J.act(act, a);
    switch (act) {
      case 'all-docs': { allDocs = !allDocs; const sec = $('#my-resumes'); sec.outerHTML = docsSection(); $$('#my-resumes [data-reveal]').forEach((x) => { x.removeAttribute('data-reveal'); }); fitThumbs(app); $('[data-act=all-docs]').focus({ preventScroll: true }); break; }
      case 'theme': applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); a.innerHTML = document.documentElement.dataset.theme === 'dark' ? IC.sun : IC.moon; break;
      case 'home': location.hash = '#/'; break;
      case 'import': importJson(false); break;
      case 'open-import': openImporter({}); break;
      case 'readback': openReadback(E.doc); break;
      case 'readback-file': openReadback(null); break;
      case 'wipe-data':
        confirmBox('Erase all your data?', 'This permanently deletes every résumé, application, photo and setting saved by CVilized in this browser. It cannot be undone. To keep a copy, first use “Back up everything” on the Applications page.', 'Erase everything', true).then((ok) => {
          if (!ok) return;
          clearTimeout(saveTimer); saveTimer = null; docs = [];
          try { Object.keys(localStorage).filter((k) => k.startsWith('rf.')).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* */ }
          try { Object.keys(sessionStorage).filter((k) => k.startsWith('rf.')).forEach((k) => sessionStorage.removeItem(k)); } catch (e) { /* */ }
          location.hash = '#/'; location.reload();
        });
        break;
      case 'open-import-current': openImporter({ current: E.doc }); break;
      case 'theme2': applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); $$('[data-act=theme]').forEach((b) => { b.innerHTML = document.documentElement.dataset.theme === 'dark' ? IC.sun : IC.moon; }); break;
      case 'quick-start': { const d = createDoc('aurora', true); location.hash = '#/edit/' + d.id; break; }
      case 'doc-menu': docMenu(a, a.dataset.id); break;
      case 'undo': undo(); break;
      case 'redo': redo(); break;
      case 'templates': openTemplatesModal(); break;
      case 'zoom-in': E.zoom = Math.min(2, Math.round(((E.zoom || currentZoom()) + 0.1) * 10) / 10); renderPreview(); break;
      case 'zoom-out': E.zoom = Math.max(0.3, Math.round(((E.zoom || currentZoom()) - 0.1) * 10) / 10); renderPreview(); break;
      case 'zoom-fit': E.zoom = null; renderPreview(); break;
      case 'mview': setMview(a.dataset.v); break;
      case 'export':
        openMenu(a, `<div class="menu-label">Download as</div>${mi('pdf', 'file', 'PDF document', 'Best for applications · Ctrl+P')}${mi('word', 'file', 'Word (.docx)', 'When the employer asks for a Word file')}${mi('txt', 'list', 'Plain text (.txt)', 'For online application forms')}${mi('md', 'code', 'Markdown (.md)')}${mi('json', 'download', 'JSON backup', 'Re-import later or on another device')}<hr>${mi('readback', 'eye', 'Test how it reads', 'What software finds in your PDF')}${mi('copy', 'copy', 'Copy as plain text')}${mi('print', 'printer', 'Print on paper')}`,
          (v) => { if (v === 'readback') openReadback(E.doc); else exportAs(v); });
        break;
      case 'more':
        openMenu(a, `${mi('rename', 'type', 'Rename résumé')}${mi('tailor', 'target', 'Tailor for a job')}${mi('dup', 'copy', 'Duplicate résumé')}${mi('import-file', 'upload', 'Import from résumé file', 'PDF, Word, TXT, image…')}${mi('import', 'download', 'Restore JSON backup')}${mi('sample', 'sparkles', 'Load example content')}<hr>${mi('shortcuts', 'keyboard', 'Keyboard shortcuts')}${mi('home', 'home', 'All résumés')}<hr>${mi('clear', 'x', 'Clear all content', '', 'danger')}${mi('delete', 'trash', 'Delete résumé', '', 'danger')}`, async (v) => {
          if (v === 'rename') { const n = await promptBox('Rename résumé', 'Name', E.doc.name); if (n) { E.doc.name = n; $('#docname').value = n; changed({ now: true }); } }
          if (v === 'tailor') J.tailor(E.doc);
          if (v === 'dup') { const c = duplicateDoc(E.doc); location.hash = '#/edit/' + c.id; }
          if (v === 'import') importJson(true);
          if (v === 'import-file') openImporter({ current: E.doc });
          if (v === 'sample') { if (await confirmBox('Load example content?', 'This replaces your current content with a complete sample résumé. You can undo this.', 'Load example')) { E.doc.data = sampleResume(); changed({ now: true }); renderPanel(); } }
          if (v === 'shortcuts') shortcutsModal();
          if (v === 'home') location.hash = '#/';
          if (v === 'clear') { if (await confirmBox('Clear all content?', 'All sections and personal details will be emptied. You can undo this with Ctrl+Z.', 'Clear', true)) { E.doc.data = blankResume(); changed({ now: true }); renderPanel(); } }
          if (v === 'delete') { if (await confirmBox('Delete this résumé?', `“${esc(E.doc.name)}” will be permanently removed from this browser. ${J.jobForDoc(E.doc) ? 'Its entry in your application log stays. ' : ''}This can't be undone.`, 'Delete', true)) { docs = docs.filter((x) => x !== E.doc); E.doc = null; persist(); location.hash = '#/'; toast('Résumé deleted'); } }
        });
        break;
      case 'toggle-card': {
        if (e.target.closest('.actions') || e.target.closest('[data-grip]')) break;
        const id = a.dataset.id; E.open.has(id) ? E.open.delete(id) : E.open.add(id);
        const card = a.closest('.card');
        const viaKey = !!e.target.closest('.chev');
        if (id === 'basics') { card.classList.toggle('open'); card.querySelector('.chev').setAttribute('aria-expanded', E.open.has(id)); }
        else { const sec = findSec(id); card.outerHTML = sectionCard(sec); if (viaKey) { const c = $(`[data-card="${id}"] .chev`); if (c) c.focus({ preventScroll: true }); } }
        break;
      }
      case 'toggle-item': {
        if (e.target.closest('.icon-btn') || e.target.closest('[data-grip]')) break;
        E.openItems.has(iid) ? E.openItems.delete(iid) : E.openItems.add(iid);
        const sec = findSec(sid); const viaKey = !!e.target.closest('.chev');
        a.closest('.item').outerHTML = itemCard(sec, findItem(sid, iid));
        if (viaKey) { const c = $(`.item[data-iid="${iid}"] .chev`); if (c) c.focus({ preventScroll: true }); }
        break;
      }
      case 'toggle-vis': { const s = findSec(sid); s.visible = s.visible === false; changed({ now: true }); renderPanel(); toast(s.visible ? 'Section shown' : 'Section hidden from résumé', s.visible ? 'eye' : 'eyeoff'); break; }
      case 'sec-menu': {
        const s = findSec(sid); const arr = E.doc.data.sections; const idx = arr.indexOf(s);
        openMenu(a, `${idx > 0 ? mi('up', 'up', 'Move up') : ''}${idx < arr.length - 1 ? mi('down', 'down', 'Move down') : ''}${mi('vis', s.visible === false ? 'eye' : 'eyeoff', s.visible === false ? 'Show on résumé' : 'Hide from résumé')}${mi('dup', 'copy', 'Duplicate section')}<hr>${mi('del', 'trash', 'Delete section', '', 'danger')}`, async (v) => {
          if (v === 'up' || v === 'down') { arr.splice(idx, 1); arr.splice(idx + (v === 'up' ? -1 : 1), 0, s); }
          if (v === 'vis') s.visible = s.visible === false;
          if (v === 'dup') { const c = clone(s); c.id = uid(); c.title = s.title + ' (copy)'; (c.items || []).forEach((i) => { i.id = uid(); }); arr.splice(idx + 1, 0, c); }
          if (v === 'del') { if (!(await confirmBox('Delete section?', `Delete “${esc(s.title)}” and all its entries? You can undo this with Ctrl+Z.`, 'Delete', true))) return; arr.splice(arr.indexOf(s), 1); }
          changed({ now: true }); renderPanel();
        });
        break;
      }
      case 'add-section': {
        const types = Object.entries(SECTION_TYPES);
        openMenu(a, `<div class="menu-label">Add a section</div>${types.map(([k, d]) => mi(k, d.icon, d.label, E.doc.data.sections.some((s) => s.type === k) && k !== 'custom' ? 'Already added — add another' : '')).join('')}`, (v) => { addSection(v); });
        break;
      }
      case 'add-item': { const s = findSec(sid); const it = newItem(s.type); s.items.push(it); E.openItems.add(it.id); changed({ now: true }); renderPanel(); requestAnimationFrame(() => { const el = $(`[data-iid="${it.id}"]`); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); const f = el.querySelector('.item-body input'); if (f) f.focus({ preventScroll: true }); } }); break; }
      case 'dup-item': { const s = findSec(sid); const i = s.items.findIndex((x) => x.id === iid); const c = clone(s.items[i]); c.id = uid(); s.items.splice(i + 1, 0, c); changed({ now: true }); renderPanel(); toast('Entry duplicated'); break; }
      case 'move-item': { const s = findSec(sid), i = s.items.findIndex((x) => x.id === iid), to = i + +a.dataset.d; if (i < 0 || to < 0 || to >= s.items.length) break; s.items.splice(to, 0, s.items.splice(i, 1)[0]); changed({ now: true }); renderPanel(); const el = $(`.item[data-iid="${iid}"]`); if (el) { el.scrollIntoView({ block: 'nearest' }); const bt = el.querySelector(`[data-act=move-item][data-d="${a.dataset.d}"]:not(:disabled)`) || el.querySelector('[data-act=move-item]:not(:disabled)'); if (bt) bt.focus({ preventScroll: true }); } break; }
      case 'del-item': { const s = findSec(sid); const it = findItem(sid, iid); const filled = it && (it.title || it.subtitle || it.description); if (filled && !(await confirmBox('Delete entry?', `Delete “${esc(RF.plain(it.title || it.subtitle || 'this entry'))}”? You can undo this with Ctrl+Z.`, 'Delete', true))) return; s.items = s.items.filter((x) => x.id !== iid); changed({ now: true }); renderPanel(); break; }
      case 'level': { const cur = +(a.parentElement.querySelectorAll('.on').length); const v = +a.dataset.val; const p = a.dataset.path.split('.'); const it = findItem(p[1], p[2]); it.level = cur === v ? 0 : v; changed(); const sec = findSec(p[1]); a.closest('.item').outerHTML = itemCard(sec, it); break; }
      case 'bulk-skills': {
        const s = findSec(sid);
        openModal({ title: 'Add multiple skills', body: `<div class="field"><label>One skill per line, or separated by commas</label><textarea class="textarea" id="bulk-in" rows="8" placeholder="Python\nSQL\nProject Management"></textarea></div>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn btn-primary" data-ok>Add skills</button>`,
          onMount: (bg, close) => { const ta = bg.querySelector('#bulk-in'); ta.focus(); bg.querySelector('[data-ok]').addEventListener('click', () => { const names = ta.value.split(/[\n,]/).map((x) => x.trim()).filter(Boolean); s.items = s.items.filter((i) => i.title || i.keywords); names.forEach((n) => { const it = newItem('skills'); it.title = n; s.items.push(it); }); close(); changed({ now: true }); renderPanel(); toast(`${names.length} skills added`); }); } });
        break;
      }
      case 'photo-pick': pickPhoto(); break;
      case 'photo-remove': E.doc.data.basics.photo = ''; changed({ now: true }); renderPanel(); break;
      case 'rt': richOp(a, a.dataset.op); break;
      case 'verbs': {
        const ta = a.closest('.rich').querySelector('textarea');
        const sel = [ta.selectionStart, ta.selectionEnd];
        openMenu(a, Object.entries(ACTION_VERBS).map(([cat, vs]) => `<div class="menu-label">${cat}</div><div class="verbs">${vs.map((v) => `<button data-v="${v}">${v}</button>`).join('')}</div>`).join(''), (v) => { ta.setSelectionRange(sel[0], sel[1]); applyRich(ta, 'verb', v); }, 'verb-menu');
        break;
      }
      case 'set': setSetting(a.dataset.key, a.dataset.val); break;
      case 'reset-design': { const t = tplById(E.doc.settings.templateId); const keep = { paper: E.doc.settings.paper, dateFormat: E.doc.settings.dateFormat, presentLabel: E.doc.settings.presentLabel }; E.doc.settings = Object.assign(settingsFromTemplate(t), keep, { showPhoto: E.doc.settings.showPhoto }); changed({ now: true }); renderPanel(); toast('Design reset to template defaults'); break; }
      case 'fit-one': fitOnePage(); break;
      case 'fit-pages': fitPages(+a.dataset.n); break;
      case 'ats-fix': makeAtsSafe(); break;
      case 'page-go': goPage((E.curPage || 1) + +a.dataset.d); break;
      case 'margin-preset': { const st = E.doc.settings; st.margin = +a.dataset.x; st.marginY = +a.dataset.y; changed({ now: true }); renderPanel(); toast(`Margins set to ${a.title}`); break; }
      case 'fix': { const t = a.dataset.target; if (t.startsWith('add:')) { E.tab = 'content'; addSection(t.slice(4)); } else focusCard(t); break; }
      case 'kw-add': {
        let s = E.doc.data.sections.find((x) => x.type === 'skills');
        if (!s) { s = { id: uid(), type: 'skills', title: 'Skills', visible: true, items: [] }; E.doc.data.sections.push(s); }
        const k = a.dataset.kw; const it = newItem('skills'); it.title = k; s.items = s.items.filter((i) => i.title || i.keywords); s.items.push(it);
        changed({ now: true, noAnalyze: true }); updateJd(); toast(`Added “${it.title}” to Skills`);
        break;
      }
      case 'copy-verb': navigator.clipboard && navigator.clipboard.writeText(a.dataset.v).then(() => toast(`Copied “${a.dataset.v}”`)); break;
    }
  });
  const currentZoom = () => { const p = $('#paper'); const m = p && p.style.transform.match(/scale\(([\d.]+)\)/); return m ? +m[1] : 1; };

  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('a[data-act][role=button]')) { e.preventDefault(); return e.target.click(); }
    if (e.key === 'Escape') { if (menuEl) return closeMenu(true); if (modalStack.length) return modalStack[modalStack.length - 1](); }
    if (view !== 'editor') return;
    const mod = e.ctrlKey || e.metaKey; if (!mod) return;
    const k = e.key.toLowerCase();
    const inTa = e.target.tagName === 'TEXTAREA' && e.target.closest('.rich');
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
    else if (k === 'p') { e.preventDefault(); exportAs('pdf'); }
    else if (k === 's') { e.preventDefault(); clearTimeout(saveTimer); persist(); toast('All changes saved'); }
    else if ((k === 'b' || k === 'i') && inTa) { e.preventDefault(); applyRich(e.target, k === 'b' ? 'bold' : 'italic'); }
    else if (k === '=' || k === '+') { e.preventDefault(); E.zoom = Math.min(2, (E.zoom || currentZoom()) + 0.1); renderPreview(); }
    else if (k === '-') { e.preventDefault(); E.zoom = Math.max(0.3, (E.zoom || currentZoom()) - 0.1); renderPreview(); }
    else if (k === '0') { e.preventDefault(); E.zoom = null; renderPreview(); }
  });

  /* ---------- Drag & drop reordering ---------- */
  let drag = null;
  document.addEventListener('mousedown', (e) => {
    const g = e.target.closest('[data-grip]'); if (!g) return;
    const item = g.closest('[data-dnd-item]'); if (item) item.draggable = true;
  });
  document.addEventListener('mouseup', () => { $$('[draggable="true"]').forEach((x) => { if (!drag) x.draggable = false; }); });
  document.addEventListener('dragstart', (e) => {
    const item = e.target.closest && e.target.closest('[data-dnd-item]'); if (!item || !item.draggable) return;
    drag = { el: item, list: item.parentElement };
    e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', item.dataset.dndItem); } catch (er) { /* */ }
    setTimeout(() => item.classList.add('dragging'));
  });
  document.addEventListener('dragover', (e) => {
    if (!drag) return;
    const over = e.target.closest && e.target.closest('[data-dnd-item]');
    if (!over || over === drag.el || over.parentElement !== drag.list) return;
    e.preventDefault();
    const r = over.getBoundingClientRect(); const after = e.clientY > r.top + r.height / 2;
    $$('.drop-before, .drop-after', drag.list).forEach((x) => x.classList.remove('drop-before', 'drop-after'));
    over.classList.add(after ? 'drop-after' : 'drop-before');
    drag.target = over; drag.after = after;
  });
  document.addEventListener('drop', (e) => {
    if (!drag || !drag.target) return; e.preventDefault();
    const list = drag.list; const kind = list.dataset.dnd;
    const arr = kind === 'sections' ? E.doc.data.sections : findSec(list.dataset.sid).items;
    const from = arr.findIndex((x) => x.id === drag.el.dataset.dndItem);
    const [m] = arr.splice(from, 1);
    let to = arr.findIndex((x) => x.id === drag.target.dataset.dndItem); if (drag.after) to++;
    arr.splice(to, 0, m);
    changed({ now: true });
    setTimeout(renderPanel);
  });
  document.addEventListener('dragend', () => {
    if (!drag) return;
    drag.el.classList.remove('dragging'); drag.el.draggable = false;
    $$('.drop-before, .drop-after').forEach((x) => x.classList.remove('drop-before', 'drop-after'));
    drag = null;
  });

  /* ---------- Tailored versions and the application log (js/jobs.js) ---------- */
  const J = RF.initJobs({
    $, $$, IC, esc, uid, clone, toast, openModal, confirmBox, openMenu, mi, mount, nav: navHtml,
    docs: () => docs, doc: () => E.doc, view: () => view, modalOpen: () => modalStack.length > 0,
    saveDocs: () => persist(),
    addDoc: (d) => { docs.unshift(d); if (persist()) return true; docs = docs.filter((x) => x !== d); return false; },
    openDoc: (d, tab) => { E.tab = tab; location.hash = '#/edit/' + d.id; },
    docEdited: () => { changed({ now: true }); renderPanel(); },
    refresh: () => { if (view === 'editor') renderPanel(); else if (view === 'home') { const y = scrollY; renderHome(); scrollTo(0, y); } },
    refreshStrip: () => { const el = $('.jstrip'); if (el && E.doc) el.outerHTML = J.strip(E.doc); },
    downloadPdf: (d) => downloadPdf(d, RF.fileBase(d)),
    restoreFile: () => importJson(false),
  });

  // flush unsaved changes before leaving (phones often skip beforeunload, so save when hidden too)
  const flush = () => { if (saveTimer) { clearTimeout(saveTimer); persist(); } };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  window.addEventListener('beforeunload', flush);

  route();
})();
