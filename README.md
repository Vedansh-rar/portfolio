# ved-designs.tech

Portfolio of **Vedansh Srivastava**, UI/UX & Graphic Designer. Static site + one serverless function, deployed on Vercel. No build step.

```
index.html          page markup (content lives here)
404.html            branded not-found page
css/site.css        all styles: tokens, light/dark themes, layout
js/main.js          all behaviour; each feature boots in its own error boundary
js/lenis.min.js     smooth scrolling (self-hosted, MIT)
fonts/              self-hosted woff2 (Anybody, Bodoni Moda, Gochi Hand, Schibsted Grotesk, Martian Mono, Climate Crisis)
img/                artwork (webp), logos/ for tool marks
api/contact.js      contact form endpoint (Vercel serverless, Resend)
vercel.json         security headers, caching, redirects
```

## Run locally

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```
The contact form stays hidden locally (no API), everything else works.

## Contact form

The form only appears once these are set in **Vercel → Project → Settings → Environment Variables**:

| Variable | Example |
|---|---|
| `RESEND_API_KEY` | key from resend.com (free tier is plenty) |
| `CONTACT_TO` | `vedanshsri007@gmail.com` |
| `CONTACT_FROM` (optional) | `Portfolio <hello@ved-designs.tech>` after verifying the domain in Resend |

Spam protection: honeypot field, minimum fill time, origin check, 5 messages / 10 min per IP.

## Redirects

- `portfolio-vedansh11.vercel.app/*` → `www.ved-designs.tech/*` (permanent)
- `/cv` and `/resume` → CV on Google Drive, `/linkedin` → LinkedIn

## Editing notes

- Adding work: copy an existing `<figure class="frame">` block, export images as webp (~800–900px wide).
- **If you change the inline `<script>` in the `<head>` of `index.html` or `404.html`, update its `sha256-…` hash in the `Content-Security-Policy` header in `vercel.json`**, or the browser will block it. Get the new hash with:
  ```bash
  python3 -c "import re,hashlib,base64;s=re.findall(r'<script>(.*?)</script>',open('index.html').read(),re.S)[0];print(base64.b64encode(hashlib.sha256(s.encode()).digest()).decode())"
  ```
- The intro loader plays once per browser; clear site data to see it again.
