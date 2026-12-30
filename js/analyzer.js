/* CVilized — résumé quality analyzer (the job keyword matcher is in keywords.js) */
(function () {
  'use strict';
  const { ACTION_VERBS, WEAK_PHRASES, plain } = window.RF;

  const VERBS = new Set(Object.values(ACTION_VERBS).flat().map((v) => v.toLowerCase()).concat(
    'managed implemented coordinated drove grew generated scaled shipped owned planned produced resolved restructured saved trained wrote automated migrated refactored deployed integrated maintained conducted executed organized prepared performed handled oversaw initiated founded expanded negotiated cut lowered raised improved delivered'.split(' ')));

  function bulletsOf(text) {
    return String(text || '').split(/\r?\n/).map((l) => l.trim()).filter((l) => /^([-•*▪◦]|\d+[.)])\s+/.test(l)).map((l) => plain(l.replace(/^([-•*▪◦]|\d+[.)])\s+/, '')));
  }
  function linesOf(text) {
    return String(text || '').split(/\r?\n/).map((l) => plain(l.replace(/^([-•*▪◦]|\d+[.)])\s+/, '').trim())).filter(Boolean);
  }
  const words = (s) => (String(s || '').match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'’+#.-]*/gu) || []);

  function allText(r) {
    const out = [];
    const b = r.basics || {};
    out.push(b.name, b.title, b.location);
    for (const s of r.sections || []) {
      if (s.visible === false) continue;
      out.push(s.title);
      if (s.content) out.push(plain(s.content));
      for (const it of s.items || []) out.push(it.title, it.subtitle, it.location, plain(it.description || ''), it.keywords);
    }
    return out.filter(Boolean).join('\n');
  }

  function analyze(r, pages) {
    const b = r.basics || {};
    const secs = (r.sections || []).filter((s) => s.visible !== false);
    const of = (t) => secs.filter((s) => s.type === t);
    const exp = of('experience').flatMap((s) => (s.items || []).map((it) => ({ it, sid: s.id })));
    const allBullets = [];
    for (const s of secs) for (const it of s.items || []) if (['experience', 'projects', 'volunteer', 'custom'].includes(s.type)) {
      const bl = bulletsOf(it.description);
      (bl.length ? bl : linesOf(it.description)).forEach((t) => allBullets.push({ t, sid: s.id }));
    }
    const summary = of('summary')[0];
    const summaryWords = summary ? words(plain(summary.content)).length : 0;
    const text = allText(r);
    const wordCount = words(text).length;
    const checks = [];
    const add = (id, status, title, detail, weight, target, extra) => checks.push({ id, status, title, detail, weight, target, extra });

    // contact
    const missing = [['name', 'name'], ['email', 'email'], ['phone', 'phone'], ['location', 'location']].filter(([k]) => !String(b[k] || '').trim()).map((x) => x[1]);
    add('contact', missing.length === 0 ? 'ok' : (missing.includes('name') || missing.includes('email') ? 'bad' : 'warn'), 'Contact details',
      missing.length ? `Missing: ${missing.join(', ')}.` : 'Name, email, phone and location are all present.', 10, 'basics');
    if (b.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)) add('email', 'bad', 'Email format', 'Your email address doesn\'t look valid.', 4, 'basics');
    add('headline', b.title ? 'ok' : 'warn', 'Professional headline', b.title ? `“${b.title}” tells recruiters what you do.` : 'Add a job title under your name, e.g. “Marketing Manager”.', 4, 'basics');
    add('links', b.linkedin || b.website || b.github ? 'ok' : 'warn', 'Online presence', b.linkedin || b.website || b.github ? 'You link to a profile or portfolio.' : 'Add your LinkedIn or portfolio URL — most recruiters check it.', 4, 'basics');

    // summary
    if (!summary || !summaryWords) add('summary', 'bad', 'Profile summary', 'Add a 2–4 sentence summary that sells your strongest value.', 8, summary ? summary.id : 'add:summary');
    else if (summaryWords < 25) add('summary', 'warn', 'Profile summary', `Only ${summaryWords} words — aim for 30–80.`, 8, summary.id);
    else if (summaryWords > 100) add('summary', 'warn', 'Profile summary', `${summaryWords} words is long — keep it under 80 so it gets read.`, 8, summary.id);
    else add('summary', 'ok', 'Profile summary', `${summaryWords} words — a good length.`, 8, summary.id);

    // experience
    const expSec = of('experience')[0];
    if (!exp.length) add('experience', 'bad', 'Work experience', 'Add at least one role (internships and freelance count).', 12, expSec ? expSec.id : 'add:experience');
    else {
      const noDates = exp.filter(({ it }) => !it.start && !it.end && !it.current).length;
      add('experience', noDates ? 'warn' : 'ok', 'Work experience', noDates ? `${noDates} role(s) have no dates. ATS systems use them to compute experience.` : `${exp.length} role(s), all dated.`, 12, exp[0].sid);
      const wrong = exp.filter(({ it }) => { const ym = /^\d{4}(-\d{2})?$/; return !it.current && ym.test(it.start) && ym.test(it.end) && it.end.slice(0, it.start.length) < it.start.slice(0, it.end.length); });
      if (wrong.length) add('dateorder', 'bad', 'Dates out of order', `${wrong.map(({ it }) => `“${plain(it.title || it.subtitle)}”`).join(', ')} ${wrong.length > 1 ? 'end' : 'ends'} before ${wrong.length > 1 ? 'they start' : 'it starts'}.`, 8, wrong[0].sid);
      const thin = exp.filter(({ it }) => { const n = bulletsOf(it.description).length; return n < 2; }).length;
      const fat = exp.filter(({ it }) => bulletsOf(it.description).length > 7).length;
      add('bullets', thin ? 'warn' : fat ? 'warn' : 'ok', 'Bullet points per role', thin ? `${thin} role(s) have fewer than 2 bullet points. Use 3–6 achievement bullets.` : fat ? `${fat} role(s) have more than 7 bullets — trim to the strongest.` : 'Each role has a healthy number of bullets.', 8, exp[0].sid);
    }

    // bullets quality
    if (allBullets.length) {
      const quant = allBullets.filter((x) => /\d|%|\$|€|£|₹/.test(x.t));
      const qp = Math.round((quant.length / allBullets.length) * 100);
      add('quantify', qp >= 50 ? 'ok' : qp >= 25 ? 'warn' : 'bad', 'Quantified achievements', `${qp}% of bullets include numbers. ${qp >= 50 ? 'Great — numbers prove impact.' : 'Add metrics (%, $, time saved, users) to at least half.'}`, 10, allBullets[0].sid);
      const strong = allBullets.filter((x) => { const w = (words(x.t)[0] || '').toLowerCase(); return VERBS.has(w) || (/ed$/.test(w) && w.length > 4); });
      const vp = Math.round((strong.length / allBullets.length) * 100);
      add('verbs', vp >= 70 ? 'ok' : vp >= 40 ? 'warn' : 'bad', 'Strong action verbs', `${vp}% of bullets start with an action verb. ${vp >= 70 ? '' : 'Start with verbs like Led, Built, Increased.'}`, 8, allBullets[0].sid);
      const long = allBullets.filter((x) => words(x.t).length > 38);
      add('length', long.length ? 'warn' : 'ok', 'Concise bullets', long.length ? `${long.length} bullet(s) exceed 38 words — split or tighten them.` : 'Bullets are concise and scannable.', 5, long[0] ? long[0].sid : allBullets[0].sid, long.map((x) => x.t.slice(0, 80) + '…'));
    }
    const lower = text.toLowerCase();
    const weakFound = WEAK_PHRASES.filter((p) => new RegExp(`\\b${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lower));
    if (wordCount >= 20) add('weak', weakFound.length ? 'warn' : 'ok', 'Weak or cliché phrases', weakFound.length ? `Replace: ${weakFound.map((w) => `“${w}”`).join(', ')}.` : 'No filler phrases detected.', 6, null);
    // the word "I", but not the numeral in "Phase I", "Type I" or "Level I"
    const pron = (text.replace(/\b(phase|type|level|part|class|grade|tier|stage|category|volume|engineer|analyst|developer|calculus|physics|chemistry)\s+I\b/gi, '$1').match(/(?<![\p{L}.\/&-])(I|me|my|myself|My|Myself)(?![\p{L}\/&-]|\.\p{L})/gu) || []).length;
    if (wordCount >= 20) add('pronouns', pron ? 'warn' : 'ok', 'No personal pronouns', pron ? `Found ${pron} use(s) of I/me/my. Résumés read better in implied first person.` : 'Written in crisp implied first person.', 4, null);

    // skills / education
    const skills = of('skills').flatMap((s) => s.items || []);
    const skillCount = skills.reduce((n, it) => n + Math.max(1, (it.keywords ? String(it.keywords).split(',').filter((x) => x.trim()).length : 0)), 0);
    const skSec = of('skills')[0];
    add('skills', skillCount >= 6 ? 'ok' : skillCount >= 3 ? 'warn' : 'bad', 'Skills', skillCount ? `${skillCount} skills listed${skillCount < 6 ? ' — aim for 6–15 relevant skills.' : '.'}` : 'Add a skills section — ATS filters rely on it.', 8, skSec ? skSec.id : 'add:skills');
    const edu = of('education').flatMap((s) => s.items || []);
    const edSec = of('education')[0];
    add('education', edu.length ? 'ok' : 'warn', 'Education', edu.length ? `${edu.length} entr${edu.length > 1 ? 'ies' : 'y'}.` : 'Add your education or relevant training.', 5, edSec ? edSec.id : 'add:education');

    // length
    if (pages && wordCount >= 20) add('pages', pages <= 2 ? 'ok' : 'warn', 'Résumé length', pages <= 2 ? `${pages} page${pages > 1 ? 's' : ''} — ideal.` : `${pages} pages. Most recruiters prefer 1–2 pages.`, 6, null);

    const tw = checks.reduce((n, c) => n + c.weight, 0);
    const got = checks.reduce((n, c) => n + c.weight * (c.status === 'ok' ? 1 : c.status === 'warn' ? 0.5 : 0), 0);
    const score = Math.round((got / tw) * 100);
    const order = { bad: 0, warn: 1, ok: 2 };
    checks.sort((a, b2) => order[a.status] - order[b2.status] || b2.weight - a.weight);
    return {
      score, checks,
      stats: { words: wordCount, bullets: allBullets.length, sections: secs.length, read: Math.max(1, Math.round(wordCount / 230)) },
    };
  }

  window.RF = Object.assign(window.RF, { analyze, allText, bulletsOf });
})();
