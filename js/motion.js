/* CVilized — motion & interaction effects for marketing pages.
   Small, dependency-free, respects prefers-reduced-motion. Call RF.motion.init(root) after each render
   and RF.motion.destroy() before leaving the page. */
(function () {
  'use strict';
  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cleanups = [];
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); cleanups.push(() => el.removeEventListener(ev, fn, opt)); };
  const every = (fn, ms) => { const id = setInterval(fn, ms); cleanups.push(() => clearInterval(id)); return id; };

  function splitText(root) {
    root.querySelectorAll('[data-split]:not(.split)').forEach((el) => {
      let i = 0;
      const walk = (node) => {
        [...node.childNodes].forEach((n) => {
          if (n.nodeType === 3) {
            const frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach((part) => {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
              const w = document.createElement('span'); w.className = 'w';
              const inner = document.createElement('span'); inner.textContent = part; inner.style.setProperty('--i', i++);
              w.appendChild(inner); frag.appendChild(w);
            });
            n.replaceWith(frag);
          } else if (n.nodeType === 1 && n.tagName !== 'BR') {
            // wrap whole element (e.g. <em>) word-by-word too, keeping the element
            walk(n);
          }
        });
      };
      walk(el);
      el.classList.add('split');
    });
  }

  function reveals(root) {
    const els = root.querySelectorAll('[data-reveal], [data-split], [data-observe]');
    if (reduce()) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); en.target.dispatchEvent(new CustomEvent('reveal')); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    const vh = window.innerHeight;
    els.forEach((e) => {
      const r = e.getBoundingClientRect();
      if (r.top < vh * 0.92 && r.bottom > 0) setTimeout(() => { if (!e.classList.contains('in')) { e.classList.add('in'); e.dispatchEvent(new CustomEvent('reveal')); } }, 40);
      else io.observe(e);
    });
    cleanups.push(() => io.disconnect());
  }

  function counters(root) {
    root.querySelectorAll('[data-count]').forEach((el) => {
      const target = +el.dataset.count, suffix = el.dataset.suffix || '';
      const run = () => {
        if (reduce()) { el.textContent = target + suffix; return; }
        const t0 = performance.now(), dur = 1600;
        const tick = (t) => { const p = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - p, 4); el.innerHTML = Math.round(target * e) + (suffix ? `<sup>${suffix}</sup>` : ''); if (p < 1) requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
      };
      const host = el.closest('[data-reveal], [data-observe]') || el;
      if (host.classList.contains('in')) run(); else host.addEventListener('reveal', run, { once: true });
      el.textContent = '0';
    });
  }

  function tilt(root) {
    if (reduce() || matchMedia('(hover: none)').matches) return;
    root.querySelectorAll('[data-tilt]').forEach((el) => {
      const target = el.querySelector('[data-tilt-target]') || el;
      const max = +el.dataset.tilt || 8;
      on(el, 'pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        target.style.setProperty('--ry', (x * max).toFixed(2) + 'deg');
        target.style.setProperty('--rx', (-y * max).toFixed(2) + 'deg');
      });
      on(el, 'pointerleave', () => { target.style.setProperty('--ry', '0deg'); target.style.setProperty('--rx', '0deg'); });
    });
  }

  function magnetic(root) {
    if (reduce() || matchMedia('(hover: none)').matches) return;
    root.querySelectorAll('[data-magnetic]').forEach((el) => {
      on(el, 'pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        el.style.transform = `translate(${x * 0.18}px, ${y * 0.28}px)`;
      });
      on(el, 'pointerleave', () => { el.style.transform = ''; });
    });
  }

  function spotlight(root) {
    root.querySelectorAll('.bx, .tcard .tframe').forEach((el) => {
      on(el, 'pointermove', (e) => { const r = el.getBoundingClientRect(); el.style.setProperty('--mx', e.clientX - r.left + 'px'); el.style.setProperty('--my', e.clientY - r.top + 'px'); });
    });
  }

  function nav() {
    const n = document.querySelector('.nav'); const bar = document.querySelector('.progress');
    if (!n) return;
    let last = 0;
    const f = () => {
      const y = window.scrollY;
      n.classList.toggle('scrolled', y > 20);
      n.classList.toggle('hide', y > 500 && y > last + 4 && !document.querySelector('.modal-bg'));
      if (y < last - 4) n.classList.remove('hide');
      last = y;
      if (bar) { const h = document.documentElement.scrollHeight - innerHeight; bar.style.setProperty('--p', h > 0 ? (y / h).toFixed(4) : 0); }
    };
    on(window, 'scroll', f, { passive: true }); f();
  }

  function rail(root) {
    root.querySelectorAll('[data-rail]').forEach((el) => {
      let down = false, sx = 0, sl = 0, moved = 0;
      on(el, 'pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; moved = 0; sx = e.clientX; sl = el.scrollLeft; });
      on(window, 'pointermove', (e) => { if (!down) return; const dx = e.clientX - sx; moved = Math.max(moved, Math.abs(dx)); if (moved > 5) el.classList.add('dragging'); el.scrollLeft = sl - dx; });
      on(window, 'pointerup', () => { if (!down) return; down = false; setTimeout(() => el.classList.remove('dragging'), 0); });
      on(el, 'click', (e) => { if (moved > 5) { e.stopPropagation(); e.preventDefault(); moved = 0; } }, true);
      const prog = document.querySelector(`[data-rail-progress="${el.dataset.rail}"] i`);
      const upd = () => { if (!prog) return; const max = el.scrollWidth - el.clientWidth; const w = Math.max(10, (el.clientWidth / el.scrollWidth) * 100); prog.style.width = w + '%'; prog.style.left = (max > 0 ? (el.scrollLeft / max) * (100 - w) : 0) + '%'; };
      on(el, 'scroll', upd, { passive: true }); upd();
      document.querySelectorAll(`[data-rail-btn="${el.dataset.rail}"]`).forEach((b) => on(b, 'click', () => el.scrollBy({ left: (+b.dataset.dir) * el.clientWidth * 0.8, behavior: 'smooth' })));
    });
  }

  function story(root, onStep) {
    const steps = root.querySelectorAll('[data-step]');
    if (!steps.length) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          steps.forEach((s) => s.classList.toggle('active', s === en.target));
          onStep && onStep(+en.target.dataset.step);
        }
      });
    }, { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach((s) => io.observe(s));
    cleanups.push(() => io.disconnect());
  }

  function parallax(root) {
    if (reduce()) return;
    const els = [...root.querySelectorAll('[data-parallax]')];
    if (!els.length) return;
    let raf = 0;
    const f = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { els.forEach((el) => { const r = el.getBoundingClientRect(); const c = r.top + r.height / 2 - innerHeight / 2; el.style.translate = `0 ${(c * -(+el.dataset.parallax || 0.1)).toFixed(1)}px`; }); }); };
    on(window, 'scroll', f, { passive: true }); f();
  }

  function init(root, opts) {
    opts = opts || {};
    splitText(root); reveals(root); counters(root); tilt(root); magnetic(root); spotlight(root); nav(); rail(root); parallax(root);
    story(root, opts.onStep);
  }
  function destroy() { cleanups.forEach((f) => { try { f(); } catch (e) { /* */ } }); cleanups = []; }

  window.RF = Object.assign(window.RF || {}, { motion: { init, destroy, every: (fn, ms) => (reduce() ? null : every(fn, ms)), reduce } });
})();
