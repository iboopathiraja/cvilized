/* CVilized — Word (.docx) export.
   Writes a real Office Open XML package, with no library: heading styles, real bullet lists,
   live links, and dates aligned with a tab stop. Deliberately uses no tables, text boxes or
   page headers, because those are what applicant tracking systems most often fail to read. */
(function () {
  'use strict';
  const { SECTION_TYPES, dateRange, contactItems, kw, href } = window.RF;

  const xml = (s) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const W_NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const twips = (mm) => Math.round(mm * 56.6929);

  /* ---------- ZIP (stored, uncompressed) ---------- */
  const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function zip(files) {
    const enc = new TextEncoder(), parts = [], dir = [];
    let offset = 0;
    const rec = (sig, n) => { const v = new DataView(new ArrayBuffer(n)); v.setUint32(0, sig, true); return v; };
    for (const [path, text] of files) {
      const name = enc.encode(path), data = enc.encode(text), crc = crc32(data);
      const common = (v, o) => { // fields shared by the local and the central header
        v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); v.setUint16(o + 8, 0x21, true);
        v.setUint32(o + 10, crc, true); v.setUint32(o + 14, data.length, true); v.setUint32(o + 18, data.length, true); v.setUint16(o + 22, name.length, true);
      };
      const local = rec(0x04034b50, 30); common(local, 4);
      const central = rec(0x02014b50, 46); central.setUint16(4, 20, true); common(central, 6); central.setUint32(42, offset, true);
      parts.push(local, name, data); dir.push(central, name);
      offset += 30 + name.length + data.length;
    }
    const size = dir.reduce((n, x) => n + x.byteLength, 0);
    const end = rec(0x06054b50, 22);
    end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...dir, end], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  function toDocx(doc) {
    const d = doc.data, s = doc.settings, b = d.basics;
    const accent = (/^#([0-9a-f]{6})$/i.exec(s.accent) || [0, '111111'])[1].toUpperCase();
    const paper = s.paper === 'letter' ? { w: 215.9, h: 279.4 } : { w: 210, h: 297 };
    const mx = Math.max(12.7, +s.margin || 14), my = Math.max(12.7, +(s.marginY == null || s.marginY === '' ? s.margin : s.marginY) || 14);
    const textW = twips(paper.w - mx * 2);
    const links = [];

    const run = (t, o) => {
      if (!t) return '';
      const p = [o.b && '<w:b/>', o.i && '<w:i/>', o.color && `<w:color w:val="${o.color}"/>`, o.u && '<w:u w:val="single"/>'].filter(Boolean).join('');
      return `<w:r>${p ? `<w:rPr>${p}</w:rPr>` : ''}<w:t xml:space="preserve">${xml(t)}</w:t></w:r>`;
    };
    const link = (t, url, o) => { links.push(url); return `<w:hyperlink r:id="rIdL${links.length}" w:history="1">${run(t, o || {})}</w:hyperlink>`; };
    /* same light markup as the editor: [text](url) **bold** *italic* __underline__ */
    function runs(text, o) {
      o = o || {};
      const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|(?<![*\w])\*(?=\S)([^*]*[^*\s])\*(?![\w*])|(?<!\w)__(?=\S)(.+?)__(?!\w)/g;
      let out = '', at = 0, m;
      const str = String(text || '');
      while ((m = re.exec(str))) {
        out += run(str.slice(at, m.index), o);
        if (m[1]) out += link(m[1], href(m[2]), o);
        else if (m[3]) out += run(m[3], Object.assign({}, o, { b: true }));
        else if (m[4]) out += run(m[4], Object.assign({}, o, { i: true }));
        else out += run(m[5], Object.assign({}, o, { u: true }));
        at = m.index + m[0].length;
      }
      return out + run(str.slice(at), o);
    }
    const TAB = '<w:r><w:tab/></w:r>';
    const p = (style, inner, extra) => `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${extra || ''}</w:pPr>${inner}</w:p>`;
    const rich = (text) => String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const m = l.match(/^([-•*▪◦]|\d+[.)])\s+(.*)$/);
      return m ? p('ListBullet', runs(m[2])) : p('', runs(l));
    }).join('');

    let body = p('Title', run(b.name || 'Your Name', {}));
    if (b.title) body += p('Headline', run(b.title, {}));
    const contact = contactItems(b);
    if (contact.length) body += p('Contact', contact.map(([, v, h]) => (h ? link(v, h) : run(v, {}))).join(run('  |  ', {})));

    for (const sec of d.sections || []) {
      if (sec.visible === false) continue;
      const def = SECTION_TYPES[sec.type]; if (!def) continue;
      let inner = '';
      if (def.kind === 'text') inner = rich(sec.content);
      else if (def.kind === 'skills' || def.kind === 'tags') {
        const items = (sec.items || []).filter((i) => i.title || i.keywords);
        const level = (i) => (def.levelLabels && i.level ? def.levelLabels[i.level] : '');
        if (items.some((i) => kw(i.keywords).length || level(i))) {
          inner = items.map((i) => { const tail = kw(i.keywords).join(', ') || level(i); return p('', runs(i.title, { b: true }) + (tail ? run(': ' + tail, {}) : '')); }).join('');
        } else if (items.length) inner = p('', items.map((i) => runs(i.title)).join(run(' • ', {})));
      } else {
        for (const it of (sec.items || []).filter((i) => i.title || i.subtitle || i.description)) {
          const date = dateRange(it, s), head = it.title || it.subtitle;
          inner += p('EntryTitle', runs(head) + (date ? TAB + `<w:r><w:rPr><w:b w:val="0"/></w:rPr><w:t>${xml(date)}</w:t></w:r>` : ''));
          const sub = it.title ? it.subtitle : '';
          if (sub || it.location) inner += p('EntrySub', (sub ? runs(sub) : '') + (it.location ? (sub ? TAB : '') + run(it.location, {}) : ''), it.description ? '<w:keepNext/>' : '');
          if (it.url) inner += p('', link(it.url.replace(/^https?:\/\//, ''), href(it.url), { color: accent }));
          inner += rich(it.description);
        }
      }
      if (inner) body += p('Heading1', run(sec.title || def.label, {}), sec.pageBreak ? '<w:pageBreakBefore/>' : '') + inner;
    }
    body += `<w:sectPr><w:pgSz w:w="${twips(paper.w)}" w:h="${twips(paper.h)}"/><w:pgMar w:top="${twips(my)}" w:right="${twips(mx)}" w:bottom="${twips(my)}" w:left="${twips(mx)}" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr>`;

    const half = Math.round((+s.fontSize || 10) * 2);
    const font = (f) => `<w:rFonts w:ascii="${xml(f)}" w:hAnsi="${xml(f)}" w:cs="${xml(f)}"/>`;
    const style = (id, name, ppr, rpr, basedOn) => `<w:style w:type="paragraph" ${id === 'Normal' ? 'w:default="1" ' : ''}w:styleId="${id}"><w:name w:val="${name}"/>${basedOn ? '<w:basedOn w:val="Normal"/>' : ''}<w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
    const tab = `<w:tabs><w:tab w:val="right" w:pos="${textW}"/></w:tabs>`;
    const size = (n) => `<w:sz w:val="${n}"/><w:szCs w:val="${n}"/>`;
    const styles = `${HEAD}<w:styles ${W_NS}><w:docDefaults><w:rPrDefault><w:rPr>${font(s.fontBody)}${size(half)}</w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="40" w:line="${Math.round(240 * Math.min(1.25, Math.max(1, (+s.lineHeight || 1.4) * 0.82)))}" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>` +
      style('Normal', 'Normal', '', '') +
      style('Title', 'Title', '<w:spacing w:after="20"/>', `${font(s.fontHead)}<w:b/>${size(half * 2 + 6)}`, 1) +
      style('Headline', 'Headline', '<w:spacing w:after="40"/>', `<w:color w:val="${accent}"/>${size(half + 4)}`, 1) +
      style('Contact', 'Contact', '<w:spacing w:after="80"/>', size(half - 1), 1) +
      style('Heading1', 'heading 1', `<w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="${accent}"/></w:pBdr><w:spacing w:before="220" w:after="90"/><w:outlineLvl w:val="0"/>`, `${font(s.fontHead)}<w:b/><w:color w:val="${accent}"/>${size(half + 4)}`, 1) +
      style('EntryTitle', 'Entry Title', `<w:keepNext/>${tab}<w:spacing w:before="100" w:after="0"/>`, '<w:b/>', 1) +
      style('EntrySub', 'Entry Subtitle', `${tab}<w:spacing w:after="40"/>`, '<w:color w:val="444444"/>', 1) +
      style('ListBullet', 'List Bullet', '<w:numPr><w:numId w:val="1"/></w:numPr><w:spacing w:after="30"/><w:ind w:left="284" w:hanging="227"/>', '', 1) + '</w:styles>';
    const numbering = `${HEAD}<w:numbering ${W_NS}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="284" w:hanging="227"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;
    const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const PKG = 'http://schemas.openxmlformats.org/package/2006';
    const CT = 'application/vnd.openxmlformats-officedocument.wordprocessingml';
    return zip([
      ['[Content_Types].xml', `${HEAD}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${CT}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${CT}.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="${CT}.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
      ['_rels/.rels', `${HEAD}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="${PKG}/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
      ['docProps/core.xml', `${HEAD}<cp:coreProperties xmlns:cp="${PKG}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(b.name || doc.name)}</dc:title><dc:creator>${xml(b.name)}</dc:creator></cp:coreProperties>`],
      ['word/document.xml', `${HEAD}<w:document ${W_NS}><w:body>${body}</w:body></w:document>`],
      ['word/styles.xml', styles],
      ['word/numbering.xml', numbering],
      ['word/_rels/document.xml.rels', `${HEAD}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${REL}/numbering" Target="numbering.xml"/>${links.map((u, i) => `<Relationship Id="rIdL${i + 1}" Type="${REL}/hyperlink" Target="${xml(encodeURI(decodeSafe(u)))}" TargetMode="External"/>`).join('')}</Relationships>`],
    ]);
  }
  function decodeSafe(u) { try { return decodeURI(u); } catch (e) { return u; } }

  window.RF = Object.assign(window.RF, { toDocx });
})();
