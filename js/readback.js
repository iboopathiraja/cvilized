/* CVilized — "What the employer's system sees".
   Opens a finished PDF, reads its text back and shows which details survive. It reads the file twice:
   once working out the columns, and once straight across the page the way simple software does. */
(function () {
  'use strict';
  const RF = window.RF, P = window.RFParser;
  const { ICONS: IC, SECTION_TYPES, esc, plain, kw } = RF;

  /* ---------- Comparing ---------- */
  const flat = (s) => String(s || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const norm = (s) => flat(s).replace(/[^\p{L}\p{N}]/gu, '');
  const wordsOf = (s) => flat(s).match(/[\p{L}\p{N}]+/gu) || [];
  /** Share of neighbouring word pairs that survive: words in the wrong order count as lost. */
  function flow(want, got) {
    const w = wordsOf(want), g = wordsOf(got);
    if (!w.length) return 1;
    if (w.length === 1) return g.includes(w[0]) ? 1 : 0;
    const have = new Map();
    for (let i = 1; i < g.length; i++) { const k = g[i - 1] + ' ' + g[i]; have.set(k, (have.get(k) || 0) + 1); }
    let hit = 0;
    for (let i = 1; i < w.length; i++) { const k = w[i - 1] + ' ' + w[i], n = have.get(k) || 0; if (n) { hit++; have.set(k, n - 1); } }
    return hit / (w.length - 1);
  }
  const cleanUrl = (u) => String(u || '').trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '').toLowerCase();
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const CONTACT = [['name', 'Name'], ['title', 'Headline'], ['email', 'Email'], ['phone', 'Phone'], ['location', 'Location'], ['website', 'Website'], ['linkedin', 'LinkedIn'], ['github', 'GitHub']];
  function sameContact(k, want, got) {
    if (!got) return false;
    if (k === 'email') return want.trim().toLowerCase() === got.trim().toLowerCase();
    if (k === 'phone') return digits(want) === digits(got);
    if (['website', 'linkedin', 'github'].includes(k)) return cleanUrl(want) === cleanUrl(got);
    return norm(want) === norm(got);
  }
  const ym = (v) => { const d = P.toDate(v || '').v || ''; const m = String(d).match(/(\d{4})(?:-(\d{2}))?/); return m ? [m[1], m[2] || ''] : null; };
  function sameDate(a, b) { const x = ym(a), y = ym(b); if (!x || !y) return !x && !y; return x[0] === y[0] && (!x[1] || !y[1] || x[1] === y[1]); }
  function sameDates(want, got) {
    // one lone date can be read as either end
    const one = !want.current && !(want.start && want.end);
    if (one) { const w = want.end || want.start; return !w || sameDate(w, got.end) || sameDate(w, got.start); }
    return sameDate(want.start, got.start) && (want.current ? !!got.current : !got.current && sameDate(want.end, got.end));
  }
  const showDates = (it) => RF.dateRange(it, { dateFormat: 'MMM YYYY', presentLabel: 'Present' });

  function digest(lines) {
    const parsed = P.parse(lines), data = P.build(parsed);
    return { parsed, data, text: parsed.text, all: norm(parsed.text) };
  }
  /** Compare one reading with what the person typed. Returns { key: { ok, got, why } }. */
  function judge(doc, read) {
    const out = {}, b = doc.data.basics;
    const secs = doc.data.sections.filter((s) => s.visible !== false);
    for (const [k] of CONTACT) if (String(b[k] || '').trim()) out['c.' + k] = { ok: sameContact(k, String(b[k]), read.data.basics[k]), got: read.data.basics[k] || '', there: read.all.includes(norm(b[k])) };
    const entries = read.data.sections.flatMap((s) => (SECTION_TYPES[s.type].kind === 'entries' ? s.items.map((it) => ({ it, type: s.type, title: s.title })) : []));
    for (const sec of secs) {
      const def = SECTION_TYPES[sec.type], title = sec.title || def.label;
      const items = (sec.items || []).filter((i) => i.title || i.subtitle || i.description || i.keywords);
      if (def.kind === 'text' ? !String(sec.content || '').trim() : !items.length) continue;
      const named = read.parsed.blocks.filter((x) => norm(x.title) === norm(title));
      const hit = named.find((x) => x.type === sec.type) || named[0];
      out['s.' + sec.id] = { ok: !!hit && (sec.type === 'custom' || hit.type === sec.type), as: hit ? hit.type : '', there: read.all.includes(norm(title)) };
      const mine = read.data.sections.filter((x) => x.type === sec.type);
      if (def.kind === 'text') {
        const got = mine.map((x) => x.content).join('\n');
        out['t.' + sec.id] = { ok: flow(plain(sec.content), got) >= 0.9, got };
      } else if (def.kind === 'entries') {
        for (const it of items) {
          const t = norm(plain(it.title)), o = norm(plain(it.subtitle)), d = plain(it.description);
          let best = null;
          for (const e of entries) {
            const et = norm(e.it.title), eo = norm(e.it.subtitle), both = et + '|' + eo;
            const r = { e, title: !t || (!!et && (et === t || et.includes(t))), org: !o || (!!eo && (eo === o || eo.includes(o))), swap: !!t && !!o && eo.includes(t) && et.includes(o), dates: sameDates(it, e.it), text: flow(d, e.it.description), any: both.includes(t) || (o && both.includes(o)) };
            r.score = (r.title && t ? 3 : 0) + (r.org && o ? 2 : 0) + (r.swap ? 4 : 0) + (r.dates ? 1 : 0) + (d ? r.text * 2 : 0) + (e.type === sec.type ? 0.5 : 0);
            if ((t && r.title) || (o && r.org) || r.swap || (d && r.text > 0.5)) if (!best || r.score > best.score) best = r;
          }
          if (!best) { out['i.' + it.id] = { ok: false, why: ['none'], there: read.all.includes(t || o) }; continue; }
          const why = [];
          if (best.swap) why.push('swap'); else { if (!best.title) why.push('title'); if (!best.org) why.push('org'); }
          if (!best.dates) why.push('dates');
          if (d && best.text < 0.85) why.push('text');
          if (sec.type !== 'custom' && best.e.type !== sec.type) why.push('place');
          out['i.' + it.id] = { ok: !why.length, why, got: best.e.it, as: best.e.type };
        }
      } else {
        const bag = mine.flatMap((x) => x.items.flatMap((i) => [i.title, ...kw(i.keywords)])).map(norm);
        const want = items.flatMap((i) => [plain(i.title), ...(def.kind === 'tags' && sec.type !== 'interests' ? [] : kw(i.keywords))]).filter((x) => norm(x));
        const lost = want.filter((x) => !bag.join('').includes(norm(x)));
        out['k.' + sec.id] = { ok: !lost.length, lost, total: want.length };
      }
    }
    return out;
  }

  /* ---------- Screen ---------- */
  const STD_TITLE = (type) => SECTION_TYPES[type].label;
  const short = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trim() + '…' : t; };
  const typeName = (t) => (SECTION_TYPES[t] ? SECTION_TYPES[t].label : 'another section');
  const count = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;

  /** Merge both readings: ok = read correctly both ways, risk = only when columns are worked out, bad = neither. */
  function assess(doc, careful, simple, own) {
    const a = own ? judge(doc, careful) : null, b = judge(doc, simple), out = {};
    for (const k of Object.keys(b)) { const x = a ? a[k] : { ok: true }; out[k] = { state: x.ok ? (b[k].ok ? 'ok' : 'risk') : 'bad', a: x, b: b[k] }; }
    if (own) for (const s of doc.data.sections) if (s.type === 'custom') for (const k of ['s.' + s.id, ...(s.items || []).map((i) => 'i.' + i.id)]) if (out[k] && out[k].state === 'bad') out[k].state = 'risk';
    return out;
  }

  const WHY = {
    none: () => 'it is not recognised as an entry', swap: () => 'the title and the name under it are swapped', title: () => 'the title is missing or joined to other text',
    org: (t) => `the ${t === 'experience' ? 'company' : t === 'education' ? 'school' : 'line under the title'} is missing or joined to other text`,
    dates: () => 'the dates are missing or attached to something else', text: () => 'the description is incomplete or out of order', place: (t, r) => `it is filed under ${typeName(r.as)}`,
  };
  const joinAnd = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
  function note(kind, r, type) {
    if (r.state === 'ok') return '';
    const x = r.a.ok ? r.b : r.a, lead = r.a.ok ? 'In a simple system, ' : '', cap = (s) => (lead ? lead + s : s[0].toUpperCase() + s.slice(1)) + '.';
    if (kind === 'c') return x.got ? cap(`this is read as “${esc(short(x.got, 60))}”`) : x.there ? cap('the text is there, but it is not recognised as this field') : cap('this is not found');
    if (kind === 's') return x.as ? cap(`this heading is taken for ${esc(typeName(x.as))}`) : cap('this heading is not recognised, so what follows is added to the section before it');
    if (kind === 't') return cap(x.got ? 'parts are missing or out of order' : 'this text is not found under its heading');
    if (kind === 'k') return cap(x.lost.length === x.total ? 'none of these are listed under this heading' : `${x.lost.length} of ${x.total} are not found: ${esc(short(x.lost.join(', '), 120))}`);
    return cap(joinAnd(x.why.map((w) => WHY[w](type, x))));
  }
  const ICON = { ok: IC.check, risk: IC.alert, bad: IC.x };
  const CLS = { ok: 'ok', risk: 'warn', bad: 'bad' };
  const SAY = { ok: 'Read correctly', risk: 'At risk', bad: 'Not read correctly' };
  const row = (state, title, detail, why) => `<li class="rb-row ${CLS[state]}"><span class="ci">${ICON[state]}<span class="vh">${SAY[state]}: </span></span><div><b>${title}</b>${detail ? `<span>${detail}</span>` : ''}${why ? `<small>${why}</small>` : ''}</div></li>`;

  function groups(doc, res, own) {
    const b = doc.data.basics, out = [];
    const contact = CONTACT.map(([k, label]) => {
      const r = res['c.' + k];
      if (r) return row(r.state, label, esc(b[k]), note('c', r));
      if (!['name', 'email', 'phone'].includes(k)) return '';
      return row(own ? 'risk' : 'bad', label, '', own ? 'You have not filled this in.' : 'Not found in this file.');
    }).join('');
    const worst = (html) => (/rb-row bad/.test(html) ? 0 : /rb-row warn/.test(html) ? 1 : 2);
    out.push(`<section class="rb-sec"><h4>Contact details</h4><ul>${contact}</ul></section>`);
    for (const sec of doc.data.sections) {
      const head = res['s.' + sec.id]; if (!head) continue;
      const def = SECTION_TYPES[sec.type], rows = [];
      if (head.state !== 'ok') rows.push(row(head.state, 'Heading', '', note('s', head)));
      if (def.kind === 'text') { const r = res['t.' + sec.id]; rows.push(row(r.state, 'Text', esc(short(plain(sec.content), 110)), note('t', r))); }
      else if (def.kind === 'entries') {
        for (const it of sec.items) {
          const r = res['i.' + it.id]; if (!r) continue;
          const lines = String(it.description || '').split('\n').filter((l) => l.trim()).length;
          const bits = [plain(it.subtitle), showDates(it), lines ? count(lines, 'line') + ' of text' : ''].filter(Boolean).map(esc).join(' · ');
          const gap = !own && sec.type === 'experience' && !showDates(it) ? 'No dates were found for this job.' : '';
          rows.push(row(gap && r.state === 'ok' ? 'risk' : r.state, esc(plain(it.title) || plain(it.subtitle) || 'Untitled'), bits, [gap, note('i', r, sec.type)].filter(Boolean).join(' ')));
        }
      } else {
        const r = res['k.' + sec.id], names = sec.items.map((i) => plain(i.title)).filter(Boolean);
        rows.push(row(r.state, r.state === 'ok' ? `All ${r.b.total} read` : 'List', esc(short(names.join(', '), 150)), note('k', r)));
      }
      out.push(`<section class="rb-sec"><h4>${esc(sec.title || def.label)}</h4><ul>${rows.join('')}</ul></section>`);
    }
    return out.map((h, i) => [worst(h), i, h]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map((x) => x[2]).join(''); // problems first
  }

  /** What would help, most useful first. */
  function fixes(doc, res, design) {
    const list = [];
    const other = Object.entries(res).some(([k, r]) => r.state !== 'ok' && k[0] !== 's') || Object.values(res).some((r) => r.state === 'risk');
    if (other && design.length) list.push(`<li><div><b>Use a simpler layout</b><small>${esc(joinAnd(design).replace(/^./, (c) => c.toUpperCase()))} can be read in the wrong order. This switches to one column with plain headings and keeps your words. You can undo it.</small></div><button class="btn btn-sm btn-primary" data-rb="safe">Simplify the layout</button></li>`);
    for (const s of doc.data.sections) {
      const r = res['s.' + s.id];
      if (!r || r.a.ok || s.type === 'custom' || norm(s.title) === norm(STD_TITLE(s.type))) continue;
      list.push(`<li><div><b>Rename “${esc(s.title)}”</b><small>Use a heading that systems expect. This test only knows English headings, so keep yours if you are applying in another language.</small></div><button class="btn btn-sm" data-rb="rename" data-id="${esc(s.id)}">Use “${esc(STD_TITLE(s.type))}”</button></li>`);
    }
    return list.length ? `<div class="rb-fix"><h4>What to do</h4><ul>${list.join('')}</ul></div>` : '';
  }

  const TITLE = 'What the employer’s system sees';
  /** opts.doc: test this résumé. Without it, ask for a PDF. opts.design(): risky layout choices; opts.simplify(), opts.rename(id, title): apply a fix. */
  function open(opts) {
    opts = opts || {};
    const ui = RF.ui;
    let root, run = 0, view = null, file = null;
    const alive = (n) => n === run && root && root.isConnected;
    const close = ui.openModal({ title: TITLE, wide: true, cls: 'imp rb', body: '<div id="rb-root"></div>', onMount: (bg) => { root = bg.querySelector('#rb-root'); }, onClose: () => { run++; } });

    function busy(text) {
      root.innerHTML = `<div class="imp-busy"><div class="imp-scan" aria-hidden="true"><span class="sheet"><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="beam"></span></div><b role="status">${esc(text)}</b></div>`;
    }
    function drop(error, act) {
      root.innerHTML = `<div class="imp-drop-wrap"><label class="imp-drop" tabindex="0"><input type="file" accept=".pdf,application/pdf" hidden>
        <div class="imp-drop-art" aria-hidden="true"><span class="sheet s1"></span><span class="sheet s2"></span><span class="sheet s3"><i></i><i></i><i></i><i></i></span></div>
        <b>Drop a résumé PDF here</b><span>or <u>browse files</u></span></label>
        ${error ? `<div class="imp-error" role="alert">${IC.alert}<div><b>${esc(error[0])}</b><p>${esc(error[1])}</p>${act || ''}</div></div>` : ''}
        <p class="rb-lead">Use the exact file you plan to send. It can come from CVilized, Word, Canva or anywhere else. You will see which details software can find in it, and in what order it reads the text.</p>
        <div class="imp-drop-foot"><span class="imp-private">${IC.lock} The file is read on this device. Nothing is uploaded.</span></div></div>`;
      const box = root.querySelector('.imp-drop'), inp = root.querySelector('input');
      inp.addEventListener('change', () => inp.files[0] && testFile(inp.files[0]));
      box.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } });
      ['dragenter', 'dragover'].forEach((ev) => box.addEventListener(ev, (e) => { e.preventDefault(); box.classList.add('over'); }));
      ['dragleave', 'drop'].forEach((ev) => box.addEventListener(ev, (e) => { e.preventDefault(); box.classList.remove('over'); }));
      box.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f) testFile(f); });
      bind();
    }
    async function read(f, n) {
      const r = await RF.importer.readPdf(f, () => {});
      if (r.doc.destroy) r.doc.destroy();
      if (!alive(n)) return null;
      const careful = digest(r.lines), simple = digest(r.simple);
      const letters = careful.text.replace(/\s/g, ''), junk = (letters.match(/[\uFFFD\uE000-\uF8FF]/g) || []).length;
      return { careful, simple, chars: r.chars, pages: r.pages, total: r.total, garbled: letters.length > 0 && junk / letters.length > 0.03 };
    }
    async function testDoc() {
      const n = ++run, doc = opts.doc; file = null;
      busy('Making your PDF and reading it back…');
      try {
        const pdf = await RF.toPdf(doc);
        const r = await read(new File([pdf.blob], 'resume.pdf', { type: 'application/pdf' }), n); if (!r) return;
        view = { own: true, doc, r, res: assess(doc, r.careful, r.simple, true), tab: 'careful' };
        result();
      } catch (e) {
        if (!alive(n)) return;
        console.warn('Read-back not possible:', e);
        if (e && e.code === 'script') drop(['CVilized can’t make this PDF directly yet', 'Your résumé uses letters our PDF writer can’t draw. Download it with the print window first, then drop that file here.']);
        else drop(['The PDF tools could not be loaded', 'Check your internet connection, then try again.'], '<button class="btn btn-sm" data-rb="mine">Try again</button>');
      }
    }
    async function testFile(f) {
      const n = ++run; file = f;
      if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') return drop(['That isn’t a PDF', 'This test reads finished PDFs. Save your document as a PDF first, then drop it here.']);
      if (f.size > 20 * 1024 * 1024) return drop(['That file is too large', 'The limit is 20 MB. Many job sites accept much less, often 2 to 5 MB.']);
      busy('Reading your PDF…');
      try {
        const r = await read(f, n); if (!r) return;
        if (r.chars < 40) return drop(['Software finds no text in this file', 'It is probably a scan or a picture of a résumé. Most employer systems would see an empty page. Import it to turn the picture into text, then download a new PDF.'], `<button class="btn btn-sm" data-rb="import">${IC.upload} Import it</button>`);
        const doc = { name: f.name, data: r.careful.data, settings: {} };
        view = { own: false, doc, r, res: assess(doc, r.careful, r.simple, false), tab: 'careful' };
        result();
      } catch (e) {
        if (!alive(n)) return;
        console.warn('Read-back not possible:', e);
        drop(['This file could not be read', (e && e.code && e.message) || 'It may be damaged. Try saving the PDF again.']);
      }
    }
    function verdict() {
      const { own, res, r } = view, v = Object.values(res), bad = v.filter((x) => x.state === 'bad').length, risk = v.filter((x) => x.state === 'risk').length;
      const b = view.doc.data.basics, lost = own ? [] : [['name', 'name'], ['email', 'email address'], ['phone', 'phone number']].filter(([k]) => !b[k]).map((x) => x[1]);
      if (r.garbled) return ['bad', 'Some of the text is unreadable', 'It looks fine on the page, but the file gives software the wrong characters. This usually comes from the font or the app that made the PDF.'];
      if (!own && !view.doc.data.sections.length) return ['bad', 'No sections were recognised', 'The text is readable, but no usual headings such as Experience or Education were found.'];
      if (lost.length) return ['bad', `Your ${joinAnd(lost)} ${lost.length > 1 ? 'were' : 'was'} not found`, 'A recruiter searching for you may see an empty field. Check the details below.'];
      if (bad) return ['bad', `${count(bad, 'detail')} ${bad === 1 ? 'does' : 'do'} not come through`, risk ? `${count(risk, 'more')} could go wrong in a simple system.` : 'The rest of your résumé is read correctly.'];
      if (risk) return ['risk', own ? 'Good systems read this. Simple ones may not.' : 'Parts of this could be mixed up', `${count(risk, 'detail')} ${risk === 1 ? 'goes' : 'go'} wrong when software reads straight across the page instead of following your layout.`];
      return ['ok', own ? 'Everything you wrote comes through' : 'This file reads cleanly', own ? 'Both ways of reading the file found the same details you typed.' : 'Both ways of reading the file found the same details. Check that they match your résumé.'];
    }
    function result() {
      const { own, doc, res, r } = view, [state, head, sub] = verdict();
      root.innerHTML = `<div class="imp-review"><div class="imp-left scroll">
          <div class="rb-verdict ${CLS[state]}"><span class="ci">${ICON[state]}</span><div><h4 tabindex="-1">${esc(head)}</h4><p>${esc(sub)}</p></div></div>
          ${own ? fixes(doc, res, opts.design ? opts.design() : []) : ''}
          ${r.total > r.pages ? `<p class="rb-lead">Only the first ${r.pages} of ${r.total} pages were tested.</p>` : ''}
          ${groups(doc, res, own)}
          <p class="rb-lead">This is a realistic test, not a copy of any employer’s software. Each system reads files in its own way, and many people read the PDF itself.</p>
        </div>
        <div class="imp-right"><div class="imp-right-head"><b>Text in the file</b><div class="rb-seg" role="group" aria-label="Way of reading"><button data-rb="tab" data-v="careful">Follows columns</button><button data-rb="tab" data-v="simple">Straight across</button></div></div><pre class="scroll" tabindex="0" aria-label="Text in the order it is read"></pre></div></div>
        <div class="imp-foot">${own ? '' : `<span class="rb-file">${esc(short(doc.name, 60))}</span>`}<span class="spacer"></span><button class="btn" data-rb="other">${own ? 'Test another PDF' : 'Test a different PDF'}</button>${own ? '' : `<button class="btn btn-primary" data-rb="import">${IC.upload} Improve it in CVilized</button>`}${own ? '<button class="btn btn-primary" data-rb="done">Done</button>' : ''}</div>`;
      bind(); showTab();
      root.querySelector('.rb-verdict h4').focus({ preventScroll: true });
    }
    function showTab() {
      root.querySelectorAll('[data-rb="tab"]').forEach((x) => { const on = x.dataset.v === view.tab; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
      const pre = root.querySelector('pre'); pre.textContent = view.r[view.tab].text.replace(/\t/g, '    '); pre.scrollTop = 0;
    }
    function bind() {
      root.querySelectorAll('[data-rb]').forEach((x) => x.addEventListener('click', () => {
        const a = x.dataset.rb;
        if (a === 'tab') { view.tab = x.dataset.v; showTab(); }
        if (a === 'other') drop();
        if (a === 'mine') testDoc();
        if (a === 'done') close();
        if (a === 'import') { const f = file; close(); opts.importFile(f); }
        if (a === 'safe') { opts.simplify(); testDoc(); }
        if (a === 'rename') { const s = opts.doc.data.sections.find((y) => y.id === x.dataset.id); if (s) opts.rename(s, STD_TITLE(s.type)); testDoc(); }
      }));
    }
    if (opts.doc) testDoc(); else drop();
    return close;
  }

  RF.readback = { open, digest, judge, flow };
})();
