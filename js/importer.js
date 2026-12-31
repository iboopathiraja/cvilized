/* CVilized — import an existing résumé (PDF, DOCX, TXT, MD, RTF, images/scans via OCR).
   Everything runs on the user's device using free open-source libraries loaded on demand:
   pdf.js (Mozilla), JSZip, Tesseract.js. No servers, no paid APIs. */
(function () {
  'use strict';
  const RF = window.RF;
  const P = window.RFParser;
  const { ICONS: IC, SECTION_TYPES, esc } = RF;

  const LIBS = {
    pdf: { url: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', global: 'pdfjsLib', worker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js' },
    zip: { url: 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', global: 'JSZip' },
    ocr: { url: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js', global: 'Tesseract' },
    pdfout: { url: 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js', global: 'PDFLib' },
    fontkit: { url: 'https://cdn.jsdelivr.net/npm/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js', global: 'fontkit' },
  };
  const loading = {};
  function loadLib(key) {
    const lib = LIBS[key];
    if (window[lib.global]) return Promise.resolve(window[lib.global]);
    if (loading[key]) return loading[key];
    loading[key] = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = lib.url; s.async = true; s.crossOrigin = 'anonymous';
      const to = setTimeout(() => { delete loading[key]; rej(new Error('timeout')); }, 30000);
      s.onload = () => { clearTimeout(to); const g = window[lib.global]; if (!g) return rej(new Error('missing')); if (key === 'pdf') g.GlobalWorkerOptions.workerSrc = lib.worker; res(g); };
      s.onerror = () => { clearTimeout(to); delete loading[key]; rej(new Error('network')); };
      document.head.appendChild(s);
    });
    return loading[key];
  }
  class ImportError extends Error { constructor(msg, code) { super(msg); this.code = code; } }

  /* ---------------- PDF ---------------- */
  const bare = (t) => String(t).toLowerCase().replace(/&/g, 'and').replace(/[^a-z]/g, '');
  const DATED = /\b(?:19|20)\d{2}\b|['’]\d{2}\b/;
  const HEADINGS = new Set(Object.values(P.DICT_SRC).flat().map(bare));
  function groupLines(items, page) {
    items.sort((a, b) => a.y - b.y || a.x - b.x);
    const rows = [];
    for (const it of items) {
      const r = rows[rows.length - 1];
      if (r && Math.abs(it.y - r.y) <= Math.max(2, Math.min(it.h, r.h) * 0.5)) { r.items.push(it); r.h = Math.max(r.h, it.h); }
      else rows.push({ y: it.y, h: it.h, items: [it] });
    }
    return rows.map((r) => {
      r.items.sort((a, b) => a.x - b.x);
      let text = '', prev = null, textX = null;
      for (const it of r.items) {
        if (prev) {
          const gap = it.x - (prev.x + prev.w);
          const sz = Math.max(4, Math.min(it.h, prev.h));
          if (gap > sz * 1.0) text += '\t';
          else if ((gap > sz * 0.18 || (prev.sp && gap > -sz * 0.1)) && !/\s$/.test(text) && !/^\s/.test(it.str)) text += ' ';
        }
        text += it.str;
        if (textX == null && !/^\s*[•●▪■◦○►➢✓\-–*·\uf0b7\uf0a7]\s*$/.test(it.str) && it.str.trim()) textX = it.x;
        prev = it;
      }
      const sizes = r.items.filter((i) => i.str.trim().length > 1).map((i) => i.h);
      const last = r.items[r.items.length - 1];
      return { text, size: sizes.length ? Math.max(...sizes) : r.h, x: r.items[0].x, textX, right: last.x + last.w, y: r.y, page };
    });
  }
  function withColumn(lines) {
    if (!lines.length) return lines;
    const colR = Math.max(...lines.map((l) => l.right)), colL = Math.min(...lines.map((l) => l.x));
    lines.forEach((l) => { l.colR = colR; l.colL = colL; });
    return lines;
  }
  function pageLines(items, width, page, height) {
    const its = items.filter((i) => i.str && i.str.trim());
    if (!its.length) return [];
    // look for a vertical gutter → two-column layout
    const W = Math.ceil(width);
    const cov = new Uint16Array(W + 2);
    for (const i of its) for (let x = Math.max(0, Math.floor(i.x)); x <= Math.min(W, Math.ceil(i.x + i.w)); x++) cov[x]++;
    const thr = Math.max(1, Math.round(its.length * 0.012));
    let best = null, run = null;
    for (let x = Math.floor(W * 0.18); x <= Math.ceil(W * 0.82); x++) {
      if (cov[x] <= thr) { if (!run) run = { a: x, b: x }; else run.b = x; }
      else if (run) { if (!best || run.b - run.a > best.b - best.a) best = run; run = null; }
    }
    if (run && (!best || run.b - run.a > best.b - best.a)) best = run;
    let cols = null;
    if (best && best.b - best.a >= 9) {
      const g = (best.a + best.b) / 2;
      const L = its.filter((i) => i.x + i.w <= g), R = its.filter((i) => i.x >= g);
      // a short sidebar holds few words, but unlike a column of dates it has headings of its own
      const side = (a) => a.length > its.length * 0.12 || (a.length >= 6 && a.length > its.length * 0.03 && groupLines(a.slice(), page).some((l) => HEADINGS.has(bare(l.text))));
      // dates and places lined up at the right belong to the jobs beside them, however few words the page has
      const dateCol = (a) => { const ls = groupLines(a.slice(), page); return ls.filter((l) => DATED.test(l.text)).length >= ls.length * 0.3 && !ls.some((l) => HEADINGS.has(bare(l.text))); };
      if (side(L) && side(R) && !dateCol(R)) cols = { g, L, R, F: its.filter((i) => i.x < g && i.x + i.w > g) };
    }
    if (!cols) return withColumn(groupLines(its, page));
    // a full-width header: rows near the top that contain gutter-crossing items
    const topF = cols.F.filter((i) => i.y < (height || 842) * 0.35);
    const hdrBottom = topF.length ? Math.max(...topF.map((i) => i.y + i.h)) + 2 : -1;
    const inHdr = (i) => i.y + i.h * 0.5 <= hdrBottom;
    const hdr = its.filter(inHdr);
    cols.L = cols.L.filter((i) => !inHdr(i)); cols.R = cols.R.filter((i) => !inHdr(i));
    const fTop = hdr, fRest = cols.F.filter((i) => !inHdr(i));
    if (!cols.L.length || !cols.R.length) return withColumn(groupLines(its, page));
    // full-width header, then the column that starts higher on the page (usually the one with the name) … then the other
    // read the column holding the biggest text (usually the name) first, else the one starting higher
    const big = (arr) => Math.max(...arr.map((i) => i.h));
    const lTop = Math.min(...cols.L.map((i) => i.y)), rTop = Math.min(...cols.R.map((i) => i.y));
    let first = lTop <= rTop ? cols.L : cols.R;
    if (Math.abs(big(cols.L) - big(cols.R)) > 2) first = big(cols.L) > big(cols.R) ? cols.L : cols.R;
    const second = first === cols.L ? cols.R : cols.L;
    return [...withColumn(groupLines(fTop, page)), ...withColumn(groupLines(first, page)), ...withColumn(groupLines(second, page)), ...withColumn(groupLines(fRest, page))];
  }
  async function readPdf(file, progress) {
    const pdfjs = await loadLib('pdf').catch(() => { throw new ImportError('Could not load the PDF reader. Check your internet connection, or paste your résumé text instead.', 'lib'); });
    const buf = await file.arrayBuffer();
    let doc;
    try { doc = await pdfjs.getDocument({ data: buf, isEvalSupported: false }).promise; }
    catch (e) {
      if (e && e.name === 'PasswordException') throw new ImportError('This PDF is password-protected. Remove the password and try again.', 'pw');
      throw new ImportError('This file could not be read as a PDF.', 'bad');
    }
    const lines = [], simple = []; // simple: every row read straight across the page, ignoring columns
    let chars = 0;
    const pages = Math.min(doc.numPages, 8);
    for (let p = 1; p <= pages; p++) {
      progress(`Reading page ${p} of ${pages}…`, p / pages);
      const page = await doc.getPage(p);
      const vp = page.getViewport({ scale: 1 });
      const tc = await page.getTextContent();
      const items = [];
      tc.items.filter((i) => 'str' in i).forEach((i) => {
        // a space written in the file separates words even where the gap is narrow
        if (!i.str.trim()) { if (i.str && items.length) items[items.length - 1].sp = true; return; }
        const t = i.transform; const h = Math.hypot(t[2], t[3]) || i.height || 10;
        chars += i.str.trim().length;
        items.push({ str: i.str, x: t[4], y: vp.height - t[5] - h * 0.8, w: i.width, h });
      });
      simple.push(...withColumn(groupLines(items.slice(), p)));
      lines.push(...pageLines(items, vp.width, p, vp.height));
    }
    return { lines, simple, chars, doc, pages, total: doc.numPages };
  }
  async function ocrPdf(doc, progress) {
    const T = await loadLib('ocr').catch(() => { throw new ImportError('Could not load the text recognition engine. Check your internet connection.', 'lib'); });
    const worker = await T.createWorker('eng', 1, { logger: (m) => { if (m.status === 'recognizing text') progress(`Recognizing text… ${Math.round(m.progress * 100)}%`, m.progress); } });
    const lines = [];
    try {
      const pages = Math.min(doc.numPages, 4);
      for (let p = 1; p <= pages; p++) {
        progress(`Scanning page ${p} of ${pages}…`, 0);
        const page = await doc.getPage(p);
        const vp = page.getViewport({ scale: 2.2 });
        const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
        await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        lines.push(...ocrLines((await worker.recognize(c)).data, p));
      }
    } finally { await worker.terminate(); }
    return lines;
  }
  async function ocrImage(file, progress) {
    const T = await loadLib('ocr').catch(() => { throw new ImportError('Could not load the text recognition engine. Check your internet connection.', 'lib'); });
    progress('Preparing text recognition (first run downloads ~10 MB)…', 0);
    const worker = await T.createWorker('eng', 1, { logger: (m) => { if (m.status === 'recognizing text') progress(`Recognizing text… ${Math.round(m.progress * 100)}%`, m.progress); } });
    let src = file;
    try {
      const bmp = await createImageBitmap(file);
      const scale = bmp.width < 1800 ? Math.min(3, 2000 / bmp.width) : 1;
      if (scale > 1.05) { const c = document.createElement('canvas'); c.width = bmp.width * scale; c.height = bmp.height * scale; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, c.width, c.height); src = c; }
    } catch (e) { /* use original */ }
    try { return ocrLines((await worker.recognize(src)).data, 1); } finally { await worker.terminate(); }
  }
  function ocrLines(data, page) {
    const ls = data.lines || (data.blocks || []).flatMap((b) => (b.paragraphs || []).flatMap((p) => p.lines || []));
    if (ls && ls.length) return ls.filter((l) => l.confidence == null || l.confidence > 15).map((l) => ({ text: l.text.replace(/\n/g, ' ').replace(/(^|\s)[«»®©°¢§¤]\s/g, '$1• ').replace(/\s[«»®©°¢§¤•·*](?=\s)/g, ' •'), size: l.bbox ? (l.bbox.y1 - l.bbox.y0) * 0.75 : 0, x: l.bbox ? l.bbox.x0 / 2.2 : null, page }));
    return P.textToLines(data.text || '');
  }

  /* ---------------- DOCX ---------------- */
  async function readDocx(file, progress) {
    const JSZip = await loadLib('zip').catch(() => { throw new ImportError('Could not load the Word reader. Check your internet connection, or paste your résumé text instead.', 'lib'); });
    progress('Opening document…', 0.2);
    let zip;
    try { zip = await JSZip.loadAsync(await file.arrayBuffer()); } catch (e) { throw new ImportError('This file is not a valid .docx document. If it is an old .doc file, save it as .docx or PDF first.', 'bad'); }
    const norm = (n) => n.replace(/\\/g, '/').toLowerCase();
    const fileOf = (p) => zip.file(p) || Object.values(zip.files).find((f) => norm(f.name) === p.toLowerCase()) || null;
    const docXml = fileOf('word/document.xml');
    if (!docXml) throw new ImportError('This .docx has no document body.', 'bad');
    const parser = new DOMParser();
    const styles = {};
    const st = fileOf('word/styles.xml');
    if (st) {
      const sd = parser.parseFromString(await st.async('string'), 'application/xml');
      for (const s of sd.getElementsByTagName('w:style')) {
        const id = s.getAttribute('w:styleId'); const n = s.getElementsByTagName('w:name')[0];
        const sz = s.getElementsByTagName('w:sz')[0];
        styles[id] = { name: n ? n.getAttribute('w:val') : id, size: sz ? +sz.getAttribute('w:val') / 2 : 0, numbered: s.getElementsByTagName('w:numPr').length > 0, bold: s.getElementsByTagName('w:b').length > 0 };
      }
    }
    progress('Reading text…', 0.6);
    const out = [];
    const parts = Object.keys(zip.files).filter((n) => /^word\/header\d*\.xml$/.test(norm(n))).sort();
    parts.push('word/document.xml');
    for (const name of parts) {
      const xml = parser.parseFromString(await (zip.file(name) || fileOf(name)).async('string'), 'application/xml');
      for (const p of xml.getElementsByTagName('w:p')) {
        let skip = false;
        for (let a = p.parentNode; a; a = a.parentNode) if (a.nodeName === 'mc:Fallback') { skip = true; break; }
        if (skip) continue;
        const pPr = p.getElementsByTagName('w:pPr')[0];
        const styleEl = pPr && pPr.getElementsByTagName('w:pStyle')[0];
        const sty = styleEl ? styles[styleEl.getAttribute('w:val')] || { name: styleEl.getAttribute('w:val') } : {};
        const sname = String(sty.name || '');
        const bullet = !!(pPr && [...pPr.childNodes].some((c) => c.nodeName === 'w:numPr')) || sty.numbered || /list/i.test(sname);
        const heading = /^(heading\s?[1-3]|title|subtitle)$/i.test(sname.replace(/\s+/g, ' ')) || /^heading[1-3]$/i.test(sname);
        let text = '', size = 0, boldChars = 0, chars = 0;
        const runs = [];
        const collect = (node) => { for (const c of node.childNodes) { if (c.nodeName === 'w:r') runs.push(c); else if (['w:hyperlink', 'w:smartTag', 'w:ins', 'w:sdt', 'w:sdtContent', 'w:fldSimple', 'w:customXml'].includes(c.nodeName)) collect(c); } };
        collect(p);
        const segs = [''];
        for (const r of runs) {
          const rPr = r.getElementsByTagName('w:rPr')[0];
          const b = rPr && [...rPr.childNodes].find((c) => c.nodeName === 'w:b');
          const isBold = (b && b.getAttribute('w:val') !== '0' && b.getAttribute('w:val') !== 'false') || (!b && sty.bold);
          const szEl = rPr && [...rPr.childNodes].find((c) => c.nodeName === 'w:sz');
          if (szEl) size = Math.max(size, +szEl.getAttribute('w:val') / 2);
          for (const c of r.childNodes) {
            if (c.nodeName === 'w:t') { segs[segs.length - 1] += c.textContent; chars += c.textContent.length; if (isBold) boldChars += c.textContent.length; }
            else if (c.nodeName === 'w:tab') segs[segs.length - 1] += '\t';
            else if (c.nodeName === 'w:br' || c.nodeName === 'w:cr') segs.push('');
          }
        }
        text = segs.join('\n');
        if (!size) size = sty.size || 0;
        segs.forEach((sg, i) => { if (sg.trim()) out.push({ text: sg, bullet: bullet && i === 0, heading: heading && segs.length === 1, bold: chars > 0 && boldChars / chars > 0.8, size }); });
      }
    }
    // fill missing sizes with the most common one so the parser can compare
    const known = out.filter((l) => l.size);
    if (known.length < out.length * 0.6) out.forEach((l) => { l.size = 0; });
    return out;
  }

  function readRtf(text) {
    let t = text.replace(/\\par[d]?/g, '\n').replace(/\\tab/g, '\t').replace(/\\'([0-9a-f]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16)))
      .replace(/\\u(-?\d+)\??/g, (m, n) => String.fromCharCode(n < 0 ? +n + 65536 : +n));
    t = t.replace(/\{\\\*[^{}]*\}/g, '').replace(/\{\\(fonttbl|colortbl|stylesheet|info)[\s\S]*?\}\s*\}/g, '');
    t = t.replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '');
    return t;
  }

  /* ---------------- Orchestration ---------------- */
  async function extract(file, progress) {
    const name = (file.name || '').toLowerCase();
    const type = file.type || '';
    if (file.size > 20 * 1024 * 1024) throw new ImportError('That file is larger than 20 MB.', 'big');
    if (name.endsWith('.pdf') || type === 'application/pdf') {
      const r = await readPdf(file, progress);
      if (r.chars < 40) return { lines: [], scanned: true, doc: r.doc, kind: 'PDF' };
      return { lines: r.lines, kind: 'PDF', pages: r.pages };
    }
    if (name.endsWith('.docx') || type.includes('wordprocessingml')) return { lines: await readDocx(file, progress), kind: 'Word' };
    if (name.endsWith('.doc')) throw new ImportError('Old .doc files can\'t be read in the browser. In Word, choose File → Save As → .docx or PDF, then import that.', 'doc');
    if (name.endsWith('.rtf')) return { lines: P.textToLines(readRtf(await file.text())), kind: 'RTF' };
    if (/\.(txt|md|markdown|text)$/.test(name) || type.startsWith('text/')) return { lines: P.textToLines(await file.text()), kind: 'Text' };
    if (/\.(png|jpe?g|webp|bmp|gif)$/.test(name) || type.startsWith('image/')) return { lines: await ocrImage(file, progress), kind: 'Image (OCR)' };
    if (name.endsWith('.json')) return { json: await file.text(), kind: 'JSON' };
    throw new ImportError('Unsupported file type. Use PDF, Word (.docx), text, Markdown, RTF or an image.', 'type');
  }

  /* ---------------- UI ---------------- */
  const ACCEPT = '.pdf,.docx,.doc,.txt,.md,.markdown,.rtf,.json,image/*';
  function open(opts) {
    opts = opts || {};
    const ui = RF.ui;
    let root;
    let state = { view: 'drop', parsed: null, kind: '', fileName: '', error: '', scannedDoc: null };
    const close = ui.openModal({
      title: 'Import your existing résumé', wide: true, cls: 'import-modal',
      body: '<div id="imp-root"></div>',
      onMount: (bg) => { root = bg.querySelector('#imp-root'); bg.querySelector('.modal').classList.add('imp'); render(); },
    });
    function setView(v, extra) { Object.assign(state, extra || {}, { view: v }); render(); }

    function render() {
      if (!root) return;
      if (state.view === 'drop') root.innerHTML = dropView();
      else if (state.view === 'busy') root.innerHTML = busyView();
      else if (state.view === 'review') root.innerHTML = reviewView();
      bind();
    }
    function dropView() {
      return `<div class="imp-drop-wrap">
        <label class="imp-drop" id="imp-drop" tabindex="0">
          <input type="file" id="imp-file" accept="${ACCEPT}" hidden>
          <div class="imp-drop-art" aria-hidden="true"><span class="sheet s1"></span><span class="sheet s2"></span><span class="sheet s3"><i></i><i></i><i></i><i></i></span></div>
          <b>Drop your résumé here</b>
          <span>or <u>browse files</u></span>
          <div class="imp-types"><span>PDF</span><span>DOCX</span><span>TXT</span><span>MD</span><span>RTF</span><span>JPG / PNG</span><span>LinkedIn PDF</span></div>
        </label>
        ${state.error ? `<div class="imp-error">${IC.alert}<div><b>We couldn't import that file</b><p>${esc(state.error)}</p>${state.scannedDoc ? `<button class="btn btn-sm" data-imp="ocr">${IC.sparkles} Run text recognition (OCR)</button>` : ''}</div></div>` : ''}
        <div class="imp-or"><span>or paste the text</span></div>
        <textarea class="textarea" id="imp-paste" rows="6" placeholder="Copy everything from your old résumé (Ctrl+A, Ctrl+C) and paste it here…"></textarea>
        <div class="imp-drop-foot"><span class="imp-private">${IC.lock} Your file is read on this device. Nothing is uploaded.</span><button class="btn btn-primary" data-imp="paste">Read pasted text ${IC.right}</button></div>
      </div>`;
    }
    function busyView() {
      return `<div class="imp-busy"><div class="imp-scan"><span class="sheet"><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="beam"></span></div>
        <b id="imp-status">${esc(state.status || 'Reading your résumé…')}</b><div class="imp-bar"><i id="imp-bar" style="width:${Math.round((state.pct || 0.05) * 100)}%"></i></div><small>${esc(state.fileName || '')}</small></div>`;
    }
    const typeOptions = (cur) => Object.entries(SECTION_TYPES).map(([k, d]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${d.label}</option>`).join('') + `<option value="skip" ${cur === 'skip' ? 'selected' : ''}>— Don't import —</option>`;
    function previewOf(block) {
      if (block.type === 'skip') return '<p class="imp-muted">This part will be skipped.</p>';
      const sec = P.buildSection(block);
      if (!sec) return '<p class="imp-muted">Nothing usable found here.</p>';
      if (sec.type === 'summary') return `<p class="imp-sum">${esc(sec.content.slice(0, 260))}${sec.content.length > 260 ? '…' : ''}</p>`;
      const def = SECTION_TYPES[sec.type];
      if (def.kind === 'skills' || def.kind === 'tags') return `<div class="imp-chips">${sec.items.slice(0, 24).map((i) => `<span>${esc(i.title)}${i.keywords ? `<small>: ${esc(i.keywords)}</small>` : ''}</span>`).join('')}${sec.items.length > 24 ? `<span>+${sec.items.length - 24}</span>` : ''}</div>`;
      return `<ul class="imp-items">${sec.items.slice(0, 8).map((i) => {
        const date = RF.dateRange(i, { dateFormat: 'MMM YYYY', presentLabel: 'Present' });
        const nb = (i.description || '').split('\n').filter(Boolean).length;
        return `<li><b>${esc(i.title || '(untitled)')}</b>${i.subtitle ? ` <span>${esc(i.subtitle)}</span>` : ''}<em>${[date, i.location].filter(Boolean).map(esc).join(' · ')}${nb ? ` · ${nb} line${nb > 1 ? 's' : ''}` : ''}</em></li>`;
      }).join('')}${sec.items.length > 8 ? `<li class="imp-muted">+ ${sec.items.length - 8} more</li>` : ''}</ul>`;
    }
    function summaryStats() {
      const d = P.build(state.parsed);
      const c = (t) => d.sections.filter((s) => s.type === t).reduce((n, s) => n + (s.items ? s.items.length : 1), 0);
      const bits = [];
      const b = d.basics;
      const found = ['name', 'email', 'phone', 'location', 'linkedin'].filter((k) => b[k]).length;
      bits.push(`${found}/5 contact details`);
      if (c('experience')) bits.push(`${c('experience')} role${c('experience') > 1 ? 's' : ''}`);
      if (c('education')) bits.push(`${c('education')} education`);
      if (c('skills')) bits.push(`${c('skills')} skills`);
      const other = d.sections.length - d.sections.filter((s) => ['experience', 'education', 'skills'].includes(s.type)).length;
      if (other) bits.push(`${other} other section${other > 1 ? 's' : ''}`);
      return bits;
    }
    function reviewView() {
      const p = state.parsed, b = p.basics;
      const f = (k, label) => `<div class="field"><label>${label}</label><input class="input" data-b="${k}" value="${esc(b[k] || '')}" placeholder="Not found"></div>`;
      const dests = opts.current ? `<div class="imp-dest"><label class="check"><input type="radio" name="imp-dest" value="new" checked> Create a new résumé</label><label class="check"><input type="radio" name="imp-dest" value="replace"> Replace content of “${esc(opts.current.name)}”</label></div>` : '';
      return `<div class="imp-review">
        <div class="imp-left scroll">
          <div class="imp-head"><span class="imp-kind">${esc(state.kind)}</span><div><b>${esc(state.fileName || 'Pasted text')}</b><p>${summaryStats().map(esc).join(' · ')}</p></div></div>
          ${p.warnings.length ? `<div class="imp-warn">${IC.alert}<div>${p.warnings.map(esc).join('<br>')}</div></div>` : ''}
          <h4 class="imp-h">Personal details</h4>
          <div class="grid2">${f('name', 'Full name')}${f('title', 'Headline')}${f('email', 'Email')}${f('phone', 'Phone')}${f('location', 'Location')}${f('website', 'Website')}${f('linkedin', 'LinkedIn')}${f('github', 'GitHub')}</div>
          <h4 class="imp-h">Sections <small>Change a type if something landed in the wrong place.</small></h4>
          ${p.blocks.length ? p.blocks.map((bl, i) => `<div class="imp-sec ${bl.type === 'skip' ? 'off' : ''}" data-i="${i}">
            <div class="imp-sec-head"><input class="input imp-title" data-t="${i}" value="${esc(bl.title || P.defaultTitle(bl.type))}"><select class="select" data-ty="${i}">${typeOptions(bl.type)}</select></div>
            <div class="imp-prev">${previewOf(bl)}</div></div>`).join('') : `<p class="imp-muted">No sections found. Check the extracted text on the right — you can paste it instead and add headings like “Experience”.</p>`}
        </div>
        <div class="imp-right"><div class="imp-right-head"><b>Extracted text</b><small>${p.lineCount} lines</small></div><pre class="scroll">${esc(p.text)}</pre></div>
      </div>
      <div class="imp-foot">${dests}<span class="spacer"></span><button class="btn" data-imp="again">${IC.undo} Start over</button><button class="btn btn-primary" data-imp="apply">${IC.check} Import résumé</button></div>`;
    }
    function bind() {
      const drop = root.querySelector('#imp-drop');
      if (drop) {
        const inp = root.querySelector('#imp-file');
        inp.addEventListener('change', () => inp.files[0] && handleFile(inp.files[0]));
        drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } });
        ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
        ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
        drop.addEventListener('drop', (e) => { const fl = e.dataTransfer.files[0]; if (fl) handleFile(fl); });
      }
      root.querySelectorAll('[data-imp]').forEach((btn) => btn.addEventListener('click', () => {
        const a = btn.dataset.imp;
        if (a === 'paste') { const t = root.querySelector('#imp-paste').value; if (t.trim().length < 20) return ui.toast('Paste a bit more text first', 'alert'); runParse(P.textToLines(t), 'Text', ''); }
        if (a === 'again') setView('drop', { error: '', scannedDoc: null });
        if (a === 'ocr') runOcr();
        if (a === 'apply') apply();
      }));
      root.querySelectorAll('[data-b]').forEach((inp) => inp.addEventListener('input', () => { state.parsed.basics[inp.dataset.b] = inp.value; }));
      root.querySelectorAll('[data-t]').forEach((inp) => inp.addEventListener('input', () => { state.parsed.blocks[+inp.dataset.t].title = inp.value; }));
      root.querySelectorAll('[data-ty]').forEach((sel) => sel.addEventListener('change', () => {
        const i = +sel.dataset.ty; const bl = state.parsed.blocks[i];
        const oldDefault = P.defaultTitle(bl.type);
        bl.type = sel.value;
        if (!bl.title || bl.title === oldDefault) bl.title = P.defaultTitle(bl.type);
        const card = sel.closest('.imp-sec'); card.classList.toggle('off', bl.type === 'skip');
        card.querySelector('.imp-prev').innerHTML = previewOf(bl);
        card.querySelector('.imp-title').value = bl.title;
        root.querySelector('.imp-head p').textContent = summaryStats().join(' · ');
      }));
    }
    const progress = (status, pct) => { state.status = status; state.pct = pct; const s = root && root.querySelector('#imp-status'); const b = root && root.querySelector('#imp-bar'); if (s) s.textContent = status; if (b) b.style.width = Math.max(5, Math.round((pct || 0) * 100)) + '%'; };
    async function handleFile(file) {
      setView('busy', { fileName: file.name, status: 'Reading your résumé…', pct: 0.05, error: '', scannedDoc: null });
      try {
        const r = await extract(file, progress);
        if (r.json) { close(); RF.ui.importJsonText(r.json, opts); return; }
        if (r.scanned) { setView('drop', { error: 'This PDF has no selectable text — it looks like a scanned image.', scannedDoc: r.doc, fileName: file.name }); return; }
        runParse(r.lines, r.kind, file.name);
      } catch (e) {
        console.error(e);
        setView('drop', { error: e instanceof ImportError ? e.message : 'Something went wrong while reading this file. Try another format or paste the text.' });
      }
    }
    async function runOcr() {
      const doc = state.scannedDoc;
      setView('busy', { status: 'Preparing text recognition (first run downloads ~10 MB)…', pct: 0.02 });
      try { const lines = await ocrPdf(doc, progress); runParse(lines, 'Scanned PDF (OCR)', state.fileName); }
      catch (e) { console.error(e); setView('drop', { error: e instanceof ImportError ? e.message : 'Text recognition failed. Try a clearer scan or paste the text.' }); }
    }
    function runParse(lines, kind, name) {
      progress('Detecting sections…', 0.95);
      let parsed;
      try { parsed = P.parse(lines); } catch (e) { console.error(e); return setView('drop', { error: 'We could not understand this résumé\'s structure. Try pasting the text instead.' }); }
      if (!parsed.lineCount) return setView('drop', { error: 'No text was found in this file.' });
      setView('review', { parsed, kind, fileName: name });
    }
    function apply() {
      const data = P.build(state.parsed);
      if (!data.sections.length && !data.basics.name) return ui.toast('Nothing to import yet', 'alert');
      const destEl = root.querySelector('input[name="imp-dest"]:checked');
      const dest = destEl ? destEl.value : 'new';
      close();
      if (opts.onApply) opts.onApply(data, dest);
    }
    if (opts.file) handleFile(opts.file);
    return close;
  }

  RF.importer = { open, extract, loadLib, readPdf };
})();
