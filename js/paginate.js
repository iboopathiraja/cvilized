/* CVilized — pagination engine.
   Takes a rendered .resume element (attached to the document, any CSS scale) and lays it out
   as real pages: every page keeps its top and bottom margin, headings never sit alone at the
   foot of a page, short entries are never split, long entries break between bullets, and
   sections can be forced onto a new page. Adds page numbers and a running header.
   The same result is used by the editor preview and by the PDF export, so they always match. */
(function () {
  const RF = window.RF;

  function marginsOf(s) {
    const x = +s.margin || 14;
    const y = s.marginY == null || s.marginY === '' ? x : +s.marginY;
    return { x, y };
  }

  const isFlowBlock = (n) => { const d = getComputedStyle(n).display; return d === 'block' || d === 'list-item'; };

  /* Break units of one column, in reading order.
     unit = { anchor (node a spacer goes before), top (node), bottom (node), keep (stay with next), force } */
  function collectUnits(col, s, ph) {
    const units = [];
    const add = (anchor, opts) => units.push(Object.assign({ anchor, top: anchor, bottom: anchor, keep: false }, opts || {}));
    const descInto = (desc, item) => {
      [...desc.children].forEach((c) => {
        if (c.tagName === 'UL' || c.tagName === 'OL') [...c.children].forEach((li) => add(li, { item }));
        else add(c, { item });
      });
    };
    for (const child of col.children) {
      if (child.classList.contains('r-header')) { add(child); continue; }
      if (!child.classList.contains('r-section')) { if (child.offsetHeight) add(child); continue; }
      const sec = child;
      const secData = sec.dataset.sid && (s.__secs || {})[sec.dataset.sid];
      const title = sec.querySelector(':scope > .r-title');
      if (title) add(title, { keep: true, force: !!(secData && secData.pageBreak), sec });
      const body = sec.querySelector(':scope > .r-sbody');
      if (!body) continue;
      for (const b of body.children) {
        if (b.classList.contains('r-item')) {
          const h = b.offsetHeight;
          const desc = b.querySelector('.r-desc');
          const parts = desc ? desc.querySelectorAll(':scope > p, :scope > ul > li, :scope > ol > li').length : 0;
          // short entries move as one block; long ones may break between bullets
          if (!desc || parts < 3 || (s.keepTogether !== false && h < ph * 0.28)) { add(b); continue; }
          const headEnd = desc.previousElementSibling || b;
          add(b, { bottom: headEnd, keep: true, isHead: true });
          descInto(desc, b);
          // widow control: keep the second-to-last bullet with the last one
          const last = units[units.length - 2]; if (last && last.item === b) last.keep = true;
        } else if (b.classList.contains('r-desc')) {
          descInto(b, null);
        } else if (b.offsetHeight > ph * 0.3 && isFlowBlock(b) && b.children.length > 1 && [...b.children].every(isFlowBlock)) {
          [...b.children].forEach((c) => add(c));
        } else add(b);
      }
    }
    return units;
  }

  function spacer(before, h) {
    const sp = document.createElement(before.tagName === 'LI' ? 'li' : 'div');
    sp.className = 'r-pgap';
    sp.style.height = h + 'px';
    before.parentNode.insertBefore(sp, before);
  }

  /* Copying "name@email.co" + "m" out of a PDF gives a wrong address, and parsers do the same.
     Keep each contact detail on one line, shrinking it a little when the column is narrow. */
  function fitContacts(el) {
    el.querySelectorAll('.r-contact li > a, .r-contact li > span:not(.r-ic)').forEach((n) => {
      n.style.whiteSpace = 'nowrap'; n.style.fontSize = ''; n.parentElement.style.alignItems = '';
      const li = n.parentElement, list = li.parentElement;
      const scale = (el.getBoundingClientRect().width / el.offsetWidth) || 1;
      const icon = li.querySelector('.r-ic');
      const room = list.clientWidth - (icon ? icon.offsetWidth + parseFloat(getComputedStyle(icon).marginRight || 0) + parseFloat(getComputedStyle(icon).marginLeft || 0) : 0) - 2;
      const w = n.getBoundingClientRect().width / scale;
      if (w <= room) return;
      const k = room / w;
      if (k >= (n.textContent.includes('@') ? 0.6 : 0.7)) { n.style.fontSize = Math.floor(k * 98) / 100 + 'em'; li.style.alignItems = 'center'; return; }
      // too long for one line: break where a reader expects it, never in the middle of a word
      n.style.whiteSpace = '';
      if (n.querySelector('wbr')) return;
      const parts = n.textContent.split(/(?=@)|(?<=\/)/);
      n.textContent = '';
      parts.forEach((t, i) => { if (i) n.append(document.createElement('wbr')); n.append(t); });
    });
  }

  function paginate(el, settings, opts) {
    opts = opts || {};
    const s = Object.assign({}, RF.DEFAULT_SETTINGS, settings);
    const data = opts.data;
    s.__secs = {};
    if (data) (data.sections || []).forEach((x) => { s.__secs[x.id] = x; });
    el.querySelectorAll('.r-pgap, .r-pdeco').forEach((x) => x.remove());
    el.classList.add('paged');
    el.style.setProperty('--pages', 1);
    const dims = RF.paperDims(s.paper);
    const W = el.offsetWidth; if (!W) return { pages: 1, fill: 1, breaks: [] };
    const scale = el.getBoundingClientRect().width / W || 1;
    const pxmm = W / dims.w, ph = dims.h * pxmm;
    const m = marginsOf(s);
    const mt = m.y * pxmm, mb = Math.max(m.y, 8) * pxmm;
    const T = () => el.getBoundingClientRect().top;
    const top = (n) => (n.getBoundingClientRect().top - T()) / scale;
    const bot = (n) => (n.getBoundingClientRect().bottom - T()) / scale;
    const pageTop = (p) => p * ph + (p ? mt : 0);

    const cols = [...el.querySelectorAll('.r-flow, .r-main, .r-side')];
    if (!cols.length) cols.push(el);
    fitContacts(el);
    let lastBottom = 0;
    const breaks = [];
    for (const col of cols) {
      const units = collectUnits(col, s, ph);
      let guard = 0;
      for (let i = 0; i < units.length && guard < 600; i++, guard++) {
        const u = units[i];
        const t = top(u.top), b = bot(u.bottom);
        if (b - t < 0.5) continue;
        const p = Math.floor((t + 1) / ph);
        const limit = (p + 1) * ph - mb;
        const forced = u.force && t > pageTop(p) + 2 && i > 0;
        if (b <= limit + 0.5 && !forced) continue;
        // move the whole keep-with-next chain (heading → entry head → first bullet)
        let j = i;
        while (j > 0 && units[j - 1].keep && Math.floor((top(units[j - 1].top) + 1) / ph) === p && i - j < 3) j--;
        if (top(units[j].top) <= pageTop(p) + 2) j = i; // chain already starts the page: just move this unit
        const st = top(units[j].top);
        if (st <= pageTop(p) + 2 && !forced) continue; // taller than a page: nothing better possible
        const target = (p + 1) * ph + mt;
        spacer(units[j].anchor, target - st);
        breaks.push({ page: p + 1, at: units[j].anchor });
        i = j;
      }
      units.forEach((u) => { const b = bot(u.bottom); if (b > lastBottom) lastBottom = b; });
    }
    const pages = Math.max(1, Math.ceil((lastBottom + mb - 2) / ph));
    el.style.setProperty('--pages', pages);
    const used = lastBottom - (pages - 1) * ph - (pages > 1 ? mt : 0);
    const fill = Math.max(0, Math.min(1, used / (ph - mb - (pages > 1 ? mt : mt))));

    // page decorations: numbers + running header, aligned with the main column
    const mainCol = el.querySelector('.r-main') || el.querySelector('.r-flow') || el;
    const left = (mainCol.getBoundingClientRect().left - el.getBoundingClientRect().left) / scale;
    const right = W - left - mainCol.offsetWidth;
    const padX = m.x * pxmm;
    const deco = (cls, y, html) => {
      const d = document.createElement('div');
      d.className = 'r-pdeco ' + cls;
      d.style.cssText = `top:${y}px;left:${left + padX}px;right:${right + padX}px`;
      d.innerHTML = html;
      el.appendChild(d);
    };
    const esc = RF.esc;
    if (s.pageNumbers && s.pageNumbers !== 'off' && (pages > 1 || s.pageNumbers === 'always')) {
      for (let p = 0; p < pages; p++) {
        const txt = s.pageNumbers === 'center' ? `${p + 1} / ${pages}` : `Page ${p + 1} of ${pages}`;
        deco('r-pnum r-pnum-' + (s.pageNumbers === 'center' ? 'c' : 'r'), (p + 1) * ph - mb / 2, txt);
      }
    }
    if (s.runHeader && pages > 1 && data) {
      const b = data.basics || {};
      const who = [b.name, b.title].filter(Boolean).map(esc).join(' · ');
      const contact = [b.email, b.phone].filter(Boolean).map(esc).join(' · ');
      for (let p = 1; p < pages; p++) deco('r-phead', p * ph + mt / 2, `<b>${who}</b><span>${contact}</span>`);
    }
    delete s.__secs;
    return { pages, fill, breaks, pageHeight: ph * scale, scale };
  }

  /* Render + paginate off-screen; returns the paged element (detached) and page count. */
  function renderPaged(data, settings) {
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;left:-10000px;top:0;visibility:hidden;pointer-events:none';
    host.innerHTML = RF.renderResume(data, settings, { pages: 1 });
    document.body.appendChild(host);
    const el = host.firstElementChild;
    const r = paginate(el, settings, { data });
    el.remove(); host.remove();
    return Object.assign({ el }, r);
  }

  window.RF = Object.assign(window.RF, { paginate, renderPaged, marginsOf });
})();
