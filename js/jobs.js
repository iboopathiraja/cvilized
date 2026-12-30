/* CVilized — tailored versions and the application log.
   A tailored version is an ordinary résumé with a `baseId` pointing at the main résumé it came from.
   The log lives under its own key. When an application is marked as sent, a copy of the résumé as it
   was that day is stored with it, so later edits never change the record of what the employer has.
   Every change reads storage, edits, and writes back at once, so several tabs cannot overwrite
   each other. app.js calls RF.initJobs with the few things it needs from the page. */
(function () {
  'use strict';
  const RF = window.RF;
  const KEY = 'rf.apps.v1';
  const STATUS = { preparing: 'Preparing', applied: 'Applied', interview: 'Interviewing', offer: 'Offer', rejected: 'Rejected', closed: 'Withdrawn' };
  const SENT = ['applied', 'interview', 'offer', 'rejected']; // these mean the résumé has gone out

  /* ---------- Dates (local calendar days, YYYY-MM-DD) ---------- */
  const isDay = (v) => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);
  const dayOf = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const today = () => dayOf(Date.now());
  const asDate = (v) => { const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d); };
  const daysSince = (v) => Math.round((asDate(today()) - asDate(v)) / 86400000);
  const showDay = (v) => asDate(v).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const ago = (v) => { const n = daysSince(v); return n === 0 ? 'today' : n === 1 ? 'yesterday' : n === -1 ? 'tomorrow' : n > 0 ? `${n} days ago` : `in ${-n} days`; };

  /* ---------- Storage ---------- */
  const str = (v, max) => (v == null || typeof v === 'object' ? '' : String(v).slice(0, max || 300));
  const isId = (v) => typeof v === 'string' && /^[\w-]{1,40}$/.test(v);
  function cleanJob(a) {
    if (!a || typeof a !== 'object') return null;
    const s = a.sent && a.sent.data && typeof a.sent.data === 'object' ? a.sent : null;
    return {
      id: isId(a.id) ? a.id : RF.uid(), company: str(a.company), role: str(a.role), url: str(a.url, 2000),
      status: Object.hasOwn(STATUS, a.status) ? a.status : 'preparing', docId: isId(a.docId) ? a.docId : '',
      appliedOn: isDay(a.appliedOn) ? a.appliedOn : '', followUp: isDay(a.followUp) ? a.followUp : '',
      notes: str(a.notes, 20000), jd: str(a.jd, 60000),
      history: (Array.isArray(a.history) ? a.history : []).filter((h) => h && Object.hasOwn(STATUS, h.s) && isDay(h.on)).map((h) => ({ s: h.s, on: h.on })),
      sent: s ? { at: +s.at || Date.now(), name: str(s.name), photo: str(s.photo, 60), settings: RF.cleanSettings(s.settings), data: RF.cleanData(s.data) } : null,
      createdAt: +a.createdAt || Date.now(), updatedAt: +a.updatedAt || 0,
    };
  }
  function cleanStore(o) {
    const photos = {};
    Object.entries((o && o.photos) || {}).forEach(([k, v]) => { if (/^p[\w-]+$/.test(k) && /^data:image\//.test(v)) photos[k] = v; });
    return { items: (o && Array.isArray(o.items) ? o.items : []).map(cleanJob).filter(Boolean), photos };
  }
  function read() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { /* storage blocked */ }
    if (!raw) return { items: [], photos: {} };
    try { return cleanStore(JSON.parse(raw)); } catch (e) {
      try { localStorage.setItem(KEY + '.damaged', raw); } catch (er) { /* */ }
      return { items: [], photos: {} };
    }
  }
  /* Photos are kept once, however many sent copies use them: they are by far the largest part. */
  function write(st) {
    const used = new Set(st.items.map((a) => a.sent && a.sent.photo).filter(Boolean));
    Object.keys(st.photos).forEach((k) => { if (!used.has(k)) delete st.photos[k]; });
    localStorage.setItem(KEY, JSON.stringify({ v: 1, items: st.items, photos: st.photos }));
  }
  function photoKey(data) { let h = 5381; for (let i = 0; i < data.length; i++) h = ((h * 33) ^ data.charCodeAt(i)) >>> 0; return `p${h.toString(36)}-${data.length}`; }
  function freeze(st, a, doc) {
    const data = JSON.parse(JSON.stringify(doc.data)), photo = data.basics.photo || '';
    data.basics.photo = '';
    a.sent = { at: Date.now(), name: doc.name, photo: '', settings: JSON.parse(JSON.stringify(doc.settings)), data };
    if (photo) { a.sent.photo = photoKey(photo); st.photos[a.sent.photo] = photo; }
  }
  /* Changing the status is also what records the date and freezes the résumé. */
  function setStatus(st, a, status, doc, on) {
    if (status === a.status) return;
    const had = !!a.appliedOn;
    a.status = status;
    if (status === 'preparing') { a.appliedOn = ''; a.sent = null; } else if (SENT.includes(status) && !had) {
      a.appliedOn = on || today();
      if (doc) freeze(st, a, doc);
      if (status !== 'applied') a.history.push({ s: 'applied', on: a.appliedOn });
    }
    a.history.push({ s: status, on: status === 'applied' && !had ? a.appliedOn : today() });
  }

  /* ---------- Compare two résumés, line by line ---------- */
  function diffLines(a, b) {
    const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && a[i] === b[j]) { out.push(['=', a[i]]); i++; j++; } else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) out.push(['-', a[i++]]); else out.push(['+', b[j++]]);
    }
    return out;
  }
  const textLines = (d) => RF.toText(d).split('\n').map((l) => l.trim()).filter((l) => l && !/^-+$/.test(l));

  /* ---------- Spreadsheet ---------- */
  function toCsv(items, nameOf) {
    // a leading = + - @ would run as a formula in Excel
    const cell = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const rows = items.map((a) => [a.company, a.role, STATUS[a.status], a.appliedOn, a.followUp, a.sent ? a.sent.name : nameOf(a), a.url, a.notes, dayOf(a.createdAt)]);
    return '\ufeff' + [['Company', 'Role', 'Status', 'Applied on', 'Follow up on', 'Résumé', 'Link', 'Notes', 'Added on'], ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
  }
  function safeUrl(u) {
    u = String(u || '').trim(); if (!u) return '';
    if (!/^[a-z][a-z\d+.-]*:/i.test(u) || /^[^/]+:\d/.test(u)) u = 'https://' + u;
    try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (e) { return ''; }
  }

  function initJobs(ctx) {
    const { $, $$, IC, esc, uid, clone, toast, openModal, confirmBox, openMenu, mi } = ctx;
    const items = () => read().items;
    const docById = (id) => ctx.docs().find((d) => d.id === id);
    const jobForDoc = (d) => items().find((a) => a.docId === d.id);
    const mainOf = (d) => (d.baseId ? docById(d.baseId) : null);
    const label = (a) => [a.role, a.company].filter(Boolean).join(' at ') || 'Untitled application';
    const isDue = (a) => !!a.followUp && a.followUp <= today() && ['applied', 'interview'].includes(a.status);

    function mutate(fn) {
      const st = read(), r = fn(st);
      if (r === false) return false;
      try { write(st); return r === undefined ? true : r; } catch (e) { toast('Could not save. Browser storage is full: delete old résumés or use smaller photos.', 'alert'); return false; }
    }
    function edit(id, fn) {
      return mutate((st) => { const a = st.items.find((x) => x.id === id); if (!a) { toast('This application was deleted in another tab', 'alert'); return false; } fn(a, st); a.updatedAt = Date.now(); return a; });
    }
    const refresh = () => { if (ctx.view() === 'jobs') render(true); else ctx.refresh(); };

    function changeStatus(id, status) {
      const before = clone(read()), was = before.items.find((x) => x.id === id);
      const a = edit(id, (x, st) => setStatus(st, x, status, docById(x.docId)));
      refresh(); if (!a) return;
      const msg = !was.appliedOn && a.appliedOn ? (a.sent ? 'Logged as applied today. A copy of this résumé is saved with it.' : 'Logged as applied today') : `Moved to “${STATUS[status]}”`;
      toast(msg, 'check', { label: 'Undo', fn: () => { mutate((st) => { const i = st.items.findIndex((x) => x.id === id); if (i < 0 || st.items[i].updatedAt !== a.updatedAt) { toast('This application has changed since, so it was left as it is', 'alert'); return false; } st.items[i] = was; Object.assign(st.photos, before.photos); }); refresh(); } });
    }

    /* ---------- Tailor a résumé for a job ---------- */
    function tailor(src) {
      const all = ctx.docs(); if (!all.length) { location.hash = '#/templates'; return; }
      const mains = all.filter((d) => !d.baseId), pick = src || (mains[0] || all[0]);
      const list = src ? '' : `<div class="field"><label for="jt-src">Start from</label><select class="select" id="jt-src">${all.map((d) => `<option value="${esc(d.id)}" ${d === pick ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></div>`;
      openModal({
        title: 'Tailor for a job', keep: true,
        body: `<p>${src ? `Makes a separate copy of “${esc(src.name)}” to adjust for this job.` : 'Makes a separate copy to adjust for this job.'} The original stays as it is.</p>
          <form class="jform" id="jt-form">${list}
          <div class="grid2"><div class="field"><label for="jt-co">Company</label><input class="input" id="jt-co" maxlength="300" autocomplete="off" required></div><div class="field"><label for="jt-role">Job title</label><input class="input" id="jt-role" maxlength="300" autocomplete="off"></div></div>
          <div class="field"><label for="jt-url">Link to the job post</label><input class="input" id="jt-url" maxlength="2000" inputmode="url" autocomplete="off" placeholder="Optional"></div>
          <div class="field"><label for="jt-jd">Job description</label><textarea class="textarea" id="jt-jd" rows="6" placeholder="Paste it to see which skills your résumé doesn't mention. Job posts are often taken down, so this also keeps a copy.">${esc(src ? src.jd || '' : '')}</textarea></div></form>`,
        foot: `<button class="btn" data-close>Cancel</button><button class="btn btn-primary" type="submit" form="jt-form">Create tailored copy</button>`,
        onMount: (bg, close) => {
          $('#jt-co', bg).focus();
          $('#jt-form', bg).addEventListener('submit', (e) => {
            e.preventDefault();
            const v = (id) => $(id, bg).value.trim(), company = v('#jt-co'), role = v('#jt-role');
            if (!company) { $('#jt-co', bg).focus(); return; }
            const from = src || docById($('#jt-src', bg).value) || pick, now = Date.now();
            const d = Object.assign(clone(from), { id: uid(), name: [company, role].filter(Boolean).join(' – '), jd: v('#jt-jd'), baseId: from.baseId || from.id, createdAt: now, updatedAt: now });
            if (!ctx.addDoc(d)) return; // storage full: say so and keep the form open
            mutate((st) => { st.items.push(cleanJob({ id: uid(), company, role, url: v('#jt-url'), jd: d.jd, status: 'preparing', docId: d.id, createdAt: now, updatedAt: now })); });
            close(); ctx.openDoc(d, d.jd.length > 30 ? 'analyze' : 'content');
            toast('Tailored copy created. Your original is unchanged.');
          });
        },
      });
    }

    /* Shown at the top of the editor panel for tailored versions. */
    function strip(d) {
      if (!d.baseId) return '';
      const a = jobForDoc(d), main = mainOf(d);
      const cmp = main ? `<button class="btn btn-sm" data-act="job-compare">Compare with main</button>` : '';
      if (!a) return `<div class="jstrip"><div><b>Tailored version</b><small>${main ? `Copied from “${esc(main.name)}”` : 'Its main résumé was deleted'}. Not in your application log.</small></div><div class="jstrip-b"><button class="btn btn-sm" data-act="job-add">Log an application</button>${cmp}</div></div>`;
      const edited = a.sent && changedSince(a, d);
      const line = a.appliedOn ? `${STATUS[a.status]} · Sent ${showDay(a.appliedOn)}` : STATUS[a.status];
      return `<div class="jstrip"><div><b>${esc(label(a))}</b><small>${line}${edited ? '. You have edited this since. Your log still holds the copy you sent.' : ''}</small></div>
        <div class="jstrip-b">${a.status === 'preparing' ? `<button class="btn btn-sm btn-primary" data-act="job-applied" data-id="${a.id}">I applied</button>` : ''}<button class="btn btn-sm" data-act="job-edit" data-id="${a.id}">Details</button>${cmp}</div></div>`;
    }
    const changedSince = (a, d) => RF.toText(d) !== RF.toText(a.sent) || JSON.stringify(RF.cleanSettings(clone(d.settings))) !== JSON.stringify(RF.cleanSettings(clone(a.sent.settings)));

    const CONTACT = ['email', 'phone', 'location', 'website', 'linkedin', 'github'];
    function compare(d) {
      const main = mainOf(d); if (!main) return;
      const rows = diffLines(textLines(main), textLines(d)), changed = rows.some((r) => r[0] !== '=');
      const contact = CONTACT.some((k) => (main.data.basics[k] || '') !== (d.data.basics[k] || ''));
      let html = '', skip = 0;
      const flush = () => { if (skip) html += `<li class="same">${skip} unchanged line${skip > 1 ? 's' : ''}</li>`; skip = 0; };
      rows.forEach(([k, t]) => { if (k === '=') { skip++; return; } flush(); html += `<li class="${k === '-' ? 'del' : 'add'}"><span class="vh">${k === '-' ? 'Only in main:' : 'Only in this version:'}</span>${esc(t)}</li>`; });
      flush();
      openModal({
        title: 'Compare with main', cls: 'choices',
        body: changed ? `<p class="jd-key"><span class="del">Only in “${esc(main.name)}”</span> <span class="add">Only in this version</span></p><ul class="jdiff">${html}</ul>` : `<p>The wording is the same as “${esc(main.name)}”.</p>`,
        foot: `${contact ? '<button class="btn" data-contact>Use contact details from main</button>' : ''}<button class="btn btn-primary" data-close>Done</button>`,
        onMount: (bg, close) => { const b = $('[data-contact]', bg); if (b) b.addEventListener('click', () => { CONTACT.forEach((k) => { d.data.basics[k] = main.data.basics[k] || ''; }); close(); ctx.docEdited(); toast('Contact details updated. Ctrl+Z to undo.'); }); },
      });
    }

    /* ---------- Add / edit an application ---------- */
    function form(a, preset) {
      const isNew = !a; a = a || cleanJob(Object.assign({ status: 'applied', appliedOn: today() }, preset));
      const linked = docById(a.docId), docs = ctx.docs(), url = safeUrl(a.url);
      const jd = linked && linked.jd ? linked.jd : a.jd;
      const opts = `<option value="">None</option>${!linked && a.docId ? `<option value="${esc(a.docId)}" selected>${a.sent ? esc(a.sent.name) + ' (deleted)' : 'Deleted résumé'}</option>` : ''}${docs.map((d) => `<option value="${esc(d.id)}" ${d.id === a.docId ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}`;
      const sent = a.sent ? `<div class="jsent"><div><b>Copy of what you sent</b><small>“${esc(a.sent.name)}”, saved ${showDay(dayOf(a.sent.at))}</small></div><div class="jstrip-b"><button type="button" class="btn btn-sm" data-sent>View</button>${linked && changedSince(a, linked) ? '<button type="button" class="btn btn-sm" data-refreeze>Replace with current</button>' : ''}</div></div>` : '';
      const hist = a.history.length ? `<div class="jhist"><b>History</b>${a.history.map((h) => `<span>${STATUS[h.s]} <small>${showDay(h.on)}</small></span>`).join('')}</div>` : '';
      openModal({
        title: isNew ? 'Add an application' : 'Application details', keep: true, cls: 'choices',
        body: `<form class="jform" id="ja-form">
          <div class="grid2"><div class="field"><label for="ja-co">Company</label><input class="input" id="ja-co" maxlength="300" autocomplete="off" required value="${esc(a.company)}"></div><div class="field"><label for="ja-role">Job title</label><input class="input" id="ja-role" maxlength="300" autocomplete="off" value="${esc(a.role)}"></div>
          <div class="field"><label for="ja-st">Status</label><select class="select" id="ja-st">${Object.entries(STATUS).map(([k, l]) => `<option value="${k}" ${k === a.status ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          <div class="field"><label for="ja-doc">Résumé used</label><select class="select" id="ja-doc">${opts}</select></div>
          <div class="field" data-when><label for="ja-on">Applied on</label><input class="input" type="date" id="ja-on" value="${a.appliedOn}"></div>
          <div class="field"><label for="ja-fu">Follow up on</label><input class="input" type="date" id="ja-fu" value="${a.followUp}"></div></div>
          ${sent}
          <div class="field"><label for="ja-url"><span>Link to the job post</span>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open</a>` : ''}</label><input class="input" id="ja-url" maxlength="2000" inputmode="url" autocomplete="off" value="${esc(a.url)}"></div>
          <div class="field"><label for="ja-notes">Notes</label><textarea class="textarea" id="ja-notes" rows="3" maxlength="20000" placeholder="Who you spoke to, salary discussed, what to prepare…">${esc(a.notes)}</textarea></div>
          <details class="jjd" ${jd ? '' : 'open'}><summary>Job description</summary><textarea class="textarea" aria-label="Job description" id="ja-jd" rows="7" maxlength="60000" placeholder="Paste it here to keep a copy">${esc(jd)}</textarea></details>
          ${hist}</form>`,
        foot: `${isNew ? '' : '<button class="btn btn-danger" data-del style="margin-right:auto">Delete</button>'}<button class="btn" data-close>Cancel</button><button class="btn btn-primary" type="submit" form="ja-form">Save</button>`,
        onMount: (bg, close) => {
          const q = (s) => $(s, bg), when = q('[data-when]'), st = q('#ja-st');
          const sync = () => { const out = SENT.includes(st.value) || (st.value === 'closed' && a.appliedOn); when.hidden = !out; if (SENT.includes(st.value) && !q('#ja-on').value) q('#ja-on').value = today(); };
          st.addEventListener('change', sync); sync();
          if (isNew) q('#ja-co').focus();
          const vs = q('[data-sent]'); if (vs) vs.addEventListener('click', () => viewSent(a.id));
          const rf = q('[data-refreeze]'); if (rf) rf.addEventListener('click', async () => {
            if (!(await confirmBox('Replace the saved copy?', 'The copy of what you sent will be replaced by the résumé as it is now. Do this only if the employer has the newer version.', 'Replace'))) return;
            if (edit(a.id, (x, s) => freeze(s, x, docById(x.docId)))) { close(); refresh(); toast('Saved copy replaced'); }
          });
          const del = q('[data-del]'); if (del) del.addEventListener('click', async () => { if (await remove(a)) close(); });
          q('#ja-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const v = (s) => q(s).value.trim(); if (!v('#ja-co')) { q('#ja-co').focus(); return; }
            const on = isDay(v('#ja-on')) ? v('#ja-on') : '', docId = q('#ja-doc').value, doc = docById(docId);
            const fill = (x, s) => {
              const otherDoc = x.docId !== docId;
              Object.assign(x, { company: v('#ja-co'), role: v('#ja-role'), url: v('#ja-url'), notes: v('#ja-notes'), jd: v('#ja-jd'), followUp: isDay(v('#ja-fu')) ? v('#ja-fu') : '', docId });
              setStatus(s, x, st.value, doc, on);
              if (x.appliedOn && on && on !== x.appliedOn) { x.history.forEach((h) => { if (h.s === 'applied' && h.on === x.appliedOn) h.on = on; }); x.appliedOn = on; }
              if (otherDoc && x.appliedOn) { if (doc) freeze(s, x, doc); else x.sent = null; }
              if (x.appliedOn && !x.sent && doc) freeze(s, x, doc);
            };
            const ok = isNew
              ? mutate((s) => { const x = cleanJob({ id: a.id, status: 'preparing', createdAt: Date.now(), updatedAt: Date.now() }); fill(x, s); s.items.push(x); })
              : edit(a.id, fill);
            if (!ok) return;
            if (doc && doc.baseId && (doc.jd || '') !== v('#ja-jd')) { doc.jd = v('#ja-jd'); doc.updatedAt = Date.now(); ctx.saveDocs(); }
            close(); refresh(); toast(isNew ? 'Application added' : 'Saved');
          });
        },
      });
    }
    async function remove(a) {
      const keeps = docById(a.docId) ? ' Your résumé itself is not deleted.' : '';
      if (!(await confirmBox('Delete this application?', `“${esc(label(a))}” will be removed from your log${a.sent ? ', with its copy of the résumé you sent' : ''}.${keeps} This can't be undone.`, 'Delete', true))) return false;
      mutate((st) => { st.items = st.items.filter((x) => x.id !== a.id); }); refresh(); toast('Application deleted'); return true;
    }

    /* ---------- The copy that was sent ---------- */
    function sentDoc(a, photos) {
      const s = clone(a.sent); s.data.basics.photo = (s.photo && photos[s.photo]) || '';
      return { name: s.name, settings: s.settings, data: s.data };
    }
    function viewSent(id) {
      const st = read(), a = st.items.find((x) => x.id === id); if (!a || !a.sent) return;
      const d = sentDoc(a, st.photos);
      openModal({
        title: 'What you sent', cls: 'choices',
        body: `<p>“${esc(d.name)}” as it was on ${showDay(dayOf(a.sent.at))}${a.company ? `, for ${esc(a.company)}` : ''}.</p><div class="jpage"><div inert></div></div>`,
        foot: `<button class="btn" data-new>Make a new résumé from it</button><button class="btn btn-primary" data-pdf>Download PDF</button>`,
        onMount: (bg, close) => {
          const hold = $('.jpage', bg), inner = hold.firstElementChild, pg = RF.renderPaged(d.data, d.settings);
          inner.appendChild(pg.el);
          const k = hold.clientWidth / pg.el.offsetWidth; inner.style.transform = `scale(${k})`; hold.style.height = pg.el.offsetHeight * k + 'px';
          $('[data-pdf]', bg).addEventListener('click', () => ctx.downloadPdf(d));
          $('[data-new]', bg).addEventListener('click', () => {
            const now = Date.now(), n = { id: uid(), name: d.name + ' (sent copy)', createdAt: now, updatedAt: now, settings: d.settings, data: d.data, jd: '' };
            if (!ctx.addDoc(n)) return;
            close(); ctx.openDoc(n, 'content');
          });
        },
      });
    }

    /* ---------- Log page ---------- */
    let filter = 'all', query = '';
    const FILTERS = [['all', 'All', () => true], ['due', 'Follow up', isDue], ...Object.entries(STATUS).map(([k, l]) => [k, l, (a) => a.status === k])];
    function row(a) {
      const doc = docById(a.docId), url = safeUrl(a.url), due = isDue(a);
      const when = a.appliedOn ? `<span>${showDay(a.appliedOn)}</span><small>${ago(a.appliedOn)}</small>` : '<small>Not sent yet</small>';
      const res = a.sent ? `<button type="button" class="jlink" data-act="job-sent" data-id="${a.id}">Copy you sent</button>` : '';
      const ver = doc ? `<a class="jlink" href="#/edit/${esc(doc.id)}">${esc(doc.name)}</a>` : '';
      const fu = a.followUp && ['applied', 'interview'].includes(a.status) ? `<div class="jfu ${due ? 'due' : ''}">Follow up ${daysSince(a.followUp) > 0 ? `was due ${ago(a.followUp)}` : ago(a.followUp)} <button type="button" class="jlink" data-act="job-done" data-id="${a.id}">Done</button></div>` : '';
      return `<li class="jrow" data-job="${a.id}"><div class="j-who"><button type="button" class="j-name" data-act="job-edit" data-id="${a.id}">${esc(a.company || 'No company')}</button><span>${esc(a.role)}${url ? `${a.role ? ' · ' : ''}<a class="jlink" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Job post</a>` : ''}</span>${fu}</div>
        <div class="j-st"><select class="select s-${a.status}" data-job-status="${a.id}" aria-label="Status of ${esc(label(a))}">${Object.entries(STATUS).map(([k, l]) => `<option value="${k}" ${k === a.status ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="j-when">${when}</div><div class="j-res">${ver}${res}${!ver && !res ? '<small>No résumé linked</small>' : ''}</div>
        <button type="button" class="icon-btn sm" data-act="job-menu" data-id="${a.id}" aria-label="More options for ${esc(label(a))}">${IC.more}</button></li>`;
    }
    function listHtml(all) {
      const q = query.trim().toLowerCase(), test = (FILTERS.find((f) => f[0] === filter) || FILTERS[0])[2];
      const list = all.filter((a) => test(a) && (!q || [a.company, a.role, a.notes].join(' ').toLowerCase().includes(q)))
        .sort((x, y) => (isDue(y) - isDue(x)) || (y.appliedOn || dayOf(y.createdAt)).localeCompare(x.appliedOn || dayOf(x.createdAt)) || y.createdAt - x.createdAt);
      if (!list.length) return `<p class="jnone">${q ? `Nothing matches “${esc(query.trim())}”.` : 'No applications here.'}</p>`;
      return `<div class="jhead" aria-hidden="true"><span>Company</span><span>Status</span><span>Applied</span><span>Résumé</span><span></span></div><ul class="jlist">${list.map(row).join('')}</ul>`;
    }
    function chipsHtml(all) {
      return FILTERS.map(([k, l, f]) => [k, l, all.filter(f).length]).filter(([k, , n]) => k === 'all' || n || k === filter).map(([k, l, n]) => `<button type="button" class="chip ${k === filter ? 'active' : ''}" aria-pressed="${k === filter}" data-jfilter="${k}">${l}<span class="count">${n}</span></button>`).join('');
    }
    function summary(all) {
      const sent = all.filter((a) => a.appliedOn), iv = sent.filter((a) => a.history.some((h) => h.s === 'interview' || h.s === 'offer')).length;
      if (!sent.length) return 'Nothing sent yet.';
      return `${sent.length} sent. ${iv ? `${iv} led to an interview or offer.` : 'No interviews logged yet.'}`;
    }
    function render(keep) {
      const all = items(), y = scrollY, act = document.activeElement, focus = keep && act && act.dataset ? (act.dataset.jobStatus ? `[data-job-status="${act.dataset.jobStatus}"]` : act.dataset.jfilter ? `[data-jfilter="${act.dataset.jfilter}"]` : '') : '';
      if (!keep) { filter = 'all'; query = ''; }
      document.title = 'Applications — CVilized';
      const has = ctx.docs().length > 0;
      const empty = `<div class="jempty"><h2>Keep track of every job you apply to</h2><ol><li><b>Tailor</b> a copy of your résumé for the job. Your original stays as it is.</li><li><b>Send it</b>, then press “I applied”. The date and the exact résumé are saved here.</li><li><b>Look back</b> when they call, to see what you told them.</li></ol>
        <div class="jstrip-b">${has ? '<button class="btn btn-primary" data-act="job-tailor">Tailor a résumé</button>' : '<a class="btn btn-primary" href="#/templates">Create a résumé first</a>'}<button class="btn" data-act="job-add">Add one you already sent</button></div></div>`;
      ctx.mount(`${ctx.nav('jobs')}<div class="wrap jobs"><header class="jtop"><div><h1>Applications</h1><p>${all.length ? summary(all) : 'What you sent, where and when. Saved only in this browser.'}</p></div>
        <div class="jstrip-b">${all.length ? `<button class="btn btn-primary" data-act="${has ? 'job-tailor' : 'job-add'}">${IC.plus} ${has ? 'Tailor for a job' : 'Add application'}</button>${has ? '<button class="btn" data-act="job-add">Add one already sent</button>' : ''}` : ''}<button class="icon-btn" data-act="job-tools" aria-label="Export and backup">${IC.more}</button></div></header>
        ${all.length ? `<div class="jtools"><div class="chips" id="jchips">${chipsHtml(all)}</div><input class="input" id="jsearch" type="search" placeholder="Search company, role or notes" aria-label="Search applications" value="${esc(query)}"></div><div id="jbody">${listHtml(all)}</div>` : empty}</div>`, !!keep);
      window.scrollTo(0, keep ? y : 0);
      if (focus && $(focus)) $(focus).focus({ preventScroll: true });
    }
    const paint = () => { const all = items(); $('#jchips').innerHTML = chipsHtml(all); $('#jbody').innerHTML = listHtml(all); };
    document.addEventListener('input', (e) => { if (e.target.id === 'jsearch') { query = e.target.value; paint(); } });
    document.addEventListener('change', (e) => { const id = e.target.dataset && e.target.dataset.jobStatus; if (id) changeStatus(id, e.target.value); });
    document.addEventListener('click', (e) => { const c = e.target.closest('[data-jfilter]'); if (c) { filter = c.dataset.jfilter; paint(); const n = $(`[data-jfilter="${filter}"]`); if (n) n.focus({ preventScroll: true }); } });
    window.addEventListener('storage', (e) => {
      if (e.key !== KEY && e.key !== null) return;
      if (ctx.modalOpen()) return;
      if (ctx.view() === 'jobs') { if (document.activeElement.id !== 'jsearch') render(true); else paint(); } else if (ctx.view() === 'editor') ctx.refreshStrip();
    });

    /* ---------- Backup of everything ---------- */
    function backup() {
      const st = read();
      RF.download(`CVilized-backup-${today()}.json`, JSON.stringify({ app: 'CVilized', kind: 'full-backup', version: 2, exportedAt: new Date().toISOString(), docs: ctx.docs(), applications: { items: st.items, photos: st.photos } }), 'application/json');
      toast('Backup downloaded');
    }
    /* Merges: nothing already here is removed, and the newer version of each entry wins. */
    function restore(o) {
      const inc = cleanStore(o.applications); let n = 0;
      const ok = mutate((st) => {
        inc.items.forEach((a) => { const i = st.items.findIndex((x) => x.id === a.id); if (i < 0) { st.items.push(a); n++; } else if (a.updatedAt > st.items[i].updatedAt) { st.items[i] = a; n++; } });
        st.photos = Object.assign({}, inc.photos, st.photos);
      });
      return ok === false ? -1 : n;
    }

    function act(name, el) {
      const id = el.dataset.id, a = id && items().find((x) => x.id === id), d = ctx.doc();
      if (id && !a) { toast('This application was deleted in another tab', 'alert'); return refresh(); }
      switch (name) {
        case 'job-tailor': return tailor(ctx.view() === 'editor' ? d : null);
        case 'job-add': return form(null, ctx.view() === 'editor' && d ? { docId: d.id, jd: d.jd } : {});
        case 'job-edit': return form(a);
        case 'job-applied': return changeStatus(id, 'applied');
        case 'job-compare': return compare(d);
        case 'job-sent': return viewSent(id);
        case 'job-done': edit(id, (x) => { x.followUp = ''; }); refresh(); return toast('Follow-up cleared');
        case 'job-menu': return openMenu(el, mi('edit', 'edit', 'Details') + (docById(a.docId) ? mi('open', 'file', 'Open résumé') : '') + (a.sent ? mi('sent', 'eye', 'View what you sent') : '') + '<hr>' + mi('del', 'trash', 'Delete', '', 'danger'), (v) => {
          if (v === 'edit') form(a); if (v === 'open') location.hash = '#/edit/' + a.docId; if (v === 'sent') viewSent(id); if (v === 'del') remove(a);
        });
        case 'job-tools': return openMenu(el, (items().length ? mi('csv', 'grid', 'Export as spreadsheet', 'CSV, opens in Excel or Google Sheets') : '') + mi('backup', 'download', 'Back up everything', 'All résumés and applications in one file') + mi('restore', 'upload', 'Restore a backup'), (v) => {
          if (v === 'csv') { RF.download(`Applications-${today()}.csv`, toCsv(items(), (x) => (docById(x.docId) || {}).name || ''), 'text/csv;charset=utf-8'); toast('Spreadsheet downloaded'); }
          if (v === 'backup') backup(); if (v === 'restore') ctx.restoreFile();
        });
      }
    }
    /* After a PDF download of a version that is still being prepared. */
    function afterDownload(d) {
      const a = d.id && d.baseId && jobForDoc(d);
      return a && a.status === 'preparing' ? { label: 'I applied', fn: () => changeStatus(a.id, 'applied') } : null;
    }
    return { render, act, tailor, strip, restore, backup, afterDownload, jobForDoc, mainOf, count: () => items().length, due: () => items().filter(isDue).length };
  }

  window.RF = Object.assign(window.RF, { initJobs, jobsCsv: toCsv, diffLines });
})();
