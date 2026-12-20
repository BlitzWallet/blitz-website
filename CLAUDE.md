# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is the **Blitz Wallet** marketing/PR website — a static site built with Eleventy, plus Netlify serverless functions. It serves as the public-facing promotional site for a Bitcoin Lightning wallet app.

## Development Commands

```bash
# Install dependencies
npm install

# Dev server with functions + redirects (netlify dev → Eleventy --serve on 8787)
npm run dev

# Eleventy only (no functions), http://localhost:8787
npm run serve

# Production build → dist/ (sitemap, icons, then eleventy)
npm run build
```

No test suite is configured.

## Architecture

**Stack**: Eleventy 3 static site generator (`eleventy.config.js`) + vanilla CSS/JS. No frontend framework, no bundler, no client-side framework JS.

### Eleventy and the component system

- Every URL keeps its file path (global permalink in `eleventy.config.js`), e.g. `pages/about/index.html` → `/pages/about/`.
- **Legacy pages** are `.html` files passed through *untemplated* (byte-identical), using the old chrome and `src/assets/styles/index.css`. Every content page under `/pages/` is now `.njk`; what's left in `.html` is `learn/`, the root pages (`404`, `200`, `tips_page`) and the standalone flows `pages/pay/` and `pages/child/`.
- **New/migrated pages** are `.njk` and extend `_includes/layouts/base.njk` (head/SEO meta, header, footer, download modal). Front matter: `title`, `description`, optional `ogImage`, `robots`, `getBar`.
- Site data (store links, nav, footer columns) lives in `_data/site.js`, the only place to change links.
- Components: `_includes/components/` (`header`, `footer`, `ui.njk` macros: `phone`, `stores`, `avatar`, `chip`; `app.njk`: coded Blitz app screens).
- Page layouts: `layouts/page.njk` (feature pages: hero → sections → close → FAQ, JSON-LD from front matter) and `layouts/article.njk` (blog/legal prose). Section macros in `_includes/components/sections.njk`, styles in `src/styles/sections.css`. See `docs/design-system.md` §6 and the live reference at `/pages/design-kit/sections/`.
- Design system for layout pages: `src/styles/tokens.css` (tokens + theme "plates" built from the app's Light/Dim/Lights out palettes), `base.css`, `components.css`, all in cascade layers. `src/js/site.js`: header, menus, theme (`setTheme`), and the `data-progress` / `data-inview` scroll engine.
- Homepage is `index.njk`, composed of `_includes/home/<section>.njk` with matching `src/styles/home/<section>.css` and `src/js/home/<section>.js`. The build contract for sections is `docs/plans/2026-12-10-homepage-build-contract.md`.
- `npm run icons` regenerates `src/js/icons.js` from `data-lucide` usage in `.html`/`.njk`/`.js`.

**Hosting**: Netlify with serverless functions in `/netlify/`. All redirects and routing rules are in `netlify.toml`.

### Routing Model

Static pages live in `/pages/` and `/index.html`. Dynamic routes are handled by Netlify functions:

| Route | Handler |
|-------|---------|
| `/u/:username` | `netlify/dynamic-profile.js` — generates user profile pages with OG metadata from Firestore |
| `/gift/:giftInfo` | `netlify/handle-gift.js` — gift claiming pages |
| `/pools/:poolId` | `netlify/handle-pool.js` — pool contribution pages |
| `/:username` (catch-all) | Redirects to `/tips_page.html` |

API routes (LNURL, gift details, pool data) are Netlify proxy redirects to Google Cloud Functions at `*-6krimtymjq-uc.a.run.app`. These proxies add a signed `X-From: Netlify` header using `API_SIGNATURE_TOKEN`.

### Netlify Functions

The three functions in `/netlify/` use Firebase Admin SDK to query Firestore and return fully-rendered HTML pages with dynamic OG meta tags. They require Firebase service account credentials in environment variables.

### Blog System

Blog posts are `.njk` pages in `/pages/blog/<slug>/` on `layouts/article.njk`. The blog index (built at build time via `_data/posts.js`) and the sitemap are driven by `/pages/blog/blogContentList.js`. See `pages/blog/README.md` to add a post.

### Nostr Integration

`.well-known/nostr.json` is auto-regenerated nightly by the GitHub Actions workflow in `.github/workflows/update-nostr-json.yml`, which calls `scripts/generate-nostr-json.js` to pull NIP-5 handle data from Firestore.

### App Deep Linking

`/src/js/profile.js` detects the user's device (iOS/Android/other) and redirects to the appropriate app store or uses the `blitz-wallet://u/:username` deep link scheme. `.well-known/apple-app-site-association` and `.well-known/assetlinks.json` configure universal/app links.

### Shared Components

- `/src/js/navbar.js` — mobile menu toggle, scroll-based styling
- `/src/components/downloadModal/` — reusable "download the app" modal included across pages
- Google Analytics (`G-WNRJ7Y4RVE`) is included on all pages via gtag.js
