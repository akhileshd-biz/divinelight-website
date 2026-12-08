# Divine Light website

The website for Divine Light Healing and Life Coaching:
https://divinelighthealing-lifecoach.com

The pages are plain HTML and CSS. Netlify runs a small build (`scripts/build.sh`) that copies the web files into `_site`, and the members area uses Netlify Functions. Start with `CLAUDE.md` for a quick map.

## What's where

| Path | What it is |
|---|---|
| `index.html` | Home page |
| `services.html`, `reiki.html`, `life-coaching.html`, `subconscious-programming.html`, `chakra-healing.html`, `emotional-detox.html`, `anxiety-support.html`, `listening-service.html` | The service pages |
| `rates.html` | Prices (keep prices in sync with the service pages) |
| `about.html`, `testimonials.html`, `contact.html`, `legal.html` | About, reviews, booking (Calendly) and the privacy/terms page |
| `assets/site.css` | All the styling |
| `assets/site.js` | Small extras: notice banner, header, Calendly embed, gentle animations |
| `assets/` (images) | Logo, photos, the link preview image (`og-image.jpg`) |
| `library.html` | The meditation and course library (browse, filter) |
| `library-relax.html` | Lesson page for the "Relax" meditation, with the audio player |
| `assets/library.css`, `assets/library.js` | Library styles, filters and the audio player |
| `media/` | Library audio. `media/Free/` holds short versions, `media/Paid/` long versions, plus `relax.mp3`. `media/Free/` is public. `media/Paid/` is for members only: an edge function (`netlify/edge-functions/paid-media.js`) checks membership before serving it. |
| `raw audio files/` | Original recordings before editing. Ignored by Git. |
| `scripts/build.sh`, `netlify.toml` | Netlify build: copies only website files, then downloads the audio |
| `scripts/audio-sources.txt` | Which audio files to download from Google Drive at build time |
| `sitemap.xml`, `robots.txt` | For search engines |
| `print-assets/` | Flyers, logo files and the WhatsApp flyer. **Not part of the website.** |
| `Divine-Light-*.md` | The owner's notes: audit log, print brief, upkeep guide. Not part of the website. |

## Branches

- `main` is **exactly what is live** on the website right now.
- `draft-email-signup` is the free meditation email signup. It is waiting on the meditation MP3, so it is **not live yet**. It is not finished, so don't merge it yet.
- Make every new change on its **own branch** from `main`, for example `fix-rates-typo`. Open a pull request so the change is easy to see.

## Library audio

- Short versions in `media/Free/` are **free and public**. Long versions in `media/Paid/` are **for members only** (locked in pull request #22). Both are served from `/media/` on the website.
- Edited MP3s are committed to Git (each must stay under 100 MB): short versions in `media/Free/`, long versions in `media/Paid/`, and `media/relax.mp3`.
- To add a new recording: put the raw file in `raw audio files/`, make the edited MP3 (soft reverb, even volume at about -20 LUFS), save it in `media/Free/` or `media/Paid/`, then add a lesson page, a Library card, a `downloads` entry in `netlify/functions/membership.mjs` and a sitemap line.
- `scripts/audio-sources.txt` can still fetch a file from Google Drive at build time if it is missing from `media/`. Each Drive file must be shared as "Anyone with the link can view".
- If the file is missing, the player says the recording is not available yet.

## Previewing and publishing (automatic)

- Netlify is connected to this GitHub repository and builds the site with `scripts/build.sh` (set in `netlify.toml`). The build publishes **only** the website files: never `*.md` notes, `print-assets/` or the scripts. It stops if a private file would slip through.
- **Open a pull request:** Netlify builds a **deploy preview** and posts its link on the pull request.
- **Push any other branch:** Netlify builds a **branch deploy** at `<branch>--divinelight-reiki.netlify.app`.
- **Merge or push to `main`:** Netlify **publishes to the live site automatically**. No approval is needed (Akhilesh turned approvals off on 2026-11-17).
- On your computer, you can still preview with `python3 -m http.server 8000` from the project folder.

## Checks

GitHub Actions runs the membership smoke test on pull requests and pushes to main. Before you ask for a review:
- Open every page you changed in the preview, on desktop and on a phone-sized window.
- Click every link and button you changed.
- If you changed a price, the name, the email or the phone number, search the whole folder for the old value so every page matches.

## Rules

- Never put passwords, API keys or Stripe secret keys (`sk_live_...`, `sk_test_...`) in any file or commit. Secrets go in Netlify environment variables only.
- This repository is **public** on GitHub, so anyone can read every file here, including the owner notes. Never commit anything private.

## Member library

The member portal is at `/members`. Netlify runs `scripts/build.sh` and publishes
`_site`, with the membership API deployed separately as a Netlify Function.


The [membership test portal](https://divinelighthealing-lifecoach.com/membership-test)
opens the signed-in demo dashboard with sample lessons and tab-local progress. It uses no real account,
email, or billing. The daily GitHub check verifies that the live portal opens,
its demo flow works, and the live membership API requires sign-in. The checks
do not exercise real passkey registration, email delivery, or Stripe payments.

To run the browser check locally:

```sh
npm ci
npx playwright install chromium
npm run build
npm run test:membership
```

- Passkey accounts work without email delivery. Keep the passkey in a synced
  device or password manager to sign in elsewhere. Passkey and email-link
  accounts are separate.
- For email sign-in, verify a sender domain in Resend and set
  `MEMBER_EMAIL_API_KEY` and `MEMBER_EMAIL_FROM` in Netlify’s Functions environment.
  The verified sender can be set as `Divine Light <members@example.com>` with
  the real domain substituted. The first successful one-time link establishes
  the member account. Account sessions are stored in Netlify Blobs.
- Set `STRIPE_SECRET_KEY`, `STRIPE_MEMBERSHIP_PRICE_ID` and `STRIPE_LIBRARY_PRICE_ID` in
  Netlify's Functions environment. The membership price must be a USD 25 monthly
  recurring price. The library price must be a USD 100 **one-time** price; buyers
  get the files listed in `downloads` in `netlify/functions/membership.mjs`. Enable
  Stripe's customer portal for payment updates and subscription cancellation.
- Run `npm ci` and `npm run build` locally. Use Stripe test-mode configuration
  for a draft deploy and verify email signup, sign-in, checkout, lesson access, saved
  progress, and cancellation before accepting live payments.
- Put the public Relax recording at `media/relax.mp3` in the deploy input. Keep
  paid recordings out of the public build directory.
