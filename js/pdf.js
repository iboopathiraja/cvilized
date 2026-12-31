/* CVilized — direct PDF download, without the print dialog.
   The page is laid out exactly as in the preview, then every word, line, shape and icon is drawn
   into the PDF at its measured position: real selectable text, embedded fonts, live links, exact
   paper size. Runs on the device. pdf-lib, fontkit and the font files come from jsDelivr on demand;
   the résumé itself is never part of a request.
   Throws an error with code "script" when the text needs a writing system we cannot shape correctly
   (Tamil, Hindi, Arabic, Chinese…); the caller then offers the browser's own print dialog. */
(function () {
  'use strict';
  const RF = window.RF;
  const PT = 0.75; // CSS px → PDF points

  /* ---------- Fonts ---------- */
  // Fonts that ship with the operating system: use the open font drawn to the same widths.
  const SYSTEM = { Arial: 'arimo', Calibri: 'carlito', Georgia: 'gelasio', 'Times New Roman': 'tinos' };
  const SUBSETS = ['latin', 'latin-ext', 'vietnamese', 'cyrillic', 'cyrillic-ext', 'greek', 'greek-ext'];
  const COMPLEX = /[\u0590-\u109f\u1100-\u11ff\u1200-\u139f\u1780-\u18af\u1900-\u1cff\u2e80-\ua4cf\ua800-\uabff\uac00-\ud7ff\uf900-\ufaff\ufb1d-\ufdff\ufe70-\ufeff\uff00-\uffef]|[\ud800-\udfff]/;
  const files = new Map(); // url → Promise<ArrayBuffer | null>
  function getFont(slug, subset, weight, style) {
    const url = `https://cdn.jsdelivr.net/fontsource/fonts/${slug}@5/${subset}-${weight}-${style}.ttf`;
    if (!files.has(url)) {
      const job = fetch(url, window.AbortSignal && AbortSignal.timeout ? { signal: AbortSignal.timeout(20000) } : {}).then((r) => { if (r.ok) return r.arrayBuffer(); if (r.status === 404) return null; throw new Error('font ' + r.status); });
      job.catch(() => files.delete(url));
      files.set(url, job);
    }
    return files.get(url);
  }
  function weightFor(family, want) {
    const def = RF.FONTS[family];
    const have = SYSTEM[family] ? [400, 700] : ((def && def.g && def.g.split('@')[1]) || '400;700').split(';').map(Number);
    const up = have.filter((w) => w >= want), down = have.filter((w) => w <= want).reverse();
    if (want > 500) return up[0] || down[0];
    return have.includes(want) ? want : (want === 500 && have.includes(400) ? 400 : down[0] || up[0]);
  }

  /* ---------- Small helpers ---------- */
  function color(str) {
    let m = String(str).match(/^rgba?\(([^)]+)\)/);
    if (m) { const v = m[1].split(/[\s,/]+/).map(parseFloat); return { r: v[0] / 255, g: v[1] / 255, b: v[2] / 255, a: v[3] == null ? 1 : v[3] }; }
    m = String(str).match(/^color\(srgb ([^)]+)\)/);
    if (m) { const v = m[1].split(/[\s/]+/).map(parseFloat); return { r: v[0], g: v[1], b: v[2], a: v[3] == null ? 1 : v[3] }; }
    return { r: 0, g: 0, b: 0, a: 0 };
  }
  const px = (v) => parseFloat(v) || 0;
  function boxPath(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    if (!r) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
    const k = r * 0.5523; // circle approximation
    return `M${x + r} ${y}H${x + w - r}C${x + w - r + k} ${y} ${x + w} ${y + r - k} ${x + w} ${y + r}V${y + h - r}C${x + w} ${y + h - r + k} ${x + w - r + k} ${y + h} ${x + w - r} ${y + h}H${x + r}C${x + r - k} ${y + h} ${x} ${y + h - r + k} ${x} ${y + h - r}V${y + r}C${x} ${y + r - k} ${x + r - k} ${y} ${x + r} ${y}Z`;
  }
  function svgPath(n) {
    const a = (k) => px(n.getAttribute(k));
    switch (n.tagName.toLowerCase()) {
      case 'path': return n.getAttribute('d');
      case 'rect': return boxPath(a('x'), a('y'), a('width'), a('height'), a('rx'));
      case 'circle': return boxPath(a('cx') - a('r'), a('cy') - a('r'), a('r') * 2, a('r') * 2, a('r'));
      case 'line': return `M${a('x1')} ${a('y1')}L${a('x2')} ${a('y2')}`;
      case 'polyline': case 'polygon': return 'M' + n.getAttribute('points').trim().split(/[\s,]+/).map((v, i) => (i && i % 2 === 0 ? 'L' : '') + v).join(' ') + (n.tagName.toLowerCase() === 'polygon' ? 'Z' : '');
      default: return '';
    }
  }
  /* Bullets, rules and dots made with ::before / ::after cannot be measured: swap in real elements. */
  function realisePseudos(root) {
    const jobs = [];
    [root, ...root.querySelectorAll('*')].forEach((el) => ['::before', '::after'].forEach((which) => {
      const cs = getComputedStyle(el, which);
      if (!cs.content || cs.content === 'none' || cs.content === 'normal' || cs.display === 'none') return;
      const i = document.createElement('i');
      for (const p of cs) if (p !== 'content') i.style.setProperty(p, cs.getPropertyValue(p));
      const t = cs.content.match(/^"((?:[^"\\]|\\.)*)"/);
      i.textContent = t ? t[1].replace(/\\(.)/g, '$1') : '';
      jobs.push([el, which, i]);
    }));
    jobs.forEach(([el, which, i]) => { el.classList.add('pdf-real'); if (which === '::before') el.prepend(i); else el.append(i); });
  }

  async function toPdf(doc) {
    const [{ PDFDocument, PDFName, PDFString, PDFHexString, PDFOperator, rgb, LineCapStyle }, fontkit] = await Promise.all([RF.importer.loadLib('pdfout'), RF.importer.loadLib('fontkit')]);
    const s = doc.settings, b = doc.data.basics;
    const host = document.createElement('div');
    host.className = 'pdf-host'; host.setAttribute('aria-hidden', 'true');
    host.innerHTML = RF.renderResume(doc.data, s, {});
    document.body.appendChild(host);
    try {
      const el = host.firstElementChild;
      if (COMPLEX.test(el.textContent)) throw Object.assign(new Error('script'), { code: 'script' });
      void el.offsetHeight;
      if ((await RF.fontsReady(el)).length) throw new Error('fonts'); // never measure with a stand-in font
      await Promise.all([...el.querySelectorAll('img')].map((i) => (i.decode ? i.decode().catch(() => {}) : null)));
      const { pages: count } = RF.paginate(el, s, { data: doc.data });
      realisePseudos(el);

      const pdf = await PDFDocument.create();
      pdf.registerFontkit(fontkit);
      pdf.setTitle(b.name ? `${b.name} – Résumé` : 'Résumé', { showInWindowTitleBar: true });
      if (b.name) pdf.setAuthor(b.name);
      pdf.setCreator('CVilized'); pdf.setProducer('CVilized (pdf-lib)');
      const dims = RF.paperDims(s.paper), W = dims.w * 72 / 25.4, H = dims.h * 72 / 25.4;
      const base = el.getBoundingClientRect(), ph = dims.h * 96 / 25.4;
      const pages = Array.from({ length: count }, () => pdf.addPage([W, H]));
      const at = (r) => ({ x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height });
      const onPages = (y, h, fn) => { for (let p = Math.max(0, Math.floor((y + 0.01) / ph)); p < count && p * ph < y + h - 0.01; p++) fn(pages[p], p * ph); };

      /* --- fonts for the text that is really on the page --- */
      const need = new Map(), embedded = new Map();
      const familyOf = (cs) => cs.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '');
      const faceOf = (cs) => {
        const family = familyOf(cs), known = RF.FONTS[family] ? family : 'Inter';
        const italic = cs.fontStyle !== 'normal', slug = SYSTEM[known] || known.toLowerCase().replace(/\s+/g, '-');
        const w = weightFor(known, +cs.fontWeight || 400), style = italic && SYSTEM[known] ? 'italic' : 'normal';
        return { key: `${slug}|${w}|${style}`, slug, w, style, skew: italic && style === 'normal' ? 0.25 : 0 };
      };
      const cased = (t, cs) => (cs.textTransform === 'uppercase' ? t.toUpperCase() : cs.textTransform === 'lowercase' ? t.toLowerCase() : t);
      const smallCaps = (cs) => cs.fontVariantCaps === 'small-caps';
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const want = (cs, text) => { const f = faceOf(cs); if (!need.has(f.key)) need.set(f.key, { f, chars: new Set(' ') }); const set = need.get(f.key).chars; for (const c of text) if (!/\s/.test(c)) { set.add(c); if (smallCaps(cs)) set.add(c.toUpperCase()); } };
      for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.data.trim()) { const cs = getComputedStyle(n.parentElement); want(cs, cased(n.data, cs)); }
      el.querySelectorAll('.r-desc li').forEach((li) => want(getComputedStyle(li), '•–›'));
      const load = async (key, slug, w, style, subset) => {
        const id = `${slug}|${subset}|${w}|${style}`;
        if (!embedded.has(id)) embedded.set(id, getFont(slug, subset, w, style).then(async (buf) => { if (!buf) return null; const font = await pdf.embedFont(buf, { subset: false, features: { liga: false, clig: false, dlig: false, calt: false, rclt: false } }); return { font, has: new Set(font.getCharacterSet()) }; }));
        return embedded.get(id);
      };
      const faces = new Map();
      await Promise.all([...need].map(async ([key, { f, chars }]) => {
        const list = []; let left = [...chars];
        const tryFont = async (slug, w, style, subset) => {
          const got = await load(key, slug, w, style, subset); if (!got) return;
          const before = left.length; left = left.filter((c) => !got.has.has(c.codePointAt(0)));
          if (left.length < before) list.push(got);
        };
        for (const sub of SUBSETS) { if (!left.length) break; await tryFont(f.slug, f.w, f.style, sub); }
        for (const sub of SUBSETS) { if (!left.length) break; await tryFont('noto-sans', f.w >= 600 ? 700 : 400, 'normal', sub); }
        for (const [slug, sub] of [['noto-sans-symbols-2', 'symbols'], ['noto-sans-symbols', 'symbols'], ['noto-sans-math', 'math']]) { if (!left.length) break; await tryFont(slug, 400, 'normal', sub); }
        left = left.filter((c) => !'•–›'.includes(c));
        if (left.length) throw Object.assign(new Error('script'), { code: 'script' });
        faces.set(key, list);
      }));

      /* --- drawing --- */
      const paint = (c, alpha) => ({ color: rgb(c.r, c.g, c.b), opacity: c.a * alpha });
      function fill(x, y, w, h, c, alpha, r) {
        if (w <= 0 || h <= 0 || c.a * alpha <= 0) return;
        const { color: col, opacity } = paint(c, alpha);
        onPages(y, h, (pg, top) => pg.drawSvgPath(boxPath(x, y - top, w, h, r || 0), { x: 0, y: H, scale: PT, color: col, opacity }));
      }
      function stroke(x, y, w, h, c, alpha, r, lw) {
        const { color: col, opacity } = paint(c, alpha);
        onPages(y, h, (pg, top) => pg.drawSvgPath(boxPath(x + lw / 2, y - top + lw / 2, w - lw, h - lw, r - lw / 2), { x: 0, y: H, scale: PT, borderColor: col, borderOpacity: opacity, borderWidth: lw }));
      }
      const num = (n) => +n.toFixed(4);
      const op = (name, ...args) => PDFOperator.of(name, args.map((a) => (typeof a === 'number' ? pdf.context.obj(num(a)) : a)));
      const fontKeys = pages.map(() => new Map()), gsKeys = pages.map(() => new Map());
      /* one word, stretched by fractions of a point so it ends exactly where the preview's does */
      function word(text, x, baseline, width, size, face, c, alpha, space) {
        const list = faces.get(face.key), p = Math.min(count - 1, Math.max(0, Math.floor(baseline / ph))), pg = pages[p];
        const runs = [];
        for (const ch of text) { const hit = list.find((f) => f.has.has(ch.codePointAt(0))) || list[0]; const last = runs[runs.length - 1]; if (last && last.f === hit) last.t += ch; else runs.push({ f: hit, t: ch }); }
        const natural = runs.reduce((n, r) => n + r.f.font.widthOfTextAtSize(r.t, size), 0);
        const gap = (width - natural) / [...text].length;
        let cx = x;
        runs.forEach((r, i) => {
          if (!fontKeys[p].has(r.f)) fontKeys[p].set(r.f, pg.node.newFontDictionary('F', r.f.font.ref));
          const ops = [op('q')], a = c.a * alpha;
          if (a < 0.999) { const k = a.toFixed(3); if (!gsKeys[p].has(k)) gsKeys[p].set(k, pg.node.newExtGState('G', pdf.context.obj({ Type: 'ExtGState', ca: +k }))); ops.push(op('gs', gsKeys[p].get(k))); }
          ops.push(op('rg', c.r, c.g, c.b), op('BT'), op('Tf', fontKeys[p].get(r.f), size * PT), op('Tc', gap * PT),
            op('Tm', 1, 0, face.skew, 1, cx * PT, H - (baseline - p * ph) * PT),
            op('Tj', r.f.font.encodeText(r.t + (space && i === runs.length - 1 && r.f.has.has(32) ? ' ' : ''))), op('ET'), op('Q'));
          pg.pushOperators(...ops);
          cx += r.f.font.widthOfTextAtSize(r.t, size) + gap * [...r.t].length;
        });
      }
      const ctx2d = document.createElement('canvas').getContext('2d');
      const ascents = new Map();
      function ascent(cs) {
        const f = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        if (!ascents.has(f)) { ctx2d.font = f; const m = ctx2d.measureText('Hg'); ascents.set(f, m.fontBoundingBoxAscent); }
        return ascents.get(f);
      }
      const range = document.createRange();
      // does the word at the end of this text node carry on in the next one (bold part, <wbr>)?
      const glued = (n) => {
        let x = n; while (x && !x.nextSibling && x.parentElement && getComputedStyle(x.parentElement).display === 'inline') x = x.parentElement;
        x = x && x.nextSibling; if (x && x.nodeType === 1 && x.tagName === 'WBR') return true;
        if (!x || (x.nodeType === 1 && getComputedStyle(x).display !== 'inline')) return false;
        return /^\S/.test(x.textContent);
      };
      function textNode(n, alpha, underline) {
        const cs = getComputedStyle(n.parentElement), size = px(cs.fontSize), face = faceOf(cs), c = color(cs.color);
        const re = /\S+/g; let m;
        while ((m = re.exec(n.data))) {
          // split where the line breaks inside a word, and where small capitals change size
          const parts = []; let i = m.index; const end = i + m[0].length, space = end < n.data.length || !glued(n);
          for (const ch of m[0]) {
            range.setStart(n, i); range.setEnd(n, i + ch.length); i += ch.length;
            const rs = range.getClientRects(), r = rs[rs.length - 1]; if (!r) continue;
            const q = at(r), small = smallCaps(cs) && ch !== ch.toUpperCase(), last = parts[parts.length - 1];
            if (last && Math.abs(last.y - q.y) < 2 && last.small === small) { last.t += ch; last.end = q.x + q.w; } else parts.push({ t: ch, x: q.x, y: q.y, end: q.x + q.w, small });
          }
          parts.forEach((q, k) => {
            const y = q.y + ascent(cs);
            word(q.small ? q.t.toUpperCase() : cased(q.t, cs), q.x, y, q.end - q.x, q.small ? size * 0.7 : size, face, c, alpha, space && k === parts.length - 1);
            if (underline) fill(q.x, y + size * 0.1, q.end - q.x, Math.max(1, size / 16), c, alpha);
          });
        }
      }
      function marker(li, alpha) {
        const cs = getComputedStyle(li), mk = getComputedStyle(li, '::marker'), c = color(mk.color);
        if (cs.listStyleType === 'none' || cs.display !== 'list-item') return;
        const size = px(cs.fontSize), box = at(li.getBoundingClientRect()), left = box.x + px(cs.paddingLeft) + px(cs.borderLeftWidth);
        range.selectNodeContents(li); const first = range.getClientRects()[0]; if (!first) return;
        const top = at(first).y, asc = Math.round(ascent(cs)), base1 = top + ascent(cs), face = faceOf(cs);
        const txt = /^"/.test(mk.content) ? mk.content.replace(/^"|"$/g, '') : '';
        if (txt) {
          const f = faceOf(mk); const use = faces.has(f.key) ? f : face, ch = txt.trim();
          ctx2d.font = `${mk.fontWeight} ${mk.fontSize} ${mk.fontFamily}`;
          word(ch, left - ctx2d.measureText(txt).width, base1, ctx2d.measureText(ch).width, size, use, c, alpha, true); return;
        }
        // same size and place as the browser's own marker
        const d = Math.floor((Math.floor(asc * 2 / 3) + 1) / 2), off = Math.floor(asc * 2 / 3);
        const x = left - off - 8 + 1, y = top + Math.floor(3 * (asc - off) / 2);
        const hit = faces.get(face.key).find((f) => f.has.has(0x2022));
        const glyph = cs.listStyleType === 'disc' && hit && hit.font.embedder.font.layout('•').glyphs[0];
        if (glyph && glyph.bbox && glyph.bbox.width > 0) {
          // a real "•" character, so text extraction still sees a list
          const u = hit.font.embedder.font.unitsPerEm, fs = d / (glyph.bbox.maxY - glyph.bbox.minY) * u;
          word('•', x - glyph.bbox.minX / u * fs, y + d + glyph.bbox.minY / u * fs, hit.font.widthOfTextAtSize('•', fs), fs, { key: face.key, skew: 0 }, c, alpha, true);
        } else fill(x, y, d, d, c, alpha, cs.listStyleType === 'square' ? 0 : d / 2);
      }
      async function image(img, alpha) {
        const q = at(img.getBoundingClientRect()), wrap = getComputedStyle(img.parentElement);
        const S = 600, cv = document.createElement('canvas'); cv.width = S; cv.height = Math.round(S * q.h / q.w);
        const g = cv.getContext('2d'), k = Math.max(S / img.naturalWidth, cv.height / img.naturalHeight);
        g.fillStyle = '#fff'; g.fillRect(0, 0, S, cv.height);
        g.drawImage(img, (S - img.naturalWidth * k) / 2, (cv.height - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
        const pic = await pdf.embedJpg(cv.toDataURL('image/jpeg', 0.92));
        const outer = img.parentElement.getBoundingClientRect().width;
        const r = /%/.test(wrap.borderTopLeftRadius) ? outer * px(wrap.borderTopLeftRadius) / 100 : px(wrap.borderTopLeftRadius);
        const rr = Math.max(0, Math.min(r - px(wrap.borderTopWidth), q.w / 2)), p = Math.min(count - 1, Math.floor(q.y / ph)), pg = pages[p];
        const X = q.x * PT, w = q.w * PT, h = q.h * PT, Y = H - (q.y - p * ph) * PT - h, R = rr * PT, K = R * 0.5523;
        pg.pushOperators(op('q'), op('m', X + R, Y), op('l', X + w - R, Y), op('c', X + w - R + K, Y, X + w, Y + R - K, X + w, Y + R), op('l', X + w, Y + h - R), op('c', X + w, Y + h - R + K, X + w - R + K, Y + h, X + w - R, Y + h),
          op('l', X + R, Y + h), op('c', X + R - K, Y + h, X, Y + h - R + K, X, Y + h - R), op('l', X, Y + R), op('c', X, Y + R - K, X + R - K, Y, X + R, Y), op('h'), op('W'), op('n'));
        pg.drawImage(pic, { x: X, y: Y, width: w, height: h, opacity: alpha });
        pg.pushOperators(op('Q'));
      }
      function box(e, cs, alpha) {
        // an inline box that wraps has one rectangle per line
        const rects = cs.display === 'inline' ? [...e.getClientRects()] : [e.getBoundingClientRect()];
        rects.map(at).forEach((q) => {
          const pct = /%/.test(cs.borderTopLeftRadius), r = pct ? q.w * px(cs.borderTopLeftRadius) / 100 : px(cs.borderTopLeftRadius);
          const sh = cs.boxShadow !== 'none' && cs.boxShadow.match(/^(.*?\)) 0px 0px 0px ([\d.]+)px$/);
          if (sh) { const d = +sh[2]; fill(q.x - d, q.y - d, q.w + d * 2, q.h + d * 2, color(sh[1]), alpha, r + d); }
          fill(q.x, q.y, q.w, q.h, color(cs.backgroundColor), alpha, r);
          const gr = cs.backgroundImage.match(/linear-gradient\(.*? ([\d.]+)%, (.+) [\d.]+%\)$/);
          if (gr) { const f = +gr[1] / 100; fill(q.x, q.y + q.h * f, q.w, q.h * (1 - f), color(gr[2]), alpha); }
          const side = ['Top', 'Right', 'Bottom', 'Left'].map((k) => ({ w: cs[`border${k}Style`] === 'none' ? 0 : px(cs[`border${k}Width`]), c: cs[`border${k}Color`] }));
          if (side.every((x) => x.w && x.w === side[0].w && x.c === side[0].c)) stroke(q.x, q.y, q.w, q.h, color(side[0].c), alpha, r, side[0].w);
          else {
            fill(q.x, q.y, q.w, side[0].w, color(side[0].c), alpha); fill(q.x, q.y + q.h - side[2].w, q.w, side[2].w, color(side[2].c), alpha);
            fill(q.x, q.y, side[3].w, q.h, color(side[3].c), alpha); fill(q.x + q.w - side[1].w, q.y, side[1].w, q.h, color(side[1].c), alpha);
          }
        });
      }
      function icon(svg, alpha) {
        const q = at(svg.getBoundingClientRect()), k = q.w / 24, { color: col, opacity } = paint(color(getComputedStyle(svg).color), alpha);
        const p = Math.min(count - 1, Math.floor(q.y / ph));
        [...svg.children].forEach((n) => { const d = svgPath(n); if (d) pages[p].drawSvgPath(d, { x: q.x * PT, y: H - (q.y - p * ph) * PT, scale: k * PT, borderColor: col, borderOpacity: opacity, borderWidth: 2, borderLineCap: LineCapStyle.Round }); });
      }
      function linkArea(a) {
        let url = a.getAttribute('href'); try { url = new URL(url).href; } catch (e) { return; }
        [...a.getClientRects()].map(at).forEach((q) => {
          const p = Math.min(count - 1, Math.floor(q.y / ph)), y = H - (q.y - p * ph) * PT;
          const hex = [...new TextEncoder().encode(url)].map((x) => x.toString(16).padStart(2, '0')).join('');
          pages[p].node.addAnnot(pdf.context.register(pdf.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [q.x * PT, y - q.h * PT, (q.x + q.w) * PT, y].map(num), Border: [0, 0, 0], F: 4, A: { Type: 'Action', S: 'URI', URI: PDFHexString.of(hex) } })));
        });
      }
      const late = [];
      async function walk(e, alpha, underline) {
        const cs = getComputedStyle(e);
        if (cs.display === 'none' || cs.visibility === 'hidden') return;
        alpha *= +cs.opacity;
        const tag = e.tagName.toLowerCase();
        if (tag === 'svg') return icon(e, alpha);
        if (cs.position === 'absolute' && +cs.zIndex > 0 && !late.done) { late.push([e, alpha / (+cs.opacity || 1), underline]); return; }
        if (e !== el) box(e, cs, alpha);
        if (tag === 'img') return image(e, alpha);
        if (tag === 'li') marker(e, alpha);
        if (tag === 'a') linkArea(e);
        const ul = underline || /underline/.test(cs.textDecorationLine);
        for (const n of [...e.childNodes]) { if (n.nodeType === 3) { if (n.data.trim()) textNode(n, alpha, ul); } else if (n.nodeType === 1) await walk(n, alpha, ul); }
      }
      await walk(el, 1, false);
      late.done = true;
      for (const x of late) await walk(...x);
      return { blob: new Blob([await pdf.save()], { type: 'application/pdf' }), pages: count };
    } finally { host.remove(); }
  }

  window.RF = Object.assign(window.RF, { toPdf });
})();
