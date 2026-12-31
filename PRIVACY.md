# Privacy

CVilized is built so that your résumé never leaves your device.

## What we collect

Nothing. There are no accounts, analytics, tracking pixels, ads or cookies, and no server receives your data. Anyone can check this in the source code.

## Where your data lives

Everything you type, every photo you upload and every file you import is processed in your browser and saved only in your browser's `localStorage` on your own device:

| Key | Contents |
| --- | --- |
| `rf.docs.v1` | Your résumés (text, settings, photo) |
| `rf.docs.v1.damaged` | Only if saved data could not be read: a copy of it, so nothing is lost |
| `rf.apps.v1` | Your application log: company, role, link, dates, notes, job description, and a copy of each résumé you marked as sent |
| `rf.apps.v1.damaged` | Only if the log could not be read: a copy of it |
| `rf.theme` | Light / dark preference |
| `rf.tip1` | Whether the first-use tip was shown |

To erase it all, use **Erase my data** in the site footer, or clear the site's data in your browser settings. Clearing it cannot be undone, so first use **Back up everything** on the Applications page if you want to keep a copy.

## Third-party requests

Some free, open-source resources are loaded from public CDNs. They receive a normal web request (your IP address and browser type) but **never your résumé content**:

| Service | When | Why |
| --- | --- | --- |
| Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`) | Page load and when you pick a font | Typefaces |
| cdnjs (`cdnjs.cloudflare.com`) | Only when you import a PDF or Word file, or test how a PDF reads | pdf.js, JSZip |
| jsDelivr (`cdn.jsdelivr.net`) | When you import an image or scanned PDF | Tesseract.js OCR engine and language data |
| jsDelivr (`cdn.jsdelivr.net`) | When you download a PDF | pdf-lib, fontkit and the font files your design uses. The PDF is made on your device |

No other site is allowed. A Content-Security-Policy in `index.html` makes the browser block requests to any host not listed above, so résumé data cannot be sent anywhere else even by mistake. The site also sends no referrer to these services.

## Hosting

The site is static files on Cloudflare Pages. As with any website, the host may keep standard request logs (IP address, time, page). It never sees your résumé, because your résumé is never sent.
