/* CVilized — template presets + resume renderer */
(function () {
  'use strict';
  const { ICONS, SECTION_TYPES, SIDE_TYPES, FONTS } = window.RF;

  /* ---------- Template presets ----------
     Every template is a preset of design options; users can tweak each option afterwards. */
  const T = (id, name, cats, o) => ({ id, name, cats, ...o });
  const TEMPLATES = [

    /* ---- ATS-optimised: one column, real-text headings, plain skills — each with its own look ---- */
    T('standard', 'Standard', ['ATS-Friendly','Professional','Minimal'], { ats: true, layout: 'single', skill: 'text', header: 'left', title: 'rule', date: 'right', bullet: 'disc', font: 'Arial', head: 'Arial', accent: '#000000', size: 10.5, desc: 'The plain, proven format every ATS reads first time.' }),
    T('recruiter', 'Recruiter’s Pick', ['ATS-Friendly','Professional'], { ats: true, layout: 'single', skill: 'text', header: 'center', title: 'center-rule', date: 'right', bullet: 'disc', font: 'Calibri', head: 'Calibri', accent: '#9a3412', size: 11, desc: 'Centred name, headings framed by fine rules, warm rust accent.' }),
    T('banker', 'Wall Street', ['ATS-Friendly','Executive','Professional'], { ats: true, layout: 'single', skill: 'text', header: 'center', title: 'smallcaps', date: 'right', bullet: 'square', font: 'Times New Roman', head: 'Times New Roman', accent: '#000000', size: 10.5, margin: 15, desc: 'Finance-standard serif with small-caps headings.' }),
    T('consultant', 'Consultant', ['ATS-Friendly','Professional','Executive'], { ats: true, layout: 'single', skill: 'text', header: 'stacked', title: 'ink', date: 'right', bullet: 'dash', font: 'Arial', head: 'Georgia', accent: '#1f3a5f', desc: 'Big Georgia name over a heavy navy rule.' }),
    T('engineer', 'Engineer', ['ATS-Friendly','Tech'], { ats: true, layout: 'single', skill: 'text', header: 'rule-top', title: 'band', date: 'right', bullet: 'square', font: 'Roboto', head: 'Roboto', accent: '#0b57d0', size: 10, desc: 'Blue top edge and shaded heading bands for tech roles.' }),
    T('analyst', 'Analyst', ['ATS-Friendly','Professional','Tech'], { ats: true, layout: 'single', skill: 'text', header: 'left', title: 'band', date: 'right', bullet: 'square', font: 'Lato', head: 'Lato', accent: '#166534', desc: 'Green heading bands and a strong name for data and finance roles.' }),
    T('manager', 'Manager', ['ATS-Friendly','Professional','Executive'], { ats: true, layout: 'single', skill: 'text', header: 'center', title: 'topline', date: 'below', bullet: 'disc', font: 'Source Sans 3', head: 'Source Sans 3', accent: '#1e40af', desc: 'Bold rule above each heading, dates under each role.' }),
    T('principal', 'Principal', ['ATS-Friendly','Executive'], { ats: true, layout: 'single', skill: 'text', header: 'left', title: 'smallcaps', date: 'right', bullet: 'dash', font: 'Open Sans', head: 'Merriweather', accent: '#7c2d12', desc: 'Merriweather small caps and a rust name for senior roles.' }),
    T('clinician', 'Clinician', ['ATS-Friendly','Professional'], { ats: true, layout: 'single', skill: 'text', header: 'rule-top', title: 'bar', date: 'right', bullet: 'disc', font: 'Open Sans', head: 'Open Sans', accent: '#0e7490', desc: 'Teal edge and side-bar headings for healthcare roles.' }),
    T('graduate', 'Graduate', ['ATS-Friendly','Student'], { ats: true, layout: 'single', skill: 'text', header: 'center', title: 'band', date: 'right', bullet: 'dash', font: 'Calibri', head: 'Calibri', accent: '#475569', size: 11, desc: 'Friendly grey bands — a clean first résumé.' }),
    T('operations', 'Operations', ['ATS-Friendly','Professional'], { ats: true, layout: 'single', skill: 'text', header: 'stacked', title: 'topline', date: 'below', bullet: 'dash', font: 'IBM Plex Sans', head: 'IBM Plex Sans', accent: '#334155', desc: 'Heavy slate rules and dates under each role for long careers.' }),
    T('plaintext', 'Plain Text', ['ATS-Friendly','Minimal'], { ats: true, layout: 'single', skill: 'text', header: 'minimal', title: 'rule', date: 'right', bullet: 'dash', font: 'Arial', head: 'Arial', accent: '#000000', size: 10, desc: 'Zero design risk. Pure, perfectly parsable text.' }),
    T('modernats', 'Modern ATS', ['ATS-Friendly','Modern'], { ats: true, layout: 'single', skill: 'text', header: 'stacked', title: 'ink', date: 'right', bullet: 'disc', font: 'Manrope', head: 'Manrope', accent: '#2563eb', desc: 'Contemporary type and short blue heading marks.' }),
    T('boardroom', 'Boardroom', ['ATS-Friendly','Executive'], { ats: true, layout: 'single', skill: 'text', header: 'center', title: 'double', date: 'right', bullet: 'square', font: 'Georgia', head: 'Georgia', accent: '#111827', size: 10.5, desc: 'Double-ruled executive format for VP and C-level roles.' }),
    T('federal', 'Federal', ['ATS-Friendly','Professional','Academic'], { ats: true, layout: 'single', skill: 'text', header: 'left', title: 'topline', date: 'below', bullet: 'disc', font: 'Times New Roman', head: 'Times New Roman', accent: '#000000', size: 11, margin: 19.1, desc: 'Detailed, conservative format for the public sector.' }),
    T('scientist', 'Researcher', ['ATS-Friendly','Academic','Tech'], { ats: true, layout: 'single', skill: 'text', header: 'stacked', title: 'center-rule', date: 'right', bullet: 'disc', font: 'Source Sans 3', head: 'Libre Baskerville', accent: '#5b21b6', desc: 'Baskerville name over a violet rule for research roles.' }),
    T('aurora', 'Aurora', ['Modern', 'Creative'], { layout: 'side-left', side: 'dark', header: 'side', title: 'caps-line', skill: 'bars', date: 'right', font: 'Poppins', head: 'Poppins', accent: '#2563eb', showPhoto: true, photo: 'circle', desc: 'Bold blue sidebar with photo and skill bars.' }),
    T('harvard', 'Harvard', ['ATS-Friendly', 'Professional', 'Academic'], { layout: 'single', header: 'center', title: 'underline', skill: 'text', date: 'right', font: 'EB Garamond', head: 'EB Garamond', accent: '#111111', size: 11, desc: 'The timeless Ivy League format recruiters trust.' }),
    T('metro', 'Metro', ['Modern', 'Professional'], { layout: 'single', header: 'banner', title: 'bar', skill: 'tags', date: 'right', font: 'Montserrat', head: 'Montserrat', accent: '#0f766e', desc: 'Full-width colour banner with clean sections.' }),
    T('executive', 'Executive', ['Executive', 'Professional'], { layout: 'single', header: 'split', title: 'double', skill: 'grid', date: 'right', font: 'Lato', head: 'Playfair Display', accent: '#7c2d12', desc: 'Refined serif headings for senior leaders.' }),
    T('silicon', 'Silicon', ['Tech', 'Modern'], { layout: 'side-right', side: 'plain', header: 'left', title: 'caps-line', skill: 'tags', date: 'right', font: 'IBM Plex Sans', head: 'Space Grotesk', accent: '#7c3aed', desc: 'Two-column layout built for engineers.' }),
    T('nordic', 'Nordic', ['Minimal', 'ATS-Friendly'], { layout: 'single', header: 'minimal', title: 'plain', skill: 'text', date: 'right', font: 'Inter', head: 'Inter', accent: '#334155', desc: 'Quiet, airy and ruthlessly simple.' }),
    T('timeline', 'Timeline Pro', ['Modern', 'Creative'], { layout: 'single', header: 'left', title: 'dot', skill: 'dots', date: 'timeline', font: 'Nunito', head: 'Nunito', accent: '#db2777', desc: 'Vertical timeline that tells your career story.' }),
    T('cascade', 'Cascade', ['Modern', 'Professional'], { layout: 'side-left', side: 'light', header: 'side', title: 'pill', skill: 'bars', date: 'right', font: 'Lato', head: 'Lato', accent: '#0ea5e9', showPhoto: true, photo: 'rounded', desc: 'Soft tinted sidebar with pill headings.' }),
    T('oxford', 'Oxford', ['Academic', 'ATS-Friendly', 'Professional'], { layout: 'single', header: 'center', title: 'caps-line', skill: 'text', date: 'right', font: 'Source Sans 3', head: 'Libre Baskerville', accent: '#1e3a8a', desc: 'Scholarly and structured, ideal for CVs.' }),
    T('vertex', 'Vertex', ['Modern', 'Executive'], { layout: 'side-right', side: 'dark', header: 'left', title: 'bar', skill: 'bars', date: 'right', font: 'Raleway', head: 'Raleway', accent: '#1f2937', desc: 'Charcoal right rail with crisp typography.' }),
    T('coral', 'Coral', ['Creative', 'Modern'], { layout: 'single', header: 'banner', title: 'pill', skill: 'dots', date: 'right', font: 'DM Sans', head: 'DM Sans', accent: '#f43f5e', showPhoto: true, photo: 'circle', desc: 'Warm, friendly and full of personality.' }),
    T('graphite', 'Graphite', ['Professional', 'Modern'], { layout: 'side-left', side: 'dark', header: 'left', title: 'underline', skill: 'bars', date: 'right', font: 'Roboto', head: 'Roboto', accent: '#374151', desc: 'Neutral dark sidebar that suits any industry.' }),
    T('ivy', 'Ivy', ['Professional', 'Academic'], { layout: 'single', header: 'center', title: 'double', skill: 'text', date: 'right', font: 'Lora', head: 'Lora', accent: '#166534', desc: 'Classic serif elegance in deep green.' }),
    T('pulse', 'Pulse', ['Modern', 'Creative'], { layout: 'side-left', side: 'plain', header: 'banner', title: 'bar', skill: 'bars', date: 'below', font: 'Rubik', head: 'Rubik', accent: '#ea580c', desc: 'Energetic banner + two columns.' }),
    T('zen', 'Zen', ['Minimal', 'Modern'], { layout: 'single', header: 'left', title: 'plain', skill: 'text', date: 'left', font: 'Work Sans', head: 'Work Sans', accent: '#64748b', desc: 'Dates in the margin, calm whitespace.' }),
    T('monarch', 'Monarch', ['Executive', 'Professional'], { layout: 'side-left', side: 'light', header: 'side', title: 'double', skill: 'dots', date: 'right', font: 'Open Sans', head: 'Merriweather', accent: '#92400e', showPhoto: true, photo: 'circle', desc: 'Stately serif with a warm parchment rail.' }),
    T('quartz', 'Quartz', ['Modern', 'Professional'], { layout: 'single', header: 'split', title: 'boxed', skill: 'tags', date: 'right', font: 'IBM Plex Sans', head: 'IBM Plex Sans', accent: '#4f46e5', desc: 'Boxed headings with a modern grid feel.' }),
    T('horizon', 'Horizon', ['Creative', 'Modern'], { layout: 'side-right', side: 'plain', header: 'banner-light', title: 'caps-line', skill: 'dots', date: 'right', font: 'Josefin Sans', head: 'Josefin Sans', accent: '#0891b2', showPhoto: true, photo: 'circle', desc: 'Light banner, airy geometric type.' }),
    T('compact', 'Compact ATS', ['ATS-Friendly', 'Minimal'], { bullet: 'square', layout: 'single', header: 'left', title: 'underline', skill: 'text', date: 'right', font: 'Open Sans', head: 'Open Sans', accent: '#000000', size: 9.5, margin: 13, gap: 10, desc: 'Dense one-pager that parses perfectly.' }),
    T('ember', 'Ember', ['Modern', 'Creative'], { layout: 'side-right', side: 'light', header: 'left', title: 'caps-line', skill: 'bars', date: 'right', font: 'Montserrat', head: 'Montserrat', accent: '#b91c1c', desc: 'Crimson accents with a tinted right rail.' }),
    T('sapphire', 'Sapphire', ['Professional', 'Modern'], { layout: 'side-left', side: 'dark', header: 'side', title: 'bar', skill: 'dots', date: 'right', font: 'Source Sans 3', head: 'Source Sans 3', accent: '#1d4ed8', showPhoto: true, photo: 'square', desc: 'Corporate navy with a square portrait.' }),
    T('mint', 'Mint', ['Modern', 'Creative'], { layout: 'single', header: 'left', title: 'pill', skill: 'tags', date: 'timeline', font: 'Poppins', head: 'Poppins', accent: '#059669', desc: 'Fresh green timeline with rounded tags.' }),
    T('classic', 'Classic Serif', ['ATS-Friendly', 'Professional'], { bullet: 'square', layout: 'single', header: 'stacked', title: 'topline', skill: 'text', date: 'right', font: 'PT Serif', head: 'PT Serif', accent: '#000000', desc: 'Traditional black & white résumé.' }),
    T('studio', 'Studio', ['Creative'], { layout: 'side-left', side: 'dark', header: 'side', title: 'dot', skill: 'bars', date: 'below', font: 'Space Grotesk', head: 'Space Grotesk', accent: '#eab308', sideBg: '#111111', showPhoto: true, photo: 'square', desc: 'Black and yellow — for designers who stand out.' }),
    T('lumen', 'Lumen', ['Modern', 'Professional'], { layout: 'single', header: 'banner-light', title: 'underline', skill: 'bars', date: 'right', font: 'Nunito', head: 'Nunito', accent: '#6d28d9', desc: 'Lavender header with balanced spacing.' }),
    T('atlas', 'Atlas', ['Professional'], { layout: 'side-left', side: 'plain', header: 'center', title: 'underline', skill: 'text', date: 'below', font: 'Lato', head: 'Lato', accent: '#0f172a', sideW: 30, desc: 'Centered header with a slim info column.' }),
    T('berlin', 'Berlin', ['Modern', 'Minimal'], { layout: 'single', header: 'left', title: 'boxed', skill: 'grid', date: 'right', font: 'Rubik', head: 'Rubik', accent: '#dc2626', desc: 'Swiss-inspired, strong red section blocks.' }),
    T('kyoto', 'Kyoto', ['Minimal', 'Creative'], { layout: 'single', header: 'minimal', title: 'plain', skill: 'text', date: 'left', font: 'Crimson Pro', head: 'Crimson Pro', accent: '#9f1239', size: 11, desc: 'Editorial serif with a margin timeline.' }),
    T('pinnacle', 'Pinnacle', ['Executive'], { layout: 'single', header: 'banner', title: 'double', skill: 'grid', date: 'right', font: 'Lato', head: 'Playfair Display', accent: '#0f172a', desc: 'Midnight banner for C-suite presence.' }),
    T('developer', 'Developer', ['Tech'], { layout: 'side-right', side: 'plain', header: 'left', title: 'caps-line', skill: 'tags', date: 'right', font: 'Inter', head: 'JetBrains Mono', accent: '#16a34a', desc: 'Monospace headings — terminal chic.' }),
    T('clarity', 'Clarity', ['Professional', 'ATS-Friendly'], { layout: 'single', header: 'stacked', title: 'bar', skill: 'text', date: 'right', font: 'DM Sans', head: 'DM Sans', accent: '#0284c7', desc: 'Bold sky-blue rule header, ATS-safe body.' }),
    T('blossom', 'Blossom', ['Creative', 'Modern'], { layout: 'side-left', side: 'light', header: 'side', title: 'pill', skill: 'dots', date: 'right', font: 'Nunito', head: 'Nunito', accent: '#be185d', showPhoto: true, photo: 'circle', desc: 'Rosy sidebar with friendly rounded type.' }),
    T('slate', 'Slate', ['Professional', 'Tech'], { layout: 'side-right', side: 'dark', header: 'left', title: 'underline', skill: 'bars', date: 'right', font: 'Inter', head: 'Inter', accent: '#475569', desc: 'Cool slate rail, modern sans.' }),
    T('prime', 'Prime', ['Professional', 'ATS-Friendly'], { bullet: 'dash', layout: 'single', header: 'center', title: 'ink', skill: 'grid', date: 'right', font: 'Open Sans', head: 'Montserrat', accent: '#0d9488', desc: 'Teal-accented all-rounder.' }),
    T('scholar', 'Scholar', ['Academic'], { layout: 'single', header: 'left', title: 'underline', skill: 'text', date: 'right', font: 'Lora', head: 'Lora', accent: '#1e40af', desc: 'Academic CV with publications in mind.' }),
    T('velocity', 'Velocity', ['Modern', 'Tech'], { layout: 'side-left', side: 'light', header: 'banner', title: 'bar', skill: 'bars', date: 'right', font: 'Poppins', head: 'Poppins', accent: '#4338ca', desc: 'Indigo banner over a tinted sidebar.' }),
    T('onyx', 'Onyx', ['Creative', 'Executive'], { layout: 'side-left', side: 'dark', header: 'side', title: 'caps-line', skill: 'dots', date: 'right', font: 'Raleway', head: 'Raleway', accent: '#ef4444', sideBg: '#0a0a0a', showPhoto: true, photo: 'circle', desc: 'Jet-black sidebar with a red pop.' }),
    T('freshgrad', 'Fresh Graduate', ['Student', 'Modern'], { layout: 'single', header: 'center', title: 'pill', skill: 'tags', date: 'right', font: 'Poppins', head: 'Poppins', accent: '#0ea5e9', desc: 'Perfect first résumé for students & interns.' }),
    T('medic', 'Medic', ['Professional', 'ATS-Friendly'], { bullet: 'dash', layout: 'single', header: 'rule-top', title: 'band', skill: 'grid', date: 'right', font: 'Open Sans', head: 'Open Sans', accent: '#0e7490', desc: 'Trustworthy layout for healthcare roles.' }),
    T('popart', 'Marketing Pop', ['Creative'], { layout: 'side-right', side: 'light', header: 'banner', title: 'pill', skill: 'dots', date: 'right', font: 'Rubik', head: 'Rubik', accent: '#f97316', showPhoto: true, photo: 'rounded', desc: 'Punchy orange for marketing & sales.' }),
    T('legal', 'Counsel', ['Executive', 'ATS-Friendly'], { bullet: 'dash', layout: 'single', header: 'center', title: 'center-rule', skill: 'text', date: 'right', font: 'EB Garamond', head: 'EB Garamond', accent: '#1f2937', size: 11.5, desc: 'Formal format for law & finance.' }),
    T('aqua', 'Aqua', ['Modern', 'Creative'], { layout: 'side-right', side: 'light', header: 'left', title: 'dot', skill: 'bars', date: 'timeline', font: 'Work Sans', head: 'Work Sans', accent: '#0891b2', desc: 'Ocean-blue timeline with a soft rail.' }),
    T('manhattan', 'Manhattan', ['Executive', 'Modern'], { layout: 'side-left', side: 'dark', header: 'banner', title: 'underline', skill: 'bars', date: 'right', font: 'Manrope', head: 'Manrope', accent: '#0f172a', sideBg: '#1e293b', desc: 'Skyline-dark banner and rail.' }),
    T('sienna', 'Sienna', ['Creative', 'Professional'], { layout: 'single', header: 'split', title: 'caps-line', skill: 'dots', date: 'below', font: 'Outfit', head: 'Cormorant Garamond', accent: '#a16207', showPhoto: true, photo: 'circle', desc: 'Earthy gold with a high-fashion serif.' }),
    T('orbit', 'Orbit', ['Tech', 'Modern'], { layout: 'single', header: 'banner', title: 'boxed', skill: 'tags', date: 'timeline', font: 'Outfit', head: 'Outfit', accent: '#7c3aed', desc: 'Violet banner and a modern timeline.' }),
    T('ledger', 'Ledger', ['Professional', 'ATS-Friendly'], { layout: 'single', header: 'left', title: 'highlight', skill: 'text', date: 'right', font: 'Manrope', head: 'Manrope', accent: '#15803d', desc: 'Highlighted headings for finance & ops.' }),
    T('canvas', 'Canvas', ['Creative', 'Student'], { layout: 'side-left', side: 'light', header: 'banner-light', title: 'highlight', skill: 'tags', date: 'below', font: 'Outfit', head: 'Outfit', accent: '#c026d3', showPhoto: true, photo: 'circle', desc: 'Playful magenta for creative portfolios.' }),
    T('summit', 'Summit', ['Executive', 'Professional'], { layout: 'side-right', side: 'plain', header: 'split', title: 'double', skill: 'grid', date: 'right', font: 'Source Sans 3', head: 'Merriweather', accent: '#1e3a8a', desc: 'Measured two-column executive brief.' }),
  ];

  const RETIRED = ['timeline', 'coral', 'pulse', 'studio', 'mint', 'blossom', 'onyx', 'popart', 'canvas', 'aqua', 'orbit', 'sienna', 'horizon', 'lumen', 'velocity', 'berlin', 'kyoto'];
  TEMPLATES.forEach((t) => { if (RETIRED.includes(t.id)) t.retired = true; if (t.cats.includes('ATS-Friendly') && t.layout === 'single') t.ats = true; });
  const ORDER = ['aurora', 'standard', 'executive', 'engineer', 'silicon', 'consultant', 'harvard', 'analyst', 'metro', 'recruiter', 'cascade', 'principal', 'graphite', 'manager', 'nordic', 'clinician', 'vertex', 'banker', 'oxford', 'modernats', 'monarch', 'operations', 'sapphire', 'boardroom', 'quartz', 'graduate', 'ember', 'scientist', 'slate', 'federal', 'ivy', 'plaintext'];
  TEMPLATES.sort((x, y) => { const i = ORDER.indexOf(x.id), j = ORDER.indexOf(y.id); return (i < 0 ? 999 : i) - (j < 0 ? 999 : j); });
  const ALL_TEMPLATES = TEMPLATES.slice();
  const ACTIVE = TEMPLATES.filter((t) => !t.retired);
  const CATEGORIES = ['All', 'Professional', 'Modern', 'Creative', 'Minimal', 'Executive', 'ATS-Friendly', 'Tech', 'Academic', 'Student'];

  const DEFAULT_SETTINGS = {
    templateId: 'aurora', accent: '#2563eb', sideBg: '', fontBody: 'Poppins', fontHead: 'Poppins', fontSize: 10, lineHeight: 1.4,
    margin: 14, sectionGap: 12, layout: 'side-left', side: 'dark', header: 'side', titleStyle: 'caps-line', skillStyle: 'bars', dateStyle: 'right',
    photoShape: 'circle', showPhoto: true, paper: 'a4', dateFormat: 'MMM YYYY', showIcons: true, sideWidth: 33, presentLabel: 'Present',
    marginY: null, bulletStyle: 'disc', pageNumbers: 'off', runHeader: false, keepTogether: true,
  };

  function settingsFromTemplate(t, base) {
    const s = Object.assign({}, DEFAULT_SETTINGS, base || {});
    Object.assign(s, {
      templateId: t.id, accent: t.accent, sideBg: t.sideBg || '', fontBody: t.font, fontHead: t.head || t.font,
      layout: t.layout, side: t.side || 'plain', header: t.header, titleStyle: t.title, skillStyle: t.skill, dateStyle: t.date,
      photoShape: t.photo || 'circle', sideWidth: t.sideW || 33, ats: !!t.ats, bulletStyle: t.bullet || 'disc',
    });
    if (t.ats) { s.showIcons = false; s.showPhoto = false; } else if (!base || base.ats) s.showIcons = true;
    if (!base) {
      s.showPhoto = !!t.showPhoto && !t.ats; s.fontSize = t.size || 10; s.margin = t.margin || 14; s.marginY = t.margin || 14; s.sectionGap = t.gap || 12;
    } else {
      if (t.size) s.fontSize = t.size;
      if (t.showPhoto) s.showPhoto = true;
    }
    return s;
  }

  /* ---------- Fonts loader ---------- */
  const loadedFonts = new Set(), fontSheets = [];
  function ensureFont(name) {
    if (!name || loadedFonts.has(name) || !FONTS[name] || !FONTS[name].g) return;
    loadedFonts.add(name);
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${FONTS[name].g}&display=swap`;
    fontSheets.push(new Promise((r) => { l.onload = l.onerror = r; }));
    document.head.appendChild(l);
  }
  /* Resolves once every font the element uses has really arrived. document.fonts.ready alone is not
     enough: it is already resolved when a stylesheet or a font file has not been requested yet.
     Returns the web fonts that could not be loaded. */
  async function fontsReady(el) {
    if (!document.fonts || !document.fonts.load) return [];
    const limit = (p) => Promise.race([p, new Promise((r) => setTimeout(r, 12000))]);
    await limit(Promise.all(fontSheets));
    const use = new Map();
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.data.trim()) continue;
      const cs = getComputedStyle(n.parentElement), k = `${cs.fontStyle}|${cs.fontWeight}|${cs.fontFamily}`;
      if (!use.has(k)) use.set(k, { cs, t: new Set() });
      for (const c of n.data + n.data.toUpperCase()) use.get(k).t.add(c);
    }
    const missing = new Set();
    await Promise.all([...use.values()].map(async ({ cs, t }) => {
      const name = cs.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '');
      let got = null;
      try { got = await limit(document.fonts.load(`${cs.fontStyle} ${cs.fontWeight} 16px ${cs.fontFamily}`, [...t].join(''))); } catch (e) { /* counted below */ }
      // Calibri and friends have a "stack": the installed font or its web twin, either is fine
      if (FONTS[name] && FONTS[name].g && !FONTS[name].stack && !(got && got.length)) missing.add(name);
    }));
    await limit(document.fonts.ready);
    return [...missing];
  }
  const fontStack = (n) => {
    if (FONTS[n] && FONTS[n].stack) return FONTS[n].stack;
    const c = FONTS[n] ? FONTS[n].cat : 'sans';
    const fb = c === 'serif' ? "Georgia, 'Times New Roman', serif" : c === 'mono' ? 'ui-monospace, Consolas, monospace' : "system-ui, 'Segoe UI', Helvetica, Arial, sans-serif";
    return `'${n}', ${fb}`;
  };

  /* ---------- Text helpers ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const href = (u) => { u = String(u || '').trim(); if (!u) return ''; if (/^(https?:|mailto:|tel:)/i.test(u)) return u; return 'https://' + u; };
  function inline(s) {
    let h = esc(s);
    h = h.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => `<a href="${esc(href(u))}">${t}</a>`);
    h = h.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    h = h.replace(/(^|[^*\w])\*(?=\S)([^*]*[^*\s])\*(?![\w*])/g, '$1<em>$2</em>');
    h = h.replace(/(^|\W)__(?=\S)(.+?)__(?!\w)/g, '$1<u>$2</u>');
    return h;
  }
  function rich(text) {
    if (!text || !String(text).trim()) return '';
    const lines = String(text).split(/\r?\n/);
    let out = '', inList = false;
    for (const raw of lines) {
      const line = raw.trim();
      const m = line.match(/^([-•*▪◦]|\d+[.)])\s+(.*)$/);
      if (m) { if (!inList) { out += '<ul>'; inList = true; } out += `<li>${inline(m[2])}</li>`; }
      else { if (inList) { out += '</ul>'; inList = false; } if (line) out += `<p>${inline(line)}</p>`; }
    }
    if (inList) out += '</ul>';
    return out;
  }
  const plain = (s) => String(s || '').replace(/\*\*/g, '').replace(/(^|\W)__(?=\S)(.+?)__(?!\w)/g, '$1$2').replace(/(^|[^*\w])\*(?=\S)([^*]*[^*\s])\*(?![\w*])/g, '$1$2').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1');

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function fmtDate(v, fmt) {
    if (!v) return '';
    const m = String(v).match(/^(\d{4})-(\d{2})$/);
    if (!m) return String(v);
    const y = m[1], mo = parseInt(m[2], 10) - 1;
    if (!MONTHS[mo]) return y;
    switch (fmt) {
      case 'MM/YYYY': return `${m[2]}/${y}`;
      case 'YYYY': return y;
      case 'MMMM YYYY': return `${MONTHS[mo]} ${y}`;
      case "MMM 'YY": return `${MONTHS[mo].slice(0, 3)} '${y.slice(2)}`;
      default: return `${MONTHS[mo].slice(0, 3)} ${y}`;
    }
  }
  function dateRange(it, s) {
    const a = fmtDate(it.start, s.dateFormat);
    const b = it.current ? (s.presentLabel || 'Present') : fmtDate(it.end, s.dateFormat);
    if (a && b) return `${a} – ${b}`;
    return a || b || '';
  }

  /* ---------- Section renderers ---------- */
  function levelHtml(level, style, labels) {
    const lv = Math.max(0, Math.min(5, +level || 0));
    if (!lv) return '';
    if (style === 'bars') return `<div class="r-bar"><i style="width:${lv * 20}%"></i></div>`;
    if (style === 'dots') return `<div class="r-dots">${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= lv ? 'on' : ''}"></i>`).join('')}</div>`;
    if (labels) return `<span class="r-lvl-label">${labels[lv]}</span>`;
    return '';
  }

  function renderSkills(sec, s) {
    const def = SECTION_TYPES[sec.type];
    const items = (sec.items || []).filter((i) => i.title || i.keywords);
    if (!items.length) return '';
    let style = s.skillStyle;
    const labels = def.levelLabels;
    if (sec.type === 'languages' && (style === 'tags' || style === 'text' || style === 'grid')) {
      return `<div class="r-langs ${style === 'grid' ? 'r-grid' : ''}">${items.map((i) => `<div class="r-lang"><span class="r-skill-name">${inline(i.title)}</span>${i.level ? `<span class="r-lvl-label">${labels[i.level]}</span>` : ''}</div>`).join('')}</div>`;
    }
    const hasKw = items.some((i) => i.keywords && String(i.keywords).trim());
    if (style === 'tags') {
      if (hasKw) return items.map((i) => `<div class="r-skillgroup"><div class="r-skill-name">${inline(i.title)}</div><div class="r-tags">${kw(i.keywords).map((k) => `<span class="r-tag">${esc(k)}</span>`).join('')}</div></div>`).join('');
      return `<div class="r-tags">${items.map((i) => `<span class="r-tag">${inline(i.title)}</span>`).join('')}</div>`;
    }
    if (style === 'text') {
      if (hasKw) return `<div class="r-skilltext">${items.map((i) => `<div><strong>${inline(i.title)}${kw(i.keywords).length ? ':' : ''}</strong> ${esc(kw(i.keywords).join(', '))}</div>`).join('')}</div>`;
      return `<div class="r-skilltext"><p>${items.map((i) => inline(i.title)).join('<span class="r-sep"> • </span>')}</p></div>`;
    }
    if (style === 'grid') {
      return `<div class="r-grid">${items.map((i) => `<div class="r-griditem"><span class="r-skill-name">${inline(i.title)}</span>${kw(i.keywords).length ? `<span class="r-skill-kw">${esc(kw(i.keywords).join(', '))}</span>` : ''}</div>`).join('')}</div>`;
    }
    return `<div class="r-skills">${items.map((i) => `<div class="r-skill"><div class="r-skill-row"><span class="r-skill-name">${inline(i.title)}</span>${style === 'dots' ? levelHtml(i.level, 'dots') : ''}</div>${style === 'bars' ? levelHtml(i.level, 'bars') : ''}${kw(i.keywords).length ? `<div class="r-skill-kw">${esc(kw(i.keywords).join(', '))}</div>` : ''}</div>`).join('')}</div>`;
  }
  const kw = (k) => String(k || '').split(',').map((x) => x.trim()).filter(Boolean);

  function renderTags(sec) {
    const items = (sec.items || []).filter((i) => i.title);
    if (!items.length) return '';
    return `<div class="r-tags r-interests">${items.map((i) => `<span class="r-tag">${inline(i.title)}${kw(i.keywords).length ? ` <small>(${esc(kw(i.keywords).join(', '))})</small>` : ''}</span>`).join('')}</div>`;
  }

  function renderEntries(sec, s) {
    const def = SECTION_TYPES[sec.type];
    const items = (sec.items || []).filter((i) => i.title || i.subtitle || i.description);
    if (!items.length) return '';
    return items.map((it) => {
      const date = dateRange(it, s);
      const link = it.url ? `<a class="r-link" href="${esc(href(it.url))}">${esc(it.url.replace(/^https?:\/\//, ''))}</a>` : '';
      const sub = [it.subtitle ? inline(it.subtitle) : '', s.dateStyle !== 'right' && it.location ? `<span class="r-loc-inline">${esc(it.location)}</span>` : ''].filter(Boolean).join('<span class="r-dot-sep"> · </span>');
      const meta = `${date ? `<div class="r-date">${esc(date)}</div>` : ''}${s.dateStyle === 'right' && it.location ? `<div class="r-loc">${esc(it.location)}</div>` : ''}`;
      return `<div class="r-item ${def.compact ? 'r-compact' : ''}" data-iid="${esc(it.id)}">
        ${s.dateStyle === 'left' || s.dateStyle === 'timeline' ? `<div class="r-item-side">${meta}</div>` : ''}
        <div class="r-item-body">
          <div class="r-item-head">
            <div class="r-item-main">
              ${it.title ? `<div class="r-item-title">${inline(it.title)}</div>` : ''}
              ${sub ? `<div class="r-item-sub">${sub}</div>` : ''}
            </div>
            ${s.dateStyle === 'right' && meta ? `<div class="r-item-meta">${meta}</div>` : ''}
          </div>
          ${s.dateStyle === 'below' && meta ? `<div class="r-item-meta r-meta-below">${meta}</div>` : ''}
          ${link ? `<div class="r-item-link">${link}</div>` : ''}
          ${it.description ? `<div class="r-desc">${rich(it.description)}</div>` : ''}
        </div>
      </div>`;
    }).join('');
  }

  function renderSection(sec, s) {
    if (sec.visible === false) return '';
    const def = SECTION_TYPES[sec.type];
    if (!def) return '';
    let body = '';
    if (def.kind === 'text') body = rich(sec.content) ? `<div class="r-desc r-summary">${rich(sec.content)}</div>` : '';
    else if (def.kind === 'skills') body = renderSkills(sec, s);
    else if (def.kind === 'tags') body = renderTags(sec);
    else body = renderEntries(sec, s);
    if (!body) return '';
    return `<section class="r-section r-s-${sec.type}" data-sid="${esc(sec.id)}"><h2 class="r-title"><span>${esc(sec.title || def.label)}</span></h2><div class="r-sbody">${body}</div></section>`;
  }

  /* ---------- Header ---------- */
  function contactItems(b) {
    return [
      ['mail', b.email, b.email ? 'mailto:' + b.email : ''], ['phone', b.phone, b.phone ? 'tel:' + b.phone.replace(/[^\d+]/g, '') : ''],
      ['pin', b.location, ''], ['globe', b.website, href(b.website)], ['linkedin', b.linkedin, href(b.linkedin)], ['github', b.github, href(b.github)],
    ].concat((b.extra || []).filter((x) => x && x.value).map((x) => ['link', x.value, href(x.value)])).filter((x) => x[1]);
  }
  function contactHtml(b, s, vertical) {
    const items = contactItems(b);
    if (!items.length) return '';
    return `<ul class="r-contact ${vertical ? 'r-contact-v' : ''}">${items.map(([ic, v, h]) => `<li>${s.showIcons ? `<span class="r-ic">${ICONS[ic]}</span>` : ''}${h ? `<a href="${esc(h)}">${esc(v)}</a>` : `<span>${esc(v)}</span>`}</li>`).join('')}</ul>`;
  }
  function photoHtml(b, s) {
    if (!s.showPhoto) return '';
    const initials = (b.name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
    return `<div class="r-photo r-photo-${esc(s.photoShape)}" data-edit="basics">${b.photo ? `<img src="${esc(b.photo)}" alt="">` : `<span>${esc(initials || '•')}</span>`}</div>`;
  }
  function headerHtml(b, s, inSide) {
    return `<header class="r-header" data-edit="basics">
      ${photoHtml(b, s)}
      <div class="r-id">
        <h1 class="r-name">${esc(b.name || 'Your Name')}</h1>
        ${b.title ? `<div class="r-role">${esc(b.title)}</div>` : ''}
      </div>
      ${inSide ? '' : contactHtml(b, s, false)}
    </header>`;
  }

  /* ---------- Main renderer ---------- */
  // an accent that is hard to see on the sidebar colour is not used there
  function contrast(a, b) {
    const lum = (h) => { const n = parseInt(String(h).slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].reduce((t, v, i) => { v /= 255; return t + (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][i]; }, 0); };
    const x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  function paperDims(p) { return p === 'letter' ? { w: 215.9, h: 279.4 } : { w: 210, h: 297 }; }

  function renderResume(data, s, opts) {
    opts = opts || {};
    s = Object.assign({}, DEFAULT_SETTINGS, s);
    ensureFont(s.fontBody); ensureFont(s.fontHead);
    const b = data.basics || {};
    const layout = s.layout;
    const hasSide = layout !== 'single';
    let header = s.header;
    if (header === 'side' && !hasSide) header = 'left';
    const sections = (data.sections || []).filter((x) => x.visible !== false);
    const sideSecs = [], mainSecs = [];
    for (const sec of sections) {
      const col = sec.column || (SIDE_TYPES.includes(sec.type) ? 'side' : 'main');
      if (hasSide && col === 'side') sideSecs.push(sec); else mainSecs.push(sec);
    }
    const sideBg = s.side === 'dark' ? (s.sideBg || s.accent) : '';
    const dims = paperDims(s.paper);
    const style = [
      `--accent:${s.accent}`, sideBg ? `--side-bg:${sideBg}` : '', `--fb:${fontStack(s.fontBody)}`, `--fh:${fontStack(s.fontHead)}`,
      `--fs:${s.fontSize}pt`, `--lh:${s.lineHeight}`, `--m:${s.margin}mm`, `--my:${s.marginY == null || s.marginY === '' ? s.margin : s.marginY}mm`, `--gap:${s.sectionGap}pt`, `--side-w:${s.sideWidth}%`,
      `--page-w:${dims.w}mm`, `--page-h:${dims.h}mm`, `--pages:${opts.pages || 1}`,
    ].filter(Boolean).join(';');
    const attrs = `data-layout="${layout}" data-side="${hasSide ? s.side : 'none'}" data-header="${header}" data-title="${s.titleStyle}" data-skill="${s.skillStyle}" data-date="${s.dateStyle}"${s.side === 'dark' && s.sideBg && contrast(s.accent, s.sideBg) >= 3 ? ' data-sidebg="custom"' : ''}${s.ats ? ' data-ats="1"' : ''} data-bullet="${esc(s.bulletStyle || 'disc')}"`;
    const main = mainSecs.map((x) => renderSection(x, s)).join('');
    const side = sideSecs.map((x) => renderSection(x, s)).join('');
    const fullHeader = header === 'banner' || header === 'banner-light' || (hasSide && s.side === 'plain' && header !== 'side');
    let inner;
    if (!hasSide) {
      inner = `${fullHeader ? headerHtml(b, s) : ''}<div class="r-flow">${fullHeader ? '' : headerHtml(b, s)}${main}</div>`;
    } else {
      const sideTop = header === 'side' ? `${headerHtml(b, s, true)}${contactItems(b).length ? `<section class="r-section r-s-contact" data-edit="basics"><h2 class="r-title"><span>Contact</span></h2><div class="r-sbody">${contactHtml(b, s, true)}</div></section>` : ''}` : '';
      inner = `${fullHeader ? headerHtml(b, s) : ''}<div class="r-cols">
        <aside class="r-side">${sideTop}${side}</aside>
        <main class="r-main">${!fullHeader && header !== 'side' ? headerHtml(b, s) : ''}${main}</main>
      </div>`;
    }
    return `<div class="resume tpl-${esc(s.templateId)}" style="${esc(style)}" ${attrs}>${inner}</div>`;
  }

  /* Checks a document that came from storage or a backup file: fills in what is missing and drops
     values the editor cannot use, so a damaged or hand-edited file can never break the page. */
  function cleanSettings(raw) {
    const s = Object.assign({}, DEFAULT_SETTINGS, raw && typeof raw === 'object' ? raw : {});
    const num = { fontSize: [7, 14], lineHeight: [1, 2.2], margin: [4, 40], marginY: [4, 40], sectionGap: [0, 40], sideWidth: [20, 50] };
    for (const [k, v] of Object.entries(s)) {
      const def = DEFAULT_SETTINGS[k];
      if (num[k]) { const n = parseFloat(v); s[k] = Number.isFinite(n) ? Math.min(num[k][1], Math.max(num[k][0], n)) : def; }
      else if (k === 'accent' || k === 'sideBg') { if (!/^#[0-9a-f]{6}$/i.test(v)) s[k] = def; }
      else if (k === 'fontBody' || k === 'fontHead') { if (!FONTS[v]) s[k] = def; }
      else if (k === 'dateFormat') { if (!['MMM YYYY', 'MMMM YYYY', 'MM/YYYY', "MMM 'YY", 'YYYY'].includes(v)) s[k] = def; }
      else if (k === 'presentLabel') s[k] = String(v == null ? '' : v).slice(0, 40);
      else if (typeof def === 'boolean' || k === 'ats') s[k] = !!v;
      else if (!/^[\w-]{1,30}$/.test(v)) { if (def === undefined) delete s[k]; else s[k] = def; }
    }
    return s;
  }
  function cleanData(raw) {
    const str = (v) => (v == null || typeof v === 'object' ? '' : String(v));
    const id = (v) => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : window.RF.uid());
    const b = Object.assign({}, raw && raw.basics);
    for (const k of ['name', 'title', 'email', 'phone', 'location', 'website', 'linkedin', 'github', 'photo']) b[k] = str(b[k]);
    if (!/^data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(b.photo)) b.photo = '';
    b.extra = Array.isArray(b.extra) ? b.extra.filter((x) => x && x.value).map((x) => ({ value: str(x.value) })) : [];
    const sections = (raw && Array.isArray(raw.sections) ? raw.sections : []).filter((x) => x && typeof x === 'object').map((x) => {
      const type = Object.prototype.hasOwnProperty.call(SECTION_TYPES, x.type) ? x.type : 'custom';
      const sec = Object.assign({}, x, { id: id(x.id), type, title: str(x.title), visible: x.visible !== false });
      if (SECTION_TYPES[type].kind === 'text') { sec.content = str(x.content); return sec; }
      sec.items = (Array.isArray(x.items) ? x.items : []).filter((i) => i && typeof i === 'object').map((i) => {
        const it = Object.assign({}, i, { id: id(i.id) });
        for (const k of Object.keys(it)) if (!['id', 'current', 'level'].includes(k)) it[k] = str(it[k]);
        if ('level' in it) it.level = Math.max(0, Math.min(5, Math.round(+it.level) || 0));
        if ('current' in it) it.current = !!it.current;
        return it;
      });
      return sec;
    });
    return { basics: b, sections };
  }

  window.RF = Object.assign(window.RF, { cleanSettings, cleanData, TEMPLATES: ACTIVE, ALL_TEMPLATES, CATEGORIES, DEFAULT_SETTINGS, settingsFromTemplate, renderResume, renderSection, fontStack, ensureFont, fontsReady, esc, inline, rich, plain, fmtDate, dateRange, paperDims, contactItems, kw, href });
})();
