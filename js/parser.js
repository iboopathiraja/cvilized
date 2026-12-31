/* CVilized — resume text parser.
   Turns extracted lines of an existing resume (from PDF, DOCX, TXT, OCR…) into structured resume data.
   Pure JS, no DOM: runs in the browser and in Node (for tests). */
(function (root) {
  'use strict';

  /* ---------------- Regexes ---------------- */
  const MON = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
  const YEAR = '(?:19[5-9]\\d|20\\d{2})';
  const DATE1 = `(?:${MON}\\s*,?\\s*(?:${YEAR}|'\\d{2})|(?:0?[1-9]|1[0-2])\\s*[/.\\-]\\s*${YEAR}|${YEAR}\\s*[/.\\-]\\s*(?:0?[1-9]|1[0-2])(?!\\d)|(?:spring|summer|fall|autumn|winter)\\s+${YEAR}|${YEAR})`;
  const PRES = '(?:present|current(?:ly)?|now|today|ongoing|till\\s+(?:date|now)|to\\s+date)';
  const RSEP = '\\s*(?:-|–|—|―|‐|‑|‒|to|until|till|through|thru|~|→|>)\\s*';
  const RANGE_RE = new RegExp(`(${DATE1})${RSEP}(${DATE1}|${PRES})(?![a-z])`, 'i');
  const SINGLE_RE = new RegExp(`(?:^|[^\\w'])(${DATE1}|present|current)(?![\\w])`, 'i');
  const DURATION_RE = /\(?\s*\d+\+?\s*(?:years?|yrs?|months?|mos?)(?:\s*,?\s*(?:and\s*)?\d+\s*(?:months?|mos?))?\s*\)?/gi;
  const BULLET_RE = /^\s*(?:[•●○◦▪▫■□►▸▹➢➤➣✓✔✗❖◆◇⁃∙·]\s*|[-–—*+]\s+|\(?\d{1,2}[.)]\s+|[a-z][.)]\s+(?=[A-Z]))/;
  const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
  const LINKEDIN_RE = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/(?:in|pub|profile)\/[^\s|,;)<>]+/i;
  const GITHUB_RE = /(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s|,;)<>]+/i;
  const URL_RE = /(?:https?:\/\/)?(?:www\.)?(?<![a-z0-9.])(?:[a-z0-9][a-z0-9-]+\.)+(?:com|dev|io|me|net|org|co|app|xyz|site|tech|design|info|in|uk|ca|de|ai|us|eu|au|page|portfolio|online|art|studio)(?:\/[^\s|,;)<>]*)?(?![a-z0-9@])/gi;
  const PHONE_RE = /(?:\+?\d{1,3}[\s.\-]?)?(?:\(\d{1,4}\)[\s.\-]?)?\d{2,6}(?:[\s.\-]?\d{2,6}){1,4}/g;
  const LOC_RE = /^[A-Z][A-Za-zÀ-ÿ.'\- ]{1,30},\s*[A-Z][A-Za-zÀ-ÿ.'\- ]{1,30}(?:,\s*[A-Z][A-Za-zÀ-ÿ.'\- ]{1,30})?(?:\s+\d{5,6}(?:-\d{4})?)?$/;
  const US_STATES = new Set('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(' '));
  const LOC_WORD_RE = /^(?:remote|hybrid|on-?site|work from home|wfh)(?:\s*\(.*\))?$/i;

  const TITLE_WORDS = /\b(engineer|engineering|developer|manager|director|analyst|designer|consultant|specialist|intern|internship|lead|head|officer|associate|assistant|coordinator|administrator|architect|scientist|executive|president|vp|founder|co-?founder|owner|partner|accountant|teacher|tutor|professor|lecturer|researcher|nurse|technician|representative|agent|advis[oe]r|strategist|editor|writer|producer|programmer|supervisor|planner|recruiter|marketer|clerk|cashier|chef|cook|driver|operator|trainee|apprentice|fellow|captain|chair(?:man|person)?|secretary|treasurer|ambassador|mentor|instructor|coach|therapist|physician|doctor|pharmacist|attorney|lawyer|paralegal|auditor|controller|cto|ceo|cfo|coo|cmo|sde|swe|principal|senior|junior|sr|jr|staff|freelance|freelancer|contractor|volunteer|member|leader|organizer|organiser|photographer|artist|illustrator|animator|copywriter|tester|qa|devops|sre|dba|support|receptionist|waiter|waitress|barista|bartender|server|sales|marketing)\b/i;
  const ORG_WORDS = /\b(inc|llc|llp|ltd|limited|corp|corporation|company|co|group|labs?|technologies|technology|solutions|systems|services|consulting|consultancy|agency|studios?|partners|bank|university|college|institute|school|academy|hospital|clinic|foundation|association|council|ministry|department|government|gmbh|pvt|plc|holdings|industries|enterprises|media|networks?|ventures|capital|international|global|software|digital|healthcare|center|centre|club|society|organi[sz]ation|nonprofit|trust|authority|airlines?|motors|pharma|pharmaceuticals|retail|stores?|restaurant|hotel|startup)\b\.?/i;
  const DEGREE_WORDS = /(\b(bachelor|master|doctor)(?:'?s)?\b|\b(?:b|m)\.?\s?(?:sc|s|a|tech|e|com|eng|ed|arch|des|phil|pharm|f\.?a)\b\.?|\b(?:bba|mba|bca|mca|phd|ph\.d|dphil|llb|llm|md|mbbs|bds|bfa|mfa|bsn|msn|jd|ged|hsc|ssc|igcse|gcse)\b|\bdoctorate\b|\bdiploma\b|\bassociate(?:'?s)? (?:of|degree|in)\b|\bdegree\b|\bhigh school\b|\bsecondary\b|\bmatriculation\b|\ba-?levels?\b|\bcertificate in\b|\bmajor\b|\bhonou?rs\b)/i;
  const SCHOOL_WORDS = /\b(university|universit[éeàa]|universidad|college|institute|institution|school|academy|polytechnic|conservatory|iit|nit|iiit|bits|campus|faculty)\b/i;

  /* ---------------- Section heading dictionary ---------------- */
  const DICT_SRC = {
    summary: ['summary', 'professional summary', 'profile', 'professional profile', 'career summary', 'about', 'about me', 'objective', 'career objective', 'professional objective', 'personal statement', 'executive summary', 'executive profile', 'overview', 'professional overview', 'introduction', 'personal profile', 'career profile', 'summary of qualifications', 'qualifications summary', 'profile summary', 'who i am', 'bio'],
    experience: ['experience', 'work experience', 'professional experience', 'employment', 'employment history', 'work history', 'career history', 'relevant experience', 'experiences', 'professional background', 'career', 'internships', 'internship', 'internship experience', 'work', 'positions held', 'industry experience', 'professional history', 'experience summary', 'job history', 'employment experience', 'relevant work experience', 'career experience', 'teaching experience', 'research experience', 'clinical experience', 'military experience', 'freelance experience', 'professional employment'],
    education: ['education', 'academic background', 'academics', 'education and training', 'educational background', 'academic qualifications', 'educational qualifications', 'qualifications', 'academic profile', 'education history', 'academic history', 'academic details', 'educational details', 'schooling', 'degrees', 'education and qualifications', 'education and certifications', 'academic credentials'],
    skills: ['skills', 'technical skills', 'core skills', 'key skills', 'core competencies', 'competencies', 'key competencies', 'areas of expertise', 'expertise', 'skill set', 'skillset', 'skills and expertise', 'technologies', 'tools', 'tech stack', 'technical proficiencies', 'technical expertise', 'top skills', 'skills summary', 'hard skills', 'soft skills', 'professional skills', 'strengths', 'skills and tools', 'tools and technologies', 'technical competencies', 'programming languages', 'computer skills', 'it skills', 'relevant skills', 'skills and abilities', 'abilities', 'software', 'technical summary', 'skills and competencies', 'specialties', 'key strengths', 'core strengths', 'technical toolbox', 'toolbox', 'proficiencies'],
    projects: ['projects', 'personal projects', 'key projects', 'selected projects', 'academic projects', 'project experience', 'portfolio', 'side projects', 'notable projects', 'relevant projects', 'project work', 'major projects', 'open source', 'open source contributions', 'projects and publications'],
    certifications: ['certifications', 'certification', 'certificates', 'licenses', 'licences', 'licenses and certifications', 'licences and certifications', 'certifications and licenses', 'certifications and licences', 'courses', 'training', 'trainings', 'professional development', 'accreditations', 'courses and certifications', 'certifications and courses', 'certifications and training', 'training and certifications', 'online courses', 'relevant coursework', 'coursework', 'credentials', 'professional certifications'],
    awards: ['awards', 'honors', 'honours', 'awards and honors', 'awards and honours', 'honors and awards', 'honours and awards', 'achievements', 'accomplishments', 'recognition', 'recognitions', 'scholarships', 'key achievements', 'notable achievements', 'awards and achievements', 'achievements and awards', 'distinctions', 'prizes'],
    languages: ['languages', 'language skills', 'language proficiency', 'languages known', 'spoken languages', 'language'],
    volunteer: ['volunteer', 'volunteering', 'volunteer experience', 'volunteer work', 'community service', 'community involvement', 'leadership and volunteering', 'volunteering and leadership', 'extracurricular activities', 'extra curricular activities', 'extracurriculars', 'activities', 'leadership', 'leadership experience', 'leadership and activities', 'co curricular activities', 'social work', 'community'],
    publications: ['publications', 'research', 'papers', 'research and publications', 'publications and presentations', 'presentations', 'patents', 'conference papers', 'selected publications', 'talks', 'speaking'],
    references: ['references', 'referees', 'reference', 'professional references'],
    interests: ['interests', 'hobbies', 'hobbies and interests', 'interests and hobbies', 'personal interests', 'outside interests', 'passions', 'personal'],
    contact: ['contact', 'contact information', 'contact info', 'contact details', 'personal details', 'personal information', 'personal info', 'details', 'info', 'get in touch', 'reach me', 'social', 'links', 'online presence', 'personal data'],
  };
  const normH = (s) => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const DICT = {};
  const DICT_NS = {};
  for (const [type, arr] of Object.entries(DICT_SRC)) for (const k of arr) { DICT[normH(k)] = type; DICT_NS[normH(k).replace(/ /g, '')] = { type, phrase: k }; }
  const cap = (p) => p.replace(/\b([a-z])/g, (m, c) => c.toUpperCase()).replace(/\b(And|Of|The|In|For)\b/g, (w) => w.toLowerCase());
  /* "E X P E R I E N C E", "E D U C AT I O N", "W O R K  E X P" → dictionary lookup without spaces */
  function spacedHeading(t) {
    const toks = t.trim().split(/\s+/);
    if (toks.length < 3 || !toks.every((x) => x.length <= 2) || toks.filter((x) => x.length === 1).length < toks.length * 0.6) return null;
    const key = normH(toks.join('')).replace(/ /g, '');
    const hit = DICT_NS[key];
    if (hit) return { type: hit.type, title: cap(hit.phrase) };
    return { type: 'custom', title: titleCase(toks.join('')) };
  }

  const ENTRY_TYPES = ['experience', 'education', 'projects', 'volunteer', 'custom'];
  const COMPACT_TYPES = ['certifications', 'awards', 'publications', 'references'];

  /* ---------------- Text helpers ---------------- */
  function normText(s) {
    return String(s || '')
      .replace(/[\u00a0\u2007\u202f\u2009\u200a]/g, ' ')
      .replace(/[\u200b\u200c\u200d\ufeff]/g, '')
      .replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl').replace(/ﬀ/g, 'ff').replace(/ﬃ/g, 'ffi').replace(/ﬄ/g, 'ffl').replace(/ﬅ|ﬆ/g, 'st')
      .replace(/[\uf0b7\uf0a7\uf076\uf0d8\uf0fc\uf0a8\uf06e\uf075\uf0a4\uf0e0\uf02d\u25cf\u2023\u2043\u25aa\u25ab\u25a0\u25e6]/g, '•')
      .replace(/[\uf000-\uf8ff]/g, '')
      .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
      .replace(/[ \t]*\t[ \t]*/g, '\t')
      .replace(/ {2,}/g, (m) => (m.length >= 3 ? '   ' : ' '))
      .trim();
  }
  const words = (s) => String(s).trim().split(/\s+/).filter(Boolean);
  const isAllCaps = (s) => { const l = s.replace(/[^A-Za-zÀ-ÿ]/g, ''); return l.length >= 2 && l === l.toUpperCase() && l !== l.toLowerCase(); };
  const SMALL = new Set(['and', 'or', 'of', 'the', 'in', 'for', 'to', 'a', 'an', 'at', 'on', 'with', '&']);
  function titleCase(s) {
    if (!isAllCaps(s)) return s;
    return s.toLowerCase().split(/(\s+)/).map((w, i) => (SMALL.has(w) && i ? w : w.replace(/(^|[-/])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase()))).join('');
  }
  const letterSpaced = (s) => /^([A-Za-z]\s){2,}[A-Za-z](\s{2,}([A-Za-z]\s){1,}[A-Za-z])*$/.test(s.trim());
  const unspace = (s) => s.trim().split(/\s{2,}/).map((w) => w.replace(/\s/g, '')).join(' ');
  const stripEdges = (s) => String(s || '').replace(/^[\s|•·,–—\-:;/()\[\]]+|[\s|•·,–—\-:;/(\[]+$/g, '').replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim();
  const digits = (s) => (s.match(/\d/g) || []).length;

  const MONTH_NUM = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function toDate(s) {
    const raw = String(s || '').trim().replace(/\.$/, '');
    const t = raw.toLowerCase();
    if (!t) return { v: '' };
    if (new RegExp(`^${PRES}$`, 'i').test(t)) return { current: true };
    let m = t.match(/^([a-z]{3,9})\.?\s*,?\s*('?\d{2}|\d{4})$/);
    if (m && MONTH_NUM[m[1].slice(0, 3)]) {
      let y = m[2].replace("'", ''); if (y.length === 2) y = (+y < 50 ? '20' : '19') + y;
      return { v: `${y}-${String(MONTH_NUM[m[1].slice(0, 3)]).padStart(2, '0')}` };
    }
    m = t.match(/^(\d{1,2})\s*[/.\-]\s*(\d{4})$/); if (m && +m[1] >= 1 && +m[1] <= 12) return { v: `${m[2]}-${m[1].padStart(2, '0')}` };
    m = t.match(/^(\d{4})\s*[/.\-]\s*(\d{1,2})$/); if (m && +m[2] >= 1 && +m[2] <= 12) return { v: `${m[1]}-${m[2].padStart(2, '0')}` };
    m = t.match(/^(spring|summer|fall|autumn|winter)\s+(\d{4})$/); if (m) return { v: m[1][0].toUpperCase() + m[1].slice(1) + ' ' + m[2] };
    if (/^\d{4}$/.test(t)) return { v: t };
    return { v: raw };
  }
  /** Pull a date range (or single date) out of a line. */
  function takeDates(text, allowSingle) {
    let t = text.replace(/\b(?:dates?|duration|period|tenure)\s*:\s*/i, '');
    const m = t.match(RANGE_RE);
    if (m) {
      const a = toDate(m[1]), b = toDate(m[2]);
      const rest = (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(DURATION_RE, ' ');
      return { found: true, start: a.v || '', end: b.current ? '' : (b.v || ''), current: !!b.current, rest: stripEdges(rest.replace(/\s*[|•·]\s*[|•·]\s*/g, ' | ')) };
    }
    if (allowSingle) {
      const s = t.match(SINGLE_RE);
      if (s) {
        const d = toDate(s[1]);
        const idx = s.index + s[0].indexOf(s[1]);
        const rest = (t.slice(0, idx) + ' ' + t.slice(idx + s[1].length)).replace(/\b(?:expected|graduated|graduation|completed|issued|awarded|received|since|from|in)\s*:?\s*$/i, '').replace(DURATION_RE, ' ');
        return { found: true, start: '', end: d.current ? '' : (d.v || ''), current: !!d.current, rest: stripEdges(rest), single: true };
      }
    }
    return { found: false, rest: text };
  }
  const hasRange = (t) => RANGE_RE.test(t);

  /* ---------------- Line preparation ---------------- */
  function prepareLines(input) {
    const out = [];
    for (const l of input) {
      let text = normText(l.text);
      if (!text) continue;
      if (/^(?:page\s*)?\d+\s*(?:of|\/)\s*\d+$/i.test(text) || /^page\s+\d+$/i.test(text) || /^-\s*\d+\s*-$/.test(text)) continue;
      if (/^(curriculum vitae|resume|résumé|cv)$/i.test(text.replace(/[^\w\sé]/g, '').trim())) continue;
      let bullet = !!l.bullet;
      const bm = text.match(BULLET_RE);
      if (bm) {
        const restT = text.slice(bm[0].length).trim();
        if (restT && !(bm[0].trim() === '-' && hasRange(text))) { bullet = true; text = restT; }
      }
      if (!text) continue;
      if (!bullet && text.replace(/\s/g, '').length <= 2 && !/^\d+$/.test(text)) continue;
      out.push({ text, bullet, right: l.right != null ? l.right : null, colR: l.colR || 0, colL: l.colL != null ? l.colL : null, size: l.size || 0, x: l.x != null ? l.x : null, textX: l.textX != null ? l.textX : (l.x != null ? l.x : null), heading: !!l.heading, bold: !!l.bold, page: l.page || 1 });
    }
    return out;
  }

  /* split "Python • SQL • AWS" style lines that are really lists */
  const LIST_SPLIT = /\s*(?:[,;|•·▪◦●]|\t|\s{3,})\s*/;

  /* ---------------- Heading detection ---------------- */
  function headingOf(line, ctx) {
    let t = line.text.trim();
    if (t.length > 60 || line.bullet) return null;
    const sp = spacedHeading(t);
    if (sp && (sp.type !== 'custom' || isAllCaps(t))) return sp;
    if (letterSpaced(t)) t = unspace(t);
    const inline = t.match(/^([A-Za-z][A-Za-z &/'-]{1,40}?)\s*[:：]\s*(.+)$/);
    if (inline && ctx.cur !== 'skills') {
      const type = DICT[normH(inline[1])];
      if (type && type !== 'contact' && words(inline[1]).length <= 4) return { type, title: titleCase(inline[1].trim()), rest: inline[2] };
    }
    const cleaned = t.replace(/[:：\-–—_=.]+$/, '').replace(/^[#=\-_*\s]+/, '').trim();
    if (!cleaned) return null;
    const key = normH(cleaned);
    if (key && DICT[key] && words(cleaned).length <= 6 && !/\d/.test(cleaned)) return { type: DICT[key], title: titleCase(cleaned) };
    const nsHit = key && DICT_NS[key.replace(/ /g, '')];
    if (nsHit && words(cleaned).length <= 3 && isAllCaps(cleaned)) return { type: nsHit.type, title: cap(nsHit.phrase) };
    const w = words(cleaned);
    if (w.length > 5 || /\d/.test(cleaned) || !/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ &/,'+-]*$/.test(cleaned)) return null;
    if (line.heading) return { type: 'custom', title: titleCase(cleaned) };
    if (ctx.bodySize && line.size && line.size >= ctx.bodySize * 1.15 && line.size < ctx.nameSize - 0.5 && (isAllCaps(cleaned) || w.length <= 3)) return { type: 'custom', title: titleCase(cleaned) };
    if (!ctx.bodySize && isAllCaps(cleaned) && cleaned.replace(/[^A-Za-z]/g, '').length >= 4 && w.length >= 2 && !ENTRY_TYPES.includes(ctx.cur) && !ctx.nextHasDate) return { type: 'custom', title: titleCase(cleaned) };
    return null;
  }

  /* ---------------- Contact & name ---------------- */
  const NAME_OK = /^\p{L}[\p{L}\p{M}.'’\- ]*[\p{L}\p{M}.]$/u;
  function nameLike(t) {
    t = t.replace(/^name\s*[:\-]\s*/i, '').replace(/^[>»›#~*|\s]+/, '').trim();
    if (letterSpaced(t)) t = unspace(t);
    const w = words(t);
    if (w.length < 1 || w.length > 5 || t.length > 42 || t.length < 3) return null;
    if (!NAME_OK.test(t) || EMAIL_RE.test(t) || DICT[normH(t)]) return null;
    if (TITLE_WORDS.test(t) || ORG_WORDS.test(t) || SCHOOL_WORDS.test(t)) return null;
    if (w.length === 1 && t.length < 4) return null;
    if (!w.every((x) => /^\p{Lu}/u.test(x) || /^(de|da|del|della|der|di|du|van|von|bin|al|el|la|le|y|e|dos|das)$/.test(x))) return null;
    return isAllCaps(t) ? titleCase(t) : t;
  }
  function findPhone(text) {
    PHONE_RE.lastIndex = 0;
    let m;
    while ((m = PHONE_RE.exec(text))) {
      const d = digits(m[0]);
      if (d >= 9 && d <= 15 && !hasRange(m[0]) && !/^(19|20)\d{2}\s*[-–]\s*(19|20)\d{2}$/.test(m[0].trim())) return m[0].trim();
    }
    return '';
  }
  function findUrls(text) {
    const out = [];
    URL_RE.lastIndex = 0;
    let m;
    while ((m = URL_RE.exec(text))) {
      const u = m[0].replace(/[.)]+$/, '');
      const before = text.slice(Math.max(0, m.index - 1), m.index);
      if (before === '@' || /linkedin\.com|github\.com/i.test(u)) continue;
      if (/^(?:b|m|ph|dr|mr|mrs|ms|st|jr|sr)\.\w+$/i.test(u) || /^[a-z]{1,3}\.(?:tech|com|sc|eng|des|arch)$/i.test(u)) continue;
      if (/^[\w.]+\.(?:js|ts|net|io)$/i.test(u) && !/www\.|\//.test(u) && /^(node|vue|next|react|express|asp|d3|three|chart|socket|nest|nuxt|ember|backbone)\./i.test(u)) continue;
      out.push(u);
    }
    return out;
  }
  const cleanUrl = (u) => String(u || '').replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');

  /* ---------------- Builders ---------------- */
  let _id = 0;
  const uid = () => (root.RF && root.RF.uid ? root.RF.uid() : 'p' + (++_id).toString(36) + Math.random().toString(36).slice(2, 7));

  function isContinuation(l, prev) {
    if (!prev) return false;
    if (l.x != null && prev.right != null && prev.colR) {
      const left = prev.colL != null ? prev.colL : prev.x;
      const width = Math.max(40, prev.colR - left);
      const filled = prev.right > prev.colR - width * 0.16;
      const aligned = Math.abs(l.x - (prev.tx != null ? prev.tx : prev.x)) < 4;
      if (hasRange(l.text)) return false;
      if (/^[a-z(,&%]/.test(l.text) && Math.abs(l.x - (prev.tx != null ? prev.tx : prev.x)) < 30) return true;
      if (!filled || !aligned || /[.!?]$/.test(prev.t)) return false;
      const midPhrase = /(?:,|;|\b(?:and|or|of|to|the|a|an|with|by|for|in|on|at|as|from|into|via|using|across|including|over|per|than|that|which|while|through|between|among|serving|reaching|managing|leading|&|\+|[-–—]))$/i.test(prev.t);
      return midPhrase || /^[\d$€£₹]/.test(l.text) || !/^[A-Z]/.test(l.text);
    }
    if (/[-‐]$/.test(prev.t) && /^[a-z]/.test(l.text)) return true;
    if (/^[a-z(,&]/.test(l.text) && !hasRange(l.text)) return true;
    if (prev.b && l.x != null && prev.tx != null && Math.abs(l.x - prev.tx) < 3.5 && !/[.!?]$/.test(prev.t)) return true;
    if (prev.b && l.x != null && prev.tx != null && Math.abs(l.x - prev.tx) < 3.5 && l.x > (prev.bx != null ? prev.bx + 2 : -1)) return true;
    if (!prev.b && !/[.!?:;]$/.test(prev.t) && prev.t.length > 55 && !hasRange(l.text) && l.x != null && prev.x != null && Math.abs(l.x - prev.x) < 3.5) return true;
    return false;
  }
  /* join a word split at a line end: "manage-|ment" loses the hyphen, "high-|performing" keeps it */
  const COMPOUND = /(?:^|[^\p{L}])(?:high|low|self|cross|well|full|part|non|co|multi|long|short|real|end|user|data|client|customer|open|time|cost|front|back|award|results|detail|decision|problem|team|large|small|fast|hands|in|on|up|follow|third|first|second|world|company|product|industry|cutting|best|mid|post|pre|state|day|year|cloud|event|test|model|server|machine)[-‐]$/iu;
  const joinHyphen = (a, b) => (COMPOUND.test(a) ? a : a.replace(/[-‐]$/, '')) + b;
  function description(lines) {
    const out = [];
    for (const l of lines) {
      const prev = out[out.length - 1];
      if (!l.bullet && isContinuation(l, prev)) {
        prev.t = /[-‐]$/.test(prev.t) && /^[a-z]/.test(l.text) ? joinHyphen(prev.t, l.text) : prev.t + ' ' + l.text;
        prev.right = l.right;
      } else {
        out.push({ b: l.bullet, t: l.text, tx: l.textX, x: l.x, bx: l.x, right: l.right, colR: l.colR, colL: l.colL });
      }
    }
    // several separate lines with no markers were almost certainly bullets drawn as graphics
    if (out.length >= 2 && !out.some((o) => o.b) && lines.some((l) => l.x != null) && out.every((o) => o.t.length < 260)) out.forEach((o) => { if (words(o.t).length >= 4 && !/^(gpa|cgpa|grade)/i.test(o.t)) o.b = true; });
    return out.map((o) => (o.b ? '- ' + o.t : o.t).replace(/\t+/g, ' ')).join('\n');
  }
  function paragraph(lines) {
    const out = [];
    for (const l of lines) {
      const prev = out[out.length - 1];
      if (!l.bullet && prev && !prev.b) prev.t = /[-‐]$/.test(prev.t) ? joinHyphen(prev.t, l.text) : prev.t + ' ' + l.text;
      else if (!l.bullet && prev && prev.b && isContinuation(l, { b: true, t: prev.t, tx: prev.tx })) prev.t += ' ' + l.text;
      else out.push({ b: l.bullet, t: l.text, tx: l.textX });
    }
    return out.map((o) => (o.b ? '- ' + o.t : o.t).replace(/\t+/g, ' ')).join('\n');
  }

  function isLocation(p) {
    const t = p.replace(/^\(|\)$/g, '').trim();
    if (LOC_WORD_RE.test(t)) return true;
    if (LOC_RE.test(t) && t.length <= 48 && !TITLE_WORDS.test(t) && !ORG_WORDS.test(t.replace(/,.*$/, '')) && !DEGREE_WORDS.test(t) && !SCHOOL_WORDS.test(t)) return true;
    return false;
  }
  function splitPieces(text) {
    let t = text.replace(/\s+(?:at|@)\s+(?=[A-Z0-9])/g, ' | ');
    const raw = t.split(/\s*(?:\||•|·|◦|▪|\t|\s{3,}|\s[–—-]\s|\s[–—]|[–—]\s)\s*/).map(stripEdges).filter(Boolean);
    const out = [];
    for (let p of raw) {
      const paren = p.match(/^(.*?)\s*\(([^)]+)\)$/);
      if (paren && isLocation(paren[2])) { out.push(paren[1].trim()); out.push(paren[2].trim()); continue; }
      const cparts = p.split(/,\s*/);
      if (cparts.length === 3 && US_STATES.has(cparts[2].trim()) && isLocation(cparts[1] + ', ' + cparts[2])) { out.push(cparts[0].trim(), (cparts[1] + ', ' + cparts[2]).trim()); continue; }
      if (cparts.length >= 3 && !isLocation(p) && cparts.every((c) => c.length <= 60) && cparts.some((c) => TITLE_WORDS.test(c) || ORG_WORDS.test(c) || DEGREE_WORDS.test(c) || SCHOOL_WORDS.test(c))) {
        const last2 = cparts.slice(-2).join(', ');
        if (isLocation(last2) && !cparts.slice(-2).some((c) => ORG_WORDS.test(c) || SCHOOL_WORDS.test(c) || TITLE_WORDS.test(c))) { cparts.slice(0, -2).forEach((c) => out.push(c.trim())); out.push(last2); }
        else cparts.forEach((c) => out.push(c.trim()));
        continue;
      }
      const tail = p.match(/^(.+?),\s*([A-Z][A-Za-zÀ-ÿ.'\- ]+,\s*(?:[A-Z]{2,3}|[A-Z][a-zà-ÿ]+(?:\s[A-Z][a-zà-ÿ]+)?))$/);
      if (tail && isLocation(tail[2]) && !isLocation(p)) { out.push(tail[1].trim()); out.push(tail[2].trim()); continue; }
      if (!isLocation(p) && /^[^,]+,\s*[^,]+$/.test(p)) {
        const [a, b] = p.split(/,\s*/);
        if ((TITLE_WORDS.test(a) && (ORG_WORDS.test(b) || !TITLE_WORDS.test(b))) || (DEGREE_WORDS.test(a) && SCHOOL_WORDS.test(b)) || (SCHOOL_WORDS.test(a) && DEGREE_WORDS.test(b)) || (ORG_WORDS.test(a) && TITLE_WORDS.test(b))) { out.push(a.trim(), b.trim()); continue; }
        if (isLocation(b) || LOC_WORD_RE.test(b)) { out.push(a.trim(), b.trim()); continue; }
      }
      out.push(p);
    }
    return out.filter(Boolean);
  }

  function entryFromHeader(headerLines, type) {
    const it = { id: uid(), title: '', subtitle: '', location: '', start: '', end: '', current: false, url: '', description: '' };
    let pieces = [];
    const extraDesc = [];
    let dated = false;
    for (const l of headerLines) {
      let t = l.text;
      if (!dated) {
        const d = takeDates(t, type === 'education' || type === 'custom' || COMPACT_TYPES.includes(type) || t.length < 40);
        if (d.found) { it.start = d.start; it.end = d.end; it.current = d.current; t = d.rest; dated = true; }
      }
      t = t.replace(DURATION_RE, ' ');
      const urls = findUrls(t).concat((t.match(GITHUB_RE) || []).map((x) => x));
      if (urls.length && !it.url) { it.url = cleanUrl(urls[0]); t = t.replace(urls[0], ' '); }
      for (const p of splitPieces(t)) {
        if (/\b(c?gpa|grade|percentage|score|cum laude|with distinction|first class|dean'?s list)\b/i.test(p) || /\b\d{1,2}(\.\d+)?\s*%/.test(p) || /\b\d\.\d{1,2}\s*\/\s*\d/.test(p)) extraDesc.push(p);
        else pieces.push(p);
      }
    }
    const locIdx = pieces.findIndex(isLocation);
    if (locIdx >= 0) { it.location = pieces[locIdx].replace(/^\(|\)$/g, ''); pieces.splice(locIdx, 1); }
    pieces = pieces.filter((p) => p && !/^(?:present|current)$/i.test(p));
    if (type === 'education') {
      const di = pieces.findIndex((p) => DEGREE_WORDS.test(p) && !SCHOOL_WORDS.test(p));
      const si = pieces.findIndex((p, i) => i !== di && SCHOOL_WORDS.test(p));
      if (di >= 0) it.title = pieces[di];
      if (si >= 0) it.subtitle = pieces[si];
      const rest = pieces.filter((p, i) => i !== di && i !== si);
      if (!it.title && rest.length) it.title = rest.shift();
      if (!it.subtitle && rest.length) it.subtitle = rest.shift();
      const cityIdx = rest.findIndex((p) => /^[A-Z][a-zà-ÿ]+(?:\s[A-Z][a-zà-ÿ]+){0,2}$/.test(p) && !DEGREE_WORDS.test(p) && !SCHOOL_WORDS.test(p) && !ORG_WORDS.test(p));
      if (cityIdx >= 0 && !it.location) it.location = rest.splice(cityIdx, 1)[0];
      if (rest.length) extraDesc.unshift(rest.join(' · '));
    } else if (type === 'projects') {
      it.title = pieces.shift() || '';
      if (pieces.length) it.subtitle = pieces.join(' · ');
    } else if (COMPACT_TYPES.includes(type)) {
      it.title = pieces.shift() || '';
      it.subtitle = pieces.join(' · ');
      if (type === 'references') {
        const contact = [it.subtitle].join(' ');
        const em = contact.match(EMAIL_RE); const ph = findPhone(contact);
        if (em || ph) { it.location = [em && em[0], ph].filter(Boolean).join(' · '); it.subtitle = stripEdges(it.subtitle.replace(em ? em[0] : '', '').replace(ph, '')); }
      }
    } else {
      const ti = pieces.findIndex((p) => TITLE_WORDS.test(p) && !(ORG_WORDS.test(p) && !/\b(engineer|manager|developer|designer|analyst|director|intern)\b/i.test(p)));
      const oi = pieces.findIndex((p, i) => i !== ti && ORG_WORDS.test(p));
      if (ti >= 0) it.title = pieces[ti];
      if (oi >= 0) it.subtitle = pieces[oi];
      const rest = pieces.filter((p, i) => i !== ti && i !== oi);
      if (!it.title && rest.length) it.title = rest.shift();
      if (!it.subtitle && rest.length) it.subtitle = rest.shift();
      if (rest.length) it.subtitle = [it.subtitle].concat(rest).filter(Boolean).join(' · ');
    }
    if (!it.location && it.subtitle && / · /.test(it.subtitle)) {
      const sp = it.subtitle.split(' · ');
      const lastP = sp[sp.length - 1];
      if (/^[A-Z][a-zà-ÿ]+(?:\s[A-Z][a-zà-ÿ]+){0,2}$/.test(lastP) && !TITLE_WORDS.test(lastP) && !ORG_WORDS.test(lastP) && !SCHOOL_WORDS.test(lastP) && !DEGREE_WORDS.test(lastP)) { it.location = lastP; it.subtitle = sp.slice(0, -1).join(' · '); }
    }
    it._extra = extraDesc;
    return it;
  }

  const headerish = (l) => !l.bullet && l.text.length <= 95 && words(l.text).length <= 14 && !/[.!?]$/.test(l.text.replace(/\b(?:inc|ltd|co|corp|jr|sr|st|dr|llc)\.$/i, '')) && !/^[a-z]/.test(l.text);

  const sameIndent = (l, ref) => l.x == null || ref.x == null || Math.abs(l.x - ref.x) < 3.5 || (l.right != null && ref.right != null && l.colR && Math.abs(l.right - ref.right) < 3.5 && l.x > ref.x);
  function buildEntries(lines, type) {
    const allowSingle = type === 'education';
    const isAnchor = (l) => !l.bullet && (hasRange(l.text) || (allowSingle && l.text.length <= 90 && SINGLE_RE.test(l.text)));
    const anchors = [];
    lines.forEach((l, i) => { if (isAnchor(l)) anchors.push(i); });
    const items = [];
    if (anchors.length) {
      const starts = [];
      let floor = -1;
      for (const a of anchors) {
        let s = a;
        let j = a - 1;
        while (j > floor && a - j <= 2 && headerish(lines[j]) && !isAnchor(lines[j]) && sameIndent(lines[j], lines[a])) { s = j; j--; }
        // a line with bullets right before the anchor ends the previous entry
        starts.push(s);
        floor = a;
      }
      // Lines before the first entry start: treat as their own entry if they look like a header
      if (starts[0] > 0) {
        const pre = lines.slice(0, starts[0]);
        if (pre.some((l) => !l.bullet)) items.push(finishEntry(pre.filter((l) => !l.bullet).slice(0, 2), pre.filter((l, k) => l.bullet || k >= 2), type));
        else if (items.length === 0) starts[0] = 0;
      }
      for (let k = 0; k < starts.length; k++) {
        const s = starts[k], a = anchors[k], e = k + 1 < starts.length ? starts[k + 1] : lines.length;
        const header = lines.slice(s, a + 1);
        let i = a + 1;
        let pieceCount = header.reduce((n, l) => n + splitPieces(takeDates(l.text, allowSingle).rest).length, 0);
        while (i < e && headerish(lines[i]) && lines[i].text.length <= 80 && !isAnchor(lines[i]) && sameIndent(lines[i], lines[a])) {
          const t = lines[i].text;
          const loc = splitPieces(t).every(isLocation);
          if (loc || pieceCount < 2 || (type === 'education' && (DEGREE_WORDS.test(t) || SCHOOL_WORDS.test(t)) && pieceCount < 3)) { header.push(lines[i]); pieceCount += splitPieces(t).length; i++; }
          else break;
        }
        items.push(finishEntry(header, lines.slice(i, e), type));
      }
    } else {
      // No dates: a non-bullet header line (or two) followed by bullets / text
      let header = [], body = [];
      const flush = () => { if (header.length || body.length) items.push(finishEntry(header, body, type)); header = []; body = []; };
      for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        const newHeader = !l.bullet && headerish(l) && (body.length > 0 || header.length >= 2) && !(body.length && isContinuation(l, { b: body[body.length - 1].bullet, t: body[body.length - 1].text, tx: body[body.length - 1].textX }));
        if (newHeader) flush();
        if (!l.bullet && headerish(l) && body.length === 0 && header.length < 2) header.push(l);
        else body.push(l);
      }
      flush();
    }
    return items.filter((it) => it.title || it.subtitle || it.description);
  }
  function finishEntry(header, body, type) {
    const it = entryFromHeader(header, type);
    // "Junior Engineer – TechOps" / "Anunta Technology Services, Chennai, India": the second line is
    // the employer, and what we took for the employer is the team
    const b0 = body[0];
    if (type === 'experience' && b0 && !b0.bullet && it.title && !it.location && !ORG_WORDS.test(it.subtitle) && headerish(b0) && b0.text.length <= 90) {
      const ps = splitPieces(b0.text), loc = ps.findIndex(isLocation);
      let org = ps.filter((x, i) => i !== loc).join(', '), place = loc >= 0 ? ps[loc] : '';
      const m = !place && b0.text.match(/^(.+?),\s*([A-Z][\p{L} .'-]+,\s*[A-Z][\p{L} .'-]+)$/u);
      if (m && isLocation(m[2])) { org = m[1]; place = m[2]; }
      if (place && org && ORG_WORDS.test(org)) { if (it.subtitle) it.title += ', ' + it.subtitle; it.subtitle = org; it.location = place; body = body.slice(1); }
    }
    body = body.filter((l) => {
      const u = l.text.trim();
      if (!it.url && /^(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/\S*)?$/i.test(u) && !EMAIL_RE.test(u)) { it.url = cleanUrl(u); return false; }
      return true;
    });
    const desc = description(body);
    it.description = [it._extra.join(' · '), desc].filter(Boolean).join('\n');
    delete it._extra;
    if (!it.title && !it.subtitle && it.description && !/\n/.test(it.description) && it.description.length < 80) { it.title = it.description; it.description = ''; }
    return it;
  }

  function buildCompact(lines, type) {
    // header + bullets pattern → reuse entry logic; else one item per line
    const hasBullets = lines.some((l) => l.bullet), hasPlain = lines.some((l) => !l.bullet);
    if (hasBullets && hasPlain && lines.filter((l) => !l.bullet).length < lines.filter((l) => l.bullet).length && !lines[0].bullet) {
      return buildEntries(lines, type).map((it) => it);
    }
    const items = [];
    const ISSUER = /\b(amazon|aws|google|microsoft|coursera|udemy|udacity|linkedin|ibm|oracle|cisco|comptia|pmi|scrum\.org|scrum alliance|meta|salesforce|adobe|hubspot|edx|harvard|stanford|mit|isc2|isaca|axelos|red hat|vmware|tableau|nvidia|autodesk|apple|deeplearning\.ai)\b/i;
    for (const l of lines) {
      const last = items[items.length - 1];
      // a long title that wrapped onto the next line
      if (last && !l.bullet && /^[a-z]/.test(l.text) && !last.subtitle && !last.description && !last.end && last.title.length > 40) { last.title += ' ' + l.text; continue; }
      if (last && !l.bullet && /^[a-z(]/.test(l.text)) { last.description = (last.description ? last.description + ' ' : '') + l.text; continue; }
      const onlyDate = takeDates(l.text, true);
      if (last && !l.bullet && onlyDate.found && !onlyDate.rest) { if (!last.end && !last.start) { last.start = onlyDate.start; last.end = onlyDate.end; last.current = onlyDate.current; } continue; }
      if (last && !l.bullet && !last.subtitle && !last.description && splitPieces(l.text).length === 1 && (ORG_WORDS.test(l.text) || ISSUER.test(l.text)) && type !== 'references') { const d = takeDates(l.text, true); last.subtitle = d.found ? d.rest : l.text; if (d.found && !last.end) { last.end = d.end; last.start = d.start; } continue; }
      const it = entryFromHeader([l], type);
      it.description = it._extra.join(' · '); delete it._extra;
      if (type === 'references' && /available (up)?on request/i.test(l.text)) { it.title = l.text; it.subtitle = ''; }
      if (it.title || it.subtitle) items.push(it);
    }
    return items;
  }

  const LEVEL_WORDS = [
    [/native|bilingual|mother\s*tongue|first language|c2/i, 5], [/fluent|full professional|proficient|advanced|c1|expert/i, 4],
    [/professional working|professional|upper[\s-]?intermediate|b2|good|working/i, 3], [/intermediate|conversational|limited|b1|moderate/i, 2],
    [/basic|beginner|elementary|a1|a2|novice|learning/i, 1],
  ];
  function levelFrom(s) { for (const [re, v] of LEVEL_WORDS) if (re.test(s)) return v; const st = (s.match(/[★●■]/g) || []).length; if (st) return Math.min(5, st); const n = s.match(/(\d)\s*\/\s*5/); if (n) return +n[1]; const pc = s.match(/(\d{2,3})\s*%/); if (pc) return Math.max(1, Math.round(+pc[1] / 20)); return 0; }
  const stripLevel = (s) => s.replace(/\s*[(\-–—:,]\s*(native(?:\s*(?:or|\/)\s*bilingual)?(?: proficiency)?|bilingual|mother\s*tongue|fluent|full professional(?: proficiency)?|professional working(?: proficiency)?|professional|limited working(?: proficiency)?|elementary(?: proficiency)?|proficient|advanced|upper[\s-]?intermediate|intermediate|conversational|basic|beginner|expert|novice|[abc][12])\s*(proficiency)?\)?\s*$/i, '').replace(/\s*\(?\d\s*\/\s*5\)?\s*$/, '').replace(/\s*\(?\d{2,3}\s*%\)?\s*$/, '').replace(/[★☆●○■□]+/g, '').trim();

  function buildSkills(lines) {
    const items = [];
    const seen = new Set();
    const add = (title, keywords, level) => {
      title = stripEdges(title); if (!title || title.length > 60) return;
      const k = title.toLowerCase() + '|' + (keywords || '').toLowerCase(); if (seen.has(k)) return; seen.add(k);
      items.push({ id: uid(), title, level: level || 0, keywords: keywords || '' });
    };
    // merge wrapped category lines: "Languages: Python, Java," + "Go, Rust"
    const merged = [];
    for (const l of lines) {
      const prev = merged[merged.length - 1];
      if (prev && !l.bullet && (/[,;]$/.test(prev.text) || /^[a-z]/.test(l.text)) && !/^[^:]{2,40}:/.test(l.text)) prev.text += ' ' + l.text;
      else merged.push({ ...l });
    }
    for (const l of merged) {
      const cat = l.text.match(/^([^:：]{2,40})[:：]\s*(.+)$/);
      if (cat && !/https?$/i.test(cat[1])) {
        const kws = cat[2].split(/\s*(?:[,;|•·▪]|\t|\s{3,})\s*/).map((x) => stripEdges(x)).filter(Boolean);
        add(cat[1], kws.join(', '), 0);
        continue;
      }
      const parts = l.text.split(LIST_SPLIT).map((x) => x.trim()).filter(Boolean);
      for (const p of parts) {
        if (words(p).length > 7) { // a sentence — keep only if short-ish
          if (p.length <= 60) add(p, '', 0);
          continue;
        }
        add(stripLevel(p), '', levelFrom(p));
      }
    }
    return items;
  }
  const LEVEL_ONLY = /^(?:(?:native|bilingual|mother\s*tongue|fluent|full professional|professional working|limited working|elementary|professional|proficient|advanced|upper[\s-]?intermediate|intermediate|conversational|basic|beginner|expert|novice|[abc][12])(?:\s*(?:\/|or|&|and)\s*)?)+(?:\s*proficiency)?$/i;
  function buildLanguages(lines) {
    const items = [];
    const seen = new Set();
    const text = lines.map((l) => l.text).join('\n');
    const parts = text.split(/\s*(?:\n|[,;|•·▪]|\t|\s{3,})\s*/).map((x) => x.trim()).filter(Boolean);
    for (let i = 0; i < parts.length; i++) {
      let p = parts[i];
      // "English" then "(Native or Bilingual)" on the next line
      if (i + 1 < parts.length && /^\(.*\)$/.test(parts[i + 1])) { p += ' ' + parts[i + 1]; i++; }
      if ((/^\(.*\)$/.test(p) || LEVEL_ONLY.test(p.replace(/[()]/g, '').trim())) && items.length) { items[items.length - 1].level = levelFrom(p) || items[items.length - 1].level; continue; }
      const name = stripEdges(stripLevel(p).replace(/\(.*\)/, ''));
      if (!name || name.length > 30 || words(name).length > 3 || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      items.push({ id: uid(), title: name, level: levelFrom(p) || 3 });
    }
    return items;
  }
  function buildInterests(lines) {
    const items = [];
    const seen = new Set();
    for (const l of lines) for (const p of l.text.split(LIST_SPLIT)) {
      const t = stripEdges(p); if (!t || t.length > 50 || seen.has(t.toLowerCase())) continue; seen.add(t.toLowerCase());
      items.push({ id: uid(), title: t, keywords: '' });
    }
    return items;
  }

  /* ---------------- Main parse ---------------- */
  function parse(input, opts) {
    opts = opts || {};
    const lines = prepareLines(input);
    const sizes = lines.filter((l) => l.size).map((l) => Math.round(l.size * 2) / 2);
    let bodySize = 0;
    if (sizes.length > lines.length * 0.6) {
      const f = {}; sizes.forEach((s) => { f[s] = (f[s] || 0) + 1; });
      bodySize = +Object.entries(f).sort((a, b) => b[1] - a[1])[0][0];
    }
    const basics = { name: '', title: '', email: '', phone: '', location: '', website: '', linkedin: '', github: '', photo: '' };
    const allText = lines.map((l) => l.text).join('\n');
    const warnings = [];

    // ---- name
    let nameIdx = -1, nameSize = 0;
    if (bodySize) {
      let best = -1;
      lines.forEach((l, i) => { if (l.page === 1 && i < 16 && l.size > bodySize * 1.25 && l.size > best && nameLike(l.text)) { best = l.size; nameIdx = i; } });
      nameSize = best > 0 ? best : 0;
    }
    if (nameIdx < 0) {
      // score name candidates: position, what follows them, and which section they sit in
      let sec = '_top', best = 0;
      for (let i = 0; i < Math.min(lines.length, 45); i++) {
        const l = lines[i];
        const h = DICT[normH(l.text.replace(/[:：]$/, ''))];
        if (h && l.text.length < 40) { sec = h; continue; }
        const first = l.text.split(/\s*(?:\||•|·|\t|\s{3,}|\s[–—-]\s)\s*/)[0];
        if (!nameLike(first)) continue;
        const n1 = (lines[i + 1] || {}).text || '', n2 = (lines[i + 2] || {}).text || '';
        let sc = 1;
        if (sec === '_top' || sec === 'contact') sc += 3;
        if (i < 3) sc += 2;
        if (TITLE_WORDS.test(n1) || /\s(at|@)\s/.test(n1)) sc += 2;
        if (isLocation(n2) || isLocation(n1) || EMAIL_RE.test(n1 + n2) || digits(n1 + n2) >= 9) sc += 1;
        if (isAllCaps(first) && words(first).length >= 2) sc += 1;
        if (['skills', 'languages', 'interests', 'certifications'].includes(sec) && !(TITLE_WORDS.test(n1))) sc -= 3;
        if (!(sec === '_top' || sec === 'contact') && sc < 4) continue;
        if (sc > best) { best = sc; nameIdx = i; }
      }
      if (best < 2) nameIdx = -1;
    }
    if (nameIdx >= 0) {
      const l = lines[nameIdx];
      const nx = lines[nameIdx + 1];
      if (nx && nameLike(nx.text) && words(l.text).length + words(nx.text).length <= 4 && (!l.size || Math.abs((nx.size || 0) - l.size) < 0.6) && (l.size || isAllCaps(l.text))) { l.text = l.text + ' ' + nx.text; nx._used = true; }
      const parts = l.text.split(/\s*(?:\||•|·|\t|\s{3,}|\s[–—-]\s)\s*/).filter(Boolean);
      basics.name = nameLike(parts[0]) || parts[0];
      const restParts = parts.slice(1).filter((p) => !EMAIL_RE.test(p) && digits(p) < 7 && !findUrls(p).length && !LINKEDIN_RE.test(p));
      if (restParts.length && restParts[0].length < 60 && !isLocation(restParts[0])) basics.title = restParts[0];
      l._used = true;
    } else {
      warnings.push('Could not find your name — please check the Name field.');
      const f = lines[0];
      if (f && TITLE_WORDS.test(f.text) && words(f.text).length <= 6 && !EMAIL_RE.test(f.text)) { basics.title = f.text; f._used = true; }
    }
    if (!nameSize && nameIdx >= 0) nameSize = lines[nameIdx].size || 0;

    // ---- contact
    const em = allText.match(EMAIL_RE); if (em) basics.email = em[0];
    const li = allText.match(LINKEDIN_RE); if (li) basics.linkedin = cleanUrl(li[0]);
    const ghAll = allText.match(new RegExp(GITHUB_RE.source, 'gi')) || [];
    const ghProfile = ghAll.find((u) => /github\.com\/[^/\s]+\/?$/i.test(u)) || ghAll[0];
    if (ghProfile) basics.github = cleanUrl(ghProfile);
    const contactZone = lines.filter((l, i) => i < Math.max(12, nameIdx + 8));
    const zoneText = contactZone.map((l) => l.text).join('\n');
    basics.phone = findPhone(zoneText) || findPhone(allText.replace(/\b(19|20)\d{2}\s*[-–]\s*(19|20)\d{2}\b/g, ''));
    const site = findUrls(zoneText.replace(EMAIL_RE, ''))[0];
    if (site) basics.website = cleanUrl(site);

    // ---- title (line after the name)
    if (!basics.title && nameIdx >= 0) {
      for (let i = nameIdx + 1; i < Math.min(lines.length, nameIdx + 3); i++) {
        const t = lines[i].text;
        if (lines[i]._used) continue;
        const hh = headingOf(lines[i], { cur: '_top', bodySize, nameSize });
        if (hh && hh.type !== 'custom') break;
        if (EMAIL_RE.test(t) || digits(t) >= 7 || findUrls(t).length || LINKEDIN_RE.test(t) || hasRange(t) || /^(address|location|city|phone|mobile|email|e-mail|tel|dob|date of birth|nationality|gender)\s*[:\-]/i.test(t)) continue;
        if (t.length <= 70 && words(t).length <= 10 && !/[.!?]$/.test(t) && !isLocation(t)) {
          basics.title = t.replace(/\s*[|•·]\s*/g, ' · '); lines[i]._used = true;
          const nx = lines[i + 1];
          if (nx && isLocation(nx.text) && !basics.location) { basics.location = nx.text; nx._used = true; }
          break;
        }
      }
    }

    // ---- segment into blocks
    const blocks = [];
    let cur = { type: '_top', title: '', lines: [] };
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (l._used) continue;
      const next = lines[i + 1];
      const h = headingOf(l, { cur: cur.type, bodySize, nameSize: nameSize || 99, nextHasDate: next && hasRange(next.text) });
      if (h) {
        blocks.push(cur);
        cur = { type: h.type, title: h.title, lines: [] };
        if (h.rest) cur.lines.push({ ...l, text: h.rest, bullet: false });
        continue;
      }
      cur.lines.push(l);
    }
    blocks.push(cur);

    // ---- location & contact leftovers from top/contact blocks
    const contactLines = blocks.filter((b) => b.type === '_top' || b.type === 'contact').flatMap((b) => b.lines);
    const summaryFallback = [];
    for (const l of contactLines) {
      const pieces = l.text.split(/\s*(?:[|•·◦▪]|\t|\s{3,}|\s[–—]\s)\s*/).map((p) => p.trim()).filter(Boolean);
      let leftover = [];
      for (let p of pieces) {
        p = p.replace(/^(?:address|location|city|based in|lives? in)\s*[:\-]?\s*/i, '');
        if (EMAIL_RE.test(p) || LINKEDIN_RE.test(p) || GITHUB_RE.test(p) || (digits(p) >= 9 && findPhone(p)) || findUrls(p).length) {
          const r = stripEdges(p.replace(EMAIL_RE, '').replace(LINKEDIN_RE, '').replace(GITHUB_RE, '').replace(findPhone(p) || '\u0000', '').replace(URL_RE, '').replace(/\b(e-?mail|phone|mobile|tel|cell|linkedin|github|website|portfolio|web)\s*[:\-]?/gi, ''));
          if (r && !basics.location && isLocation(r)) basics.location = r;
          continue;
        }
        if (!basics.location && (isLocation(p) || LOC_WORD_RE.test(p))) { basics.location = p; continue; }
        leftover.push(p);
      }
      const lt = leftover.join(' ');
      if (lt && words(lt).length >= 8) summaryFallback.push({ ...l, text: lt });
      else if (lt && !basics.title && lt.length < 60 && !/\d{3}/.test(lt) && TITLE_WORDS.test(lt)) basics.title = lt;
    }
    if (!basics.location) {
      const m = contactLines.map((l) => l.text.trim()).find((s) => isLocation(s));
      if (m) basics.location = m;
    }

    // ---- convert blocks to sections
    const contentBlocks = blocks.filter((b) => b.type !== '_top' && b.type !== 'contact' && b.lines.length);
    if (summaryFallback.length && !contentBlocks.some((b) => b.type === 'summary')) contentBlocks.unshift({ type: 'summary', title: 'Profile', lines: summaryFallback });
    if (!blocks.some((b) => b.type !== '_top' && b.type !== 'contact')) warnings.push('No section headings were recognised. You can still pick a type for the text below.');
    return { basics, blocks: contentBlocks, warnings, lineCount: lines.length, text: lines.map((l) => (l.bullet ? '• ' : '') + l.text).join('\n') };
  }

  function buildSection(block) {
    const type = block.type;
    const sec = { id: uid(), type, title: block.title || defaultTitle(type), visible: true };
    const lines = block.lines;
    if (type === 'summary') { sec.content = paragraph(lines); return sec.content ? sec : null; }
    if (type === 'skills') sec.items = buildSkills(lines);
    else if (type === 'languages') sec.items = buildLanguages(lines);
    else if (type === 'interests') sec.items = buildInterests(lines);
    else if (COMPACT_TYPES.includes(type)) sec.items = buildCompact(lines, type);
    else sec.items = buildEntries(lines, ENTRY_TYPES.includes(type) ? type : 'custom');
    return sec.items && sec.items.length ? sec : null;
  }
  const DEFAULT_TITLES = { summary: 'Profile', experience: 'Experience', education: 'Education', projects: 'Projects', skills: 'Skills', languages: 'Languages', certifications: 'Certifications', awards: 'Awards', volunteer: 'Volunteering', publications: 'Publications', references: 'References', interests: 'Interests', custom: 'Additional' };
  const defaultTitle = (t) => DEFAULT_TITLES[t] || 'Section';

  function build(parsed) {
    const sections = [];
    for (const b of parsed.blocks) { if (b.type === 'skip') continue; const s = buildSection(b); if (s) sections.push(s); }
    return { basics: Object.assign({}, parsed.basics), sections };
  }

  /* plain text → line objects */
  function textToLines(text) {
    return String(text || '').replace(/\r\n?/g, '\n').split('\n').map((raw) => {
      const md = raw.match(/^\s{0,3}(#{1,6})\s+(.*)$/);
      if (md) return { text: md[2].replace(/\*\*/g, ''), heading: md[1].length <= 2 };
      if (/^\s*(=+|-{3,}|_{3,})\s*$/.test(raw)) return { text: '' };
      return { text: raw.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/(^|\s)[*_]([^*_]+)[*_](?=\s|$)/g, '$1$2').replace(/^\s*[*_]+\s*$/, '') };
    });
  }

  const api = { parse, build, buildSection, textToLines, takeDates, toDate, DICT_SRC, defaultTitle };
  root.RFParser = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
