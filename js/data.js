/* CVilized — data, schemas, icons, sample content */
(function () {
  'use strict';

  const I = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;

  const ICONS = {
    mail: I('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>'),
    phone: I('<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>'),
    pin: I('<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>'),
    globe: I('<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'),
    linkedin: I('<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>'),
    github: I('<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>'),
    plus: I('<path d="M5 12h14"/><path d="M12 5v14"/>'),
    trash: I('<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>'),
    copy: I('<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>'),
    up: I('<path d="m18 15-6-6-6 6"/>'),
    down: I('<path d="m6 9 6 6 6-6"/>'),
    right: I('<path d="m9 18 6-6-6-6"/>'),
    left: I('<path d="m15 18-6-6 6-6"/>'),
    grip: I('<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>'),
    eye: I('<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>'),
    eyeoff: I('<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/>'),
    undo: I('<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>'),
    redo: I('<path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/>'),
    download: I('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>'),
    upload: I('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>'),
    palette: I('<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>'),
    file: I('<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/>'),
    chart: I('<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>'),
    x: I('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
    sun: I('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-14.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>'),
    moon: I('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>'),
    zoomin: I('<circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="11" x2="11" y1="8" y2="14"/><line x1="8" x2="14" y1="11" y2="11"/>'),
    zoomout: I('<circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="8" x2="14" y1="11" y2="11"/>'),
    layout: I('<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>'),
    sparkles: I('<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>'),
    check: I('<path d="M20 6 9 17l-5-5"/>'),
    alert: I('<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>'),
    edit: I('<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>'),
    home: I('<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>'),
    grid: I('<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>'),
    printer: I('<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>'),
    type: I('<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" x2="15" y1="20" y2="20"/><line x1="12" x2="12" y1="4" y2="20"/>'),
    user: I('<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),
    briefcase: I('<rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>'),
    grad: I('<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>'),
    code: I('<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>'),
    star: I('<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>'),
    award: I('<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>'),
    lang: I('<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>'),
    heart: I('<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>'),
    book: I('<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>'),
    users: I('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
    list: I('<line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/>'),
    bold: I('<path d="M14 12a4 4 0 0 0 0-8H6v8"/><path d="M15 20a4 4 0 0 0 0-8H6v8Z"/>'),
    italic: I('<line x1="19" x2="10" y1="4" y2="4"/><line x1="14" x2="5" y1="20" y2="20"/><line x1="15" x2="9" y1="4" y2="20"/>'),
    link: I('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'),
    more: I('<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>'),
    search: I('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
    target: I('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>'),
    image: I('<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>'),
    fit: I('<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>'),
    shield: I('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>'),
    zap: I('<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>'),
    folder: I('<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/>'),
    keyboard: I('<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>'),
    lock: I('<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
    letter: I('<path d="M4 4h16v16H4z"/><path d="M8 8h8M8 12h8M8 16h5"/>'),
  };

  /* ---------- Section types ---------- */
  // field: [key, label, kind, opts]
  const SECTION_TYPES = {
    summary: { label: 'Profile Summary', icon: 'user', kind: 'text', placeholder: 'A 2–4 sentence pitch: who you are, years of experience, your strongest skills, and the value you bring.' },
    experience: {
      label: 'Work Experience', icon: 'briefcase', kind: 'entries', itemLabel: 'position',
      fields: [['title', 'Job title', 'text', { ph: 'Senior Software Engineer' }], ['subtitle', 'Company', 'text', { ph: 'Acme Inc.' }],
        ['start', 'Start date', 'month'], ['end', 'End date', 'month', { current: true }], ['location', 'Location', 'text', { ph: 'San Francisco, CA' }], ['url', 'Link', 'text', { ph: 'company.com' }],
        ['description', 'Description', 'rich', { ph: '- Led a team of 5 engineers to ship...\n- Reduced page load time by 40%...' }]],
    },
    education: {
      label: 'Education', icon: 'grad', kind: 'entries', itemLabel: 'school',
      fields: [['title', 'Degree', 'text', { ph: 'B.Sc. Computer Science' }], ['subtitle', 'School', 'text', { ph: 'University of Michigan' }],
        ['start', 'Start date', 'month'], ['end', 'End date', 'month', { current: true }], ['location', 'Location', 'text'], ['url', 'Link', 'text'],
        ['description', 'Description', 'rich', { ph: 'GPA 3.8/4.0 · Dean\'s List · Relevant coursework...' }]],
    },
    projects: {
      label: 'Projects', icon: 'code', kind: 'entries', itemLabel: 'project',
      fields: [['title', 'Project name', 'text'], ['subtitle', 'Role / Tech stack', 'text'], ['start', 'Start date', 'month'], ['end', 'End date', 'month', { current: true }],
        ['url', 'Link', 'text', { ph: 'github.com/you/project' }], ['description', 'Description', 'rich']],
    },
    skills: {
      label: 'Skills', icon: 'zap', kind: 'skills', itemLabel: 'skill',
      fields: [['title', 'Skill / Category', 'text', { ph: 'JavaScript' }], ['level', 'Level', 'level'], ['keywords', 'Keywords (comma separated)', 'tags', { ph: 'React, Node.js, TypeScript' }]],
    },
    languages: {
      label: 'Languages', icon: 'lang', kind: 'skills', itemLabel: 'language', levelLabels: ['', 'Elementary', 'Limited working', 'Professional', 'Full professional', 'Native / Bilingual'],
      fields: [['title', 'Language', 'text', { ph: 'Spanish' }], ['level', 'Proficiency', 'level']],
    },
    certifications: {
      label: 'Certifications', icon: 'award', kind: 'entries', itemLabel: 'certificate', compact: true,
      fields: [['title', 'Certificate', 'text', { ph: 'AWS Solutions Architect' }], ['subtitle', 'Issuer', 'text', { ph: 'Amazon Web Services' }], ['end', 'Date', 'month'], ['url', 'Link', 'text'], ['description', 'Description', 'rich']],
    },
    awards: {
      label: 'Awards & Honors', icon: 'star', kind: 'entries', itemLabel: 'award', compact: true,
      fields: [['title', 'Award', 'text'], ['subtitle', 'Awarded by', 'text'], ['end', 'Date', 'month'], ['description', 'Description', 'rich']],
    },
    volunteer: {
      label: 'Volunteering', icon: 'heart', kind: 'entries', itemLabel: 'role',
      fields: [['title', 'Role', 'text'], ['subtitle', 'Organization', 'text'], ['start', 'Start date', 'month'], ['end', 'End date', 'month', { current: true }], ['location', 'Location', 'text'], ['description', 'Description', 'rich']],
    },
    publications: {
      label: 'Publications', icon: 'book', kind: 'entries', itemLabel: 'publication', compact: true,
      fields: [['title', 'Title', 'text'], ['subtitle', 'Publisher / Journal', 'text'], ['end', 'Date', 'month'], ['url', 'Link', 'text'], ['description', 'Summary', 'rich']],
    },
    references: {
      label: 'References', icon: 'users', kind: 'entries', itemLabel: 'reference', compact: true,
      fields: [['title', 'Name', 'text'], ['subtitle', 'Position & Company', 'text'], ['location', 'Contact (email / phone)', 'text'], ['description', 'Note', 'rich']],
    },
    interests: {
      label: 'Interests', icon: 'heart', kind: 'tags', itemLabel: 'interest',
      fields: [['title', 'Interest', 'text', { ph: 'Photography' }], ['keywords', 'Details (comma separated)', 'tags']],
    },
    custom: {
      label: 'Custom Section', icon: 'list', kind: 'entries', itemLabel: 'entry',
      fields: [['title', 'Title', 'text'], ['subtitle', 'Subtitle', 'text'], ['start', 'Start date', 'month'], ['end', 'End date', 'month', { current: true }], ['location', 'Location', 'text'], ['url', 'Link', 'text'], ['description', 'Description', 'rich']],
    },
  };

  const SIDE_TYPES = ['skills', 'languages', 'interests', 'certifications', 'awards', 'references'];

  /* ---------- Fonts ---------- */
  const FONTS = {
    'Inter': { g: 'Inter:wght@400;500;600;700;800', cat: 'sans' },
    'Roboto': { g: 'Roboto:wght@400;500;700;900', cat: 'sans' },
    'Open Sans': { g: 'Open+Sans:wght@400;600;700;800', cat: 'sans' },
    'Lato': { g: 'Lato:wght@400;700;900', cat: 'sans' },
    'Montserrat': { g: 'Montserrat:wght@400;500;600;700;800', cat: 'sans' },
    'Poppins': { g: 'Poppins:wght@400;500;600;700;800', cat: 'sans' },
    'Raleway': { g: 'Raleway:wght@400;500;600;700;800', cat: 'sans' },
    'Nunito': { g: 'Nunito:wght@400;600;700;800', cat: 'sans' },
    'Work Sans': { g: 'Work+Sans:wght@400;500;600;700', cat: 'sans' },
    'DM Sans': { g: 'DM+Sans:wght@400;500;700', cat: 'sans' },
    'Rubik': { g: 'Rubik:wght@400;500;600;700', cat: 'sans' },
    'IBM Plex Sans': { g: 'IBM+Plex+Sans:wght@400;500;600;700', cat: 'sans' },
    'Source Sans 3': { g: 'Source+Sans+3:wght@400;600;700', cat: 'sans' },
    'Space Grotesk': { g: 'Space+Grotesk:wght@400;500;600;700', cat: 'sans' },
    'Josefin Sans': { g: 'Josefin+Sans:wght@400;600;700', cat: 'sans' },
    'Manrope': { g: 'Manrope:wght@400;500;600;700;800', cat: 'sans' },
    'Outfit': { g: 'Outfit:wght@400;500;600;700', cat: 'sans' },
    'Merriweather': { g: 'Merriweather:wght@400;700;900', cat: 'serif' },
    'Playfair Display': { g: 'Playfair+Display:wght@400;600;700;800', cat: 'serif' },
    'Lora': { g: 'Lora:wght@400;500;600;700', cat: 'serif' },
    'EB Garamond': { g: 'EB+Garamond:wght@400;500;600;700', cat: 'serif' },
    'Libre Baskerville': { g: 'Libre+Baskerville:wght@400;700', cat: 'serif' },
    'PT Serif': { g: 'PT+Serif:wght@400;700', cat: 'serif' },
    'Crimson Pro': { g: 'Crimson+Pro:wght@400;500;600;700', cat: 'serif' },
    'Cormorant Garamond': { g: 'Cormorant+Garamond:wght@400;500;600;700', cat: 'serif' },
    'JetBrains Mono': { g: 'JetBrains+Mono:wght@400;500;700', cat: 'mono' },
    /* recruiter-standard fonts (installed on every computer, safest for ATS) */
    'Arial': { cat: 'sans', stack: "Arial, 'Liberation Sans', Helvetica, sans-serif" },
    'Calibri': { g: 'Carlito:wght@400;700', cat: 'sans', stack: "Calibri, Carlito, 'Segoe UI', Arial, sans-serif" },
    'Georgia': { cat: 'serif', stack: "Georgia, 'Times New Roman', serif" },
    'Times New Roman': { cat: 'serif', stack: "'Times New Roman', Times, 'Liberation Serif', serif" },
  };

  const PALETTE = ['#2563eb', '#0ea5e9', '#0891b2', '#0d9488', '#059669', '#16a34a', '#65a30d', '#ca8a04', '#ea580c', '#dc2626', '#e11d48', '#db2777', '#c026d3', '#7c3aed', '#4f46e5', '#1e3a8a', '#7c2d12', '#334155', '#111827', '#000000'];

  /* ---------- Writing helpers ---------- */
  const ACTION_VERBS = {
    Leadership: ['Led', 'Directed', 'Spearheaded', 'Orchestrated', 'Mentored', 'Championed', 'Supervised', 'Headed', 'Mobilized', 'Coached'],
    Achievement: ['Achieved', 'Exceeded', 'Delivered', 'Surpassed', 'Earned', 'Won', 'Attained', 'Secured', 'Outperformed', 'Captured'],
    Improvement: ['Optimized', 'Streamlined', 'Accelerated', 'Reduced', 'Increased', 'Boosted', 'Enhanced', 'Revamped', 'Modernized', 'Transformed'],
    Creation: ['Built', 'Designed', 'Developed', 'Launched', 'Created', 'Engineered', 'Architected', 'Pioneered', 'Established', 'Introduced'],
    Analysis: ['Analyzed', 'Evaluated', 'Assessed', 'Forecasted', 'Identified', 'Investigated', 'Measured', 'Modeled', 'Audited', 'Quantified'],
    Communication: ['Presented', 'Negotiated', 'Persuaded', 'Authored', 'Collaborated', 'Facilitated', 'Partnered', 'Advised', 'Consulted', 'Influenced'],
  };

  const WEAK_PHRASES = ['responsible for', 'duties included', 'helped with', 'worked on', 'in charge of', 'tasked with', 'assisted with', 'participated in', 'involved in', 'various', 'etc', 'hard worker', 'team player', 'go-getter', 'detail-oriented', 'think outside the box', 'synergy'];

  const STOPWORDS = new Set('a an the and or but if then else for to of in on at by with from as is are was were be been being this that these those it its we you your our their they them he she his her i me my will would should could can may might must shall do does did done have has had having not no nor so than too very just also into over under about above below between through during before after while within without across per via etc able ability across all any each every both such other more most some own same new including include includes based well within work working role team teams strong excellent experience years year plus who what when where which why how using use used etc. e.g. i.e. job position candidate candidates company looking seeking ideal required requirements preferred qualifications responsibilities responsibility opportunity apply skills knowledge understanding environment etc us one two three across ensure make makes like great good hiring hire hired bonus build building join joining help helping looking must nice ideally hands-on daily day days week weeks month months want wants need needs get getting take part full time remote hybrid office salary benefits equal employer applicants application apply applying successful someone people person us'.split(' '));

  /* ---------- Sample resume ---------- */
  const uid = () => Math.random().toString(36).slice(2, 10);

  function sampleResume() {
    return {
      basics: {
        name: 'Jordan Rivera', title: 'Senior Product Engineer', email: 'jordan.rivera@email.com', phone: '+1 (555) 214-7788',
        location: 'Austin, TX', website: 'jordanrivera.dev', linkedin: 'linkedin.com/in/jordanrivera', github: 'github.com/jrivera', photo: '',
      },
      sections: [
        { id: uid(), type: 'summary', title: 'Profile', visible: true, content: 'Product-minded engineer with **8+ years** building fast, accessible web platforms used by millions. Known for turning ambiguous problems into shipped products and mentoring high-performing teams.' },
        { id: uid(), type: 'experience', title: 'Experience', visible: true, items: [
          { id: uid(), title: 'Senior Product Engineer', subtitle: 'Northwind Labs', location: 'Austin, TX', start: '2021-03', end: '', current: true, url: '',
            description: '- Led a 6-person squad rebuilding the checkout flow, lifting conversion by **18%** and adding $4.2M in annual revenue\n- Architected a design-system library adopted by 14 product teams, cutting UI development time by 35%\n- Introduced performance budgets and edge caching, reducing p95 page load from 3.1s to 1.2s' },
          { id: uid(), title: 'Software Engineer II', subtitle: 'Brightpath Health', location: 'Remote', start: '2018-06', end: '2021-02', current: false, url: '',
            description: '- Built a HIPAA-compliant patient portal serving 1.2M monthly users with 99.95% uptime\n- Automated release pipeline with GitHub Actions, shrinking deploy time from 45 to 8 minutes' },
          { id: uid(), title: 'Frontend Developer', subtitle: 'Pixel & Pine Agency', location: 'Denver, CO', start: '2016-07', end: '2018-05', current: false, url: '',
            description: '- Delivered 30+ responsive sites and web apps for retail and travel clients' },
        ] },
        { id: uid(), type: 'education', title: 'Education', visible: true, items: [
          { id: uid(), title: 'B.S. Computer Science', subtitle: 'University of Colorado Boulder', location: 'Boulder, CO', start: '2012-08', end: '2016-05', current: false, url: '', description: 'Magna Cum Laude · GPA 3.8/4.0' },
        ] },
        { id: uid(), type: 'projects', title: 'Projects', visible: true, items: [
          { id: uid(), title: 'OpenMetrics Dashboard', subtitle: 'Creator · TypeScript, D3, Postgres', start: '2022-01', end: '', current: true, url: 'github.com/jrivera/openmetrics',
            description: 'Open-source analytics dashboard with **2.4k GitHub stars** and 40+ contributors.' },
        ] },
        { id: uid(), type: 'skills', title: 'Skills', visible: true, items: [
          { id: uid(), title: 'TypeScript', level: 5, keywords: '' },
          { id: uid(), title: 'React / Next.js', level: 5, keywords: '' },
          { id: uid(), title: 'Node.js', level: 4, keywords: '' },
          { id: uid(), title: 'GraphQL', level: 4, keywords: '' },
          { id: uid(), title: 'AWS & Docker', level: 4, keywords: '' },
          { id: uid(), title: 'System Design', level: 4, keywords: '' },
          { id: uid(), title: 'Accessibility', level: 3, keywords: '' },
        ] },
        { id: uid(), type: 'certifications', title: 'Certifications', visible: true, items: [
          { id: uid(), title: 'AWS Certified Developer', subtitle: 'Amazon Web Services', end: '2023-04', url: '', description: '' },
        ] },
        { id: uid(), type: 'languages', title: 'Languages', visible: true, items: [
          { id: uid(), title: 'English', level: 5 }, { id: uid(), title: 'Spanish', level: 4 },
        ] },
      ],
    };
  }

  function blankResume() {
    return {
      basics: { name: '', title: '', email: '', phone: '', location: '', website: '', linkedin: '', github: '', photo: '' },
      sections: [
        { id: uid(), type: 'summary', title: 'Profile', visible: true, content: '' },
        { id: uid(), type: 'experience', title: 'Experience', visible: true, items: [] },
        { id: uid(), type: 'education', title: 'Education', visible: true, items: [] },
        { id: uid(), type: 'skills', title: 'Skills', visible: true, items: [] },
      ],
    };
  }

  window.RF = Object.assign(window.RF || {}, { ICONS, SECTION_TYPES, SIDE_TYPES, FONTS, PALETTE, ACTION_VERBS, WEAK_PHRASES, STOPWORDS, sampleResume, blankResume, uid });
})();
