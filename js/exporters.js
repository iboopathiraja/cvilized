/* CVilized — exporters: printing, Markdown, plain text (PDF is in pdf.js, Word in docx.js) */
(function () {
  'use strict';
  const { SECTION_TYPES, renderResume, plain, dateRange, contactItems, kw } = window.RF;

  function download(name, content, mime) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    // keep the file available: a slow disk or a "Save as" window may still be reading it
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 120000);
  }
  const fileBase = (doc) => (doc.data.basics.name || doc.name || 'resume').trim().replace(/[^\p{L}\p{M}\p{N}\- ]+/gu, '').trim().replace(/\s+/g, '_') || 'resume';

  const visibleSections = (data) => (data.sections || []).filter((s) => s.visible !== false);
  const levelWord = (sec, lv) => (SECTION_TYPES[sec.type].levelLabels ? SECTION_TYPES[sec.type].levelLabels[lv] : ['', 'Beginner', 'Basic', 'Intermediate', 'Advanced', 'Expert'][lv]) || '';

  /* ---------- Plain text ---------- */
  function toText(doc) {
    const d = doc.data, s = doc.settings, b = d.basics, L = [];
    L.push((b.name || '').toUpperCase());
    if (b.title) L.push(b.title);
    const c = contactItems(b).map((x) => x[1]);
    if (c.length) L.push(c.join(' | '));
    for (const sec of visibleSections(d)) {
      const def = SECTION_TYPES[sec.type];
      L.push('', (sec.title || def.label).toUpperCase(), '-'.repeat(Math.max(8, (sec.title || def.label).length)));
      if (def.kind === 'text') L.push(plain(sec.content));
      else if (def.kind === 'skills' || def.kind === 'tags') {
        for (const it of sec.items || []) {
          const k = kw(it.keywords);
          L.push(`• ${plain(it.title)}${k.length ? ': ' + k.join(', ') : ''}${it.level && sec.type === 'languages' ? ' (' + levelWord(sec, it.level) + ')' : ''}`);
        }
      } else {
        for (const it of sec.items || []) {
          const head = [plain(it.title), plain(it.subtitle)].filter(Boolean).join(' — ');
          const meta = [dateRange(it, s), it.location].filter(Boolean).join(' | ');
          L.push(head + (meta ? `   (${meta})` : ''));
          if (it.url) L.push(it.url);
          if (it.description) String(it.description).split(/\r?\n/).forEach((l) => { l = l.trim(); if (l) L.push(plain(l.replace(/^([-•*▪◦]|\d+[.)])\s+/, '• '))); });
          L.push('');
        }
        if (L[L.length - 1] === '') L.pop();
      }
    }
    return L.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
  }

  /* ---------- Markdown ---------- */
  function toMarkdown(doc) {
    const d = doc.data, s = doc.settings, b = d.basics, L = [];
    L.push(`# ${b.name || 'Resume'}`);
    if (b.title) L.push(`**${b.title}**`);
    const c = contactItems(b).map(([ic, v, h]) => (h && ic !== 'phone' ? `[${v}](${h})` : v));
    if (c.length) L.push('', c.join(' · '));
    for (const sec of visibleSections(d)) {
      const def = SECTION_TYPES[sec.type];
      L.push('', `## ${sec.title || def.label}`, '');
      if (def.kind === 'text') L.push(sec.content || '');
      else if (def.kind === 'skills' || def.kind === 'tags') {
        for (const it of sec.items || []) { const k = kw(it.keywords); L.push(`- **${it.title}**${k.length ? ': ' + k.join(', ') : ''}${it.level && sec.type === 'languages' ? ' — ' + levelWord(sec, it.level) : ''}`); }
      } else {
        for (const it of sec.items || []) {
          L.push(`### ${[it.title, it.subtitle].filter(Boolean).join(' — ')}`);
          const meta = [dateRange(it, s), it.location, it.url].filter(Boolean).join(' · ');
          if (meta) L.push(`*${meta}*`);
          if (it.description) L.push('', it.description.split(/\r?\n/).map((l) => l.replace(/^\s*[•▪◦]\s+/, '- ')).join('\n'));
          L.push('');
        }
      }
    }
    return L.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
  }

  /* ---------- Printing on paper (the PDF download lives in pdf.js) ---------- */
  function measurePages(doc) { return RF.renderPaged(doc.data, doc.settings).pages; }

  async function printPdf(doc, pages) {
    const root = document.getElementById('print-root');
    const style = document.getElementById('page-style');
    const p = doc.settings.paper === 'letter' ? 'letter' : 'A4';
    style.textContent = `@page { size: ${p}; margin: 0; }`;
    // lay out pages exactly as the preview does (fonts and images first, so measurements are final)
    const warm = document.createElement('div');
    warm.style.cssText = 'position:absolute;left:-10000px;top:0;visibility:hidden';
    warm.innerHTML = renderResume(doc.data, doc.settings, { pages: 1 });
    document.body.appendChild(warm);
    try { await RF.fontsReady(warm); } catch (e) { /* print with whatever is there */ }
    const imgs = [...warm.querySelectorAll('img')].filter((i) => !i.complete);
    await Promise.all(imgs.map((i) => new Promise((r) => { i.onload = i.onerror = r; })));
    warm.remove();
    const paged = RF.renderPaged(doc.data, doc.settings);
    root.innerHTML = ''; root.appendChild(paged.el);
    const prevTitle = document.title;
    document.title = fileBase(doc);
    await new Promise((r) => setTimeout(r, 120));
    const done = () => { document.title = prevTitle; root.innerHTML = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
    setTimeout(() => { if (root.innerHTML) done(); }, 60000);
  }

  window.RF = Object.assign(window.RF, { download, fileBase, toText, toMarkdown, printPdf, measurePages });
})();
