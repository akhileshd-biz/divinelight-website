# Divine Light website: notes for Claude

Read this first, then work. Do not scan the whole repository to get oriented: this file and `README.md` are the map.

## What this is
- The one and only Divine Light site: https://divinelighthealing-lifecoach.com (Akhilesh Dwivedi, life coaching and Reiki, Beaverton, Oregon).
- Hosted on Netlify, site `divinelight-reiki`. Netlify builds from this GitHub repository.
- **Anything merged or pushed to `main` goes live in under a minute, with no approval step.** Never push to `main` directly. Work on a branch and open a pull request; Netlify posts a preview link on it. Merge only when the owner says so.

## Where things are
| To change | Edit |
|---|---|
| Home page | `index.html` |
| A service page | `reiki.html`, `life-coaching.html`, `subconscious-programming.html`, `chakra-healing.html`, `emotional-detox.html`, `anxiety-support.html`, `listening-service.html`, `services.html` |
| Prices and Pay buttons | `rates.html`, and the matching service page. Price changes also need the Stripe Payment Link changed in Stripe by the owner |
| About, reviews, booking, legal | `about.html`, `testimonials.html`, `contact.html` (Calendly), `legal.html` |
| Styling | `assets/site.css` (whole site), `assets/library.css`, `assets/members.css` |
| Meditation library | `library.html`, the `library-*.html` lesson pages, `assets/library.js` |
| Members area (paid audio) | `members.html`, `portal/`, `netlify/functions/`, `netlify/lib/`, `netlify/edge-functions/paid-media.js` |
| Build | `netlify.toml` → `scripts/build.sh` → `portal/build.mjs` (copies only `.html`, `.ico`, `.png`, `robots.txt`, `sitemap.xml`, plus assets, into `_site`) |

`*.md` files and `print-assets/` are owner notes and print files. They are never published to the site, and the build stops if one slips into `_site`.

## Fast path for a small change (text, price, image)
1. `git switch main && git pull`, then `git switch -c short-change-name`.
2. Edit only the files in the table above. If a price, name, email or phone number changes, search the repo for the old value and update every match.
3. Preview: `python3 -m http.server 8000` and open the page (members area needs `npm ci` and `npm run build`).
4. Commit, push the branch, open a pull request, and give the owner the Netlify preview link.

## Checks
GitHub Actions runs `npm run build` and `npm run test:membership` on every pull request. Run them locally only when you touched the members area.

## Never
- Put passwords, API keys or Stripe keys in any file. Secrets live in Netlify environment variables.
- Merge `draft-email-signup` (waiting on the free meditation MP3).
- Merge or push to `main` without the owner's yes.

## Divine Light's Company Brain
Business facts (offers, voice, clients, marketing) live in the Divine Light brain in Google Drive (AI BRAINS/Divine-Light), not here. This repository is only the website.
