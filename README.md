# CVilized — Resume Builder

A fast, private, open-source resume builder that runs entirely in the browser. No build step, no sign-up, no backend, no ads, no tracking.

## Privacy

Your résumé never leaves your device. There are no analytics, ads, cookies or accounts; everything is saved in your browser's `localStorage`, and **Erase my data** in the footer deletes it all. A Content-Security-Policy blocks the page from contacting any host except the font and library CDNs it needs. See [PRIVACY.md](PRIVACY.md) for exactly what is stored and which services are contacted.

## License

Copyright © 2026 iboopathiraja. Licensed under the [GNU Affero General Public License, version 3 only](LICENSE) (AGPL-3.0-only). You're free to use, modify and redistribute it, but if you distribute it, or run a modified version as a website, you must offer its users the complete source code under the same licence. Versions released before this change remain available under the MIT License.

Contributions are welcome: keep it dependency-free and never add code that sends user data off the device.

## Run it

Open `index.html` directly in a browser, or serve the folder (recommended):

```
npx http-server -p 5178 -c-1
```

Then visit http://localhost:5178.

## Features

- **Smart import** of an existing résumé — PDF (including two-column layouts and LinkedIn exports), Word .docx (styles, lists, tables, header parts), TXT, Markdown, RTF, pasted text, and images or scanned PDFs via on-device OCR. A review screen shows every detected field next to the extracted text so you can fix anything before importing. Uses free open-source libraries (pdf.js, JSZip, Tesseract.js) loaded from a CDN only when needed; nothing is uploaded.
- **Editorial, animated design**: split-text reveals, a live template stage with pointer tilt, marquee, sticky scroll story, template rail, interactive bento demos, counters, magnetic buttons, scroll progress, light/dark themes, and `prefers-reduced-motion` support.

- **47 templates** (26 of them single-column and ATS-friendly) in 9 categories (Professional, Modern, Creative, Minimal, Executive, ATS-Friendly, Tech, Academic, Student) with live thumbnails, search and filters.
- **Live preview** on real A4 / US Letter pages, with page-break guides, zoom and fit-to-screen. Click anything in the preview to jump to it in the editor.
- **Guided editor**: personal details with photo upload (auto-cropped), 12 section types (summary, experience, education, projects, skills, languages, certifications, awards, volunteering, publications, references, interests, custom). Drag-and-drop reordering, duplicate, hide/show, rename sections, move sections between columns, bulk-add skills.
- **Writing helpers**: bold / italic / link / bullet toolbar, action-verb picker, one-click tidy, word counts.
- **Design controls**: accent and sidebar colours, 3 layouts, 3 sidebar styles, 9 header styles, 16 section-title styles, 5 skill displays, 4 date layouts, 30 fonts, font size, line spacing, margins, section spacing, photo shape, date formats, and an automatic **Fit to one page**.
- **Analyzer**: writing checks (contact details, summary length, quantified achievements, action verbs, weak phrases, date order, bullet length and more) with **Fix** buttons, plus 10 separate layout checks for applicant tracking systems. The score is our own checklist, not one employers see.
- **Job match**: paste a job description to see which of its skills and requirements your résumé covers. Pay, perks and equal-opportunity text are ignored.
- **What the employer’s system sees**: makes the real PDF, reads it back twice (following the columns, and straight across the page like simple software), compares the result with what you typed and offers fixes. Also tests any PDF made elsewhere.
- **Tailored versions**: make a copy of a résumé for one job, compare it with the main one line by line, and pull over changed contact details.
- **Application log**: company, role, link, status, dates, follow-ups and notes. Marking an application as sent freezes a copy of the exact résumé. CSV export, and one backup file for all résumés and applications.
- **Export**: one-click PDF (made in the browser: selectable text, embedded fonts, live links, exact paper size), Word (real .docx, no tables or text boxes), Markdown, plain text, JSON backup / import, copy to clipboard.
- Undo/redo history, autosave to `localStorage` (safe with several tabs open), multiple resumes, dark mode, keyboard shortcuts, mobile edit/preview toggle.

## Structure

| File | Purpose |
| --- | --- |
| `index.html` | App shell |
| `css/app.css` | App UI (light/dark themes, responsive layout, print rules) |
| `css/resume.css` | Resume document styles shared by preview, thumbnails and print |
| `js/data.js` | Icons, section schemas, fonts, palette, writing helpers, sample content |
| `js/templates.js` | Template presets and the resume renderer |
| `js/analyzer.js` | Writing checks |
| `js/keywords.js` | Job-description skill list and matching |
| `js/exporters.js` | PDF / Markdown / text export |
| `js/docx.js` | Word (.docx) export |
| `js/pdf.js` | PDF export: draws the paginated page into a PDF with pdf-lib |
| `js/parser.js` | Résumé text parser (headings, contacts, dates, entries, skills, languages) — also runs in Node |
| `js/importer.js` | File reading (PDF columns, DOCX XML, RTF, OCR) and the import review screen |
| `js/readback.js` | Reads a finished PDF back and compares it with the résumé |
| `js/jobs.js` | Tailored versions, application log, full backup and restore |
| `js/motion.js` | Scroll reveals, split text, tilt, magnetic buttons, sticky story, rails |
| `js/app.js` | Router, home page, template gallery, editor |

To add a template, add a `T(...)` preset to `TEMPLATES` in `js/templates.js` (and optional `.tpl-<id>` flourishes in `css/resume.css`).

## Deploy

Every push to `main` publishes the site to https://cvilized.pages.dev through GitHub Actions (`.github/workflows/deploy.yml`). It stops if a script has a syntax error, and it sets the `?v=` numbers in `index.html` itself so browsers fetch the new files. It needs a `CLOUDFLARE_API_TOKEN` repository secret with the Cloudflare Pages: Edit permission.
