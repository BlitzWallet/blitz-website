# Blitz Wallet Design System

The look is set by the homepage ([`index.njk`](../index.njk)): **quiet, flat, and close to the app.** Large medium-weight headlines with a grey second sentence, hairline-bordered white panels, pill buttons, and coded product UI that plays once when you reach it. Every other page should look like it came from the same place.

## 1. Principles

1. **The product is the art.** Show a bill being split or a gift being claimed, built in HTML/CSS or as a real app video. No stock photos, decorative gradients or illustration filler.
2. **Flat.** Separate with hairlines and ground colour, not shadows.
3. **One idea per section.** One `h2`, one supporting line, one link, one demo.
4. **Two sentences in a headline.** The first says the feature (ink), the second says the payoff (grey). Never colour a single word.
5. **Motion explains, once.** The finished state is the markup; motion rewinds and replays it.

## 2. Where it lives

| File | Holds | Loaded by |
| --- | --- | --- |
| [`src/styles/tokens.css`](../src/styles/tokens.css) | Colour plates, type scale, space, radius, motion | `base.njk` |
| [`src/styles/base.css`](../src/styles/base.css) | Reset, element defaults, `.wrap`, `.section`, `.lead`, `.muted`, `.visually-hidden` | `base.njk` |
| [`src/styles/components.css`](../src/styles/components.css) | Header and mobile menu, footer, `.cta`, `.cta-phone` / `.cta-desk`, `--hair` / `--r-card` / `--tone` / easings, `.sec-title`, `.sec-line`, `.text-link`, `.tag`, the word/rise entrances, store buttons, phone frame, avatar, chip, download bar, app screens, `.btn` | `base.njk` |
| [`src/styles/sections.css`](../src/styles/sections.css) | Shared page sections: `.page-hero`, `.sec`, `.split`, `.well`, `.cards`, `.tiles`, `.steps`, `.compare`, `.faq-sec`, `.close`, `.article-head`, `.prose` | `base.njk` |
| `src/styles/home/<section>.css` | One file per homepage section | `index.njk` |
| [`_includes/components/sections.njk`](../_includes/components/sections.njk) | Macros that emit the shared sections | pages and layouts |
| [`_includes/layouts/page.njk`](../_includes/layouts/page.njk) | Feature page: hero → sections → close → FAQ, JSON-LD from front matter | feature pages |
| [`_includes/layouts/article.njk`](../_includes/layouts/article.njk) | Blog post, guide or policy: article head + `.prose` | long-form pages |
| [`src/js/moments.js`](../src/js/moments.js) | `data-play` / `data-count` / `<video data-play>` | `base.njk` |

**Building a page:** extend `layouts/page.njk` (or `layouts/article.njk`) and compose sections with the macros below. Live reference: [`/pages/design-kit/sections/`](../pages/design-kit/sections/index.njk) and [`/pages/design-kit/article/`](../pages/design-kit/article/index.njk) (both `noindex`), with a theme switcher.

Cascade layers, in order: `tokens, base, components, sections, utilities`. Page and section CSS goes in `@layer sections`, with class names prefixed by the section (`.pool__ring`).

## 3. Colour

### Plates

A section picks one plate; everything inside reads only the semantic variables.

| Variable | `plate-light` | `plate-white` | `plate-dim` | `plate-out` | `plate-blue` |
| --- | --- | --- | --- | --- | --- |
| `--bg` | `#F0F0F2` | `#FFFFFF` | `#00254E` | `#000000` | `#0375F6` |
| `--surface` | `#FFFFFF` | `#F0F0F2` | `#013167` | `#1B1B1B` | white 14% |
| `--surface-2` | `#EEEEF1` | `#EEEEF1` | `#154173` | `#2D2D2D` | white 22% |
| `--ink` | `#15161A` | `#15161A` | white | white | white |
| `--muted` | `#66676E` | `#66676E` | `#A6B7CA` | `#AFAFAF` | white 80% |
| `--line` | `#E8E8EB` | `#E8E8EB` | `#1F4A79` | `#363636` | white 24% |
| `--accent` / `--on-accent` | blue / white | blue / white | blue / white | white / black | white / blue |

Also: `--link`, `--glass`, `--coin-usd`, `--coin-btc`.

**Section grounds** (the homepage greys, now tokens that follow the theme):

| Variable | Light | Dim / Lights out / Blue | Use |
| --- | --- | --- | --- |
| `--paper` | `#FFFFFF` | `--bg` | Default section ground |
| `--recess` | `#F6F6F8` | `--surface` | Alternate section ground, media well |
| `--paper-hover` | `#FAFAFB` | ink 5% over `--bg` | Hover on a paper tile |
| `--rule` | `#E4E4E7` | `--line` | 1px dividers in a tiled grid |
| `--track` | `#F3F3F5` | `--surface-2` | Inset control track, link pill |

Inside a `.sec`, `--card` is the *other* ground (recess on paper, paper on recess) and `--ground` is the section's own; cards, tiles, steps and tables read those. `plate-theme` follows the visitor's app theme (`html[data-theme]`, set by `setTheme()` in `site.js`).

On a blue plate, set `--on-accent: var(--blue-deep)` so button text stays readable (the hero and closing section do this).

### How the homepage uses them

The homepage is fixed light (`bodyPlate` and `footerPlate: plate-light`). Its rhythm:

| Beat | Ground | Job |
| --- | --- | --- |
| Hero | Blue, collapsing into White | The one loud opening |
| Feature | `#F6F6F8` recessed, or White | Alternate so neighbours never match |
| One feature | `plate-dim` | A single break from light (Pools) |
| Close | `plate-blue` | The second loud moment |
| FAQ | White | Plain reference |

Use blue as a full ground at most twice per page: opening and close. Elsewhere it marks actions, progress, "paid" and "claimed".

Raw palette variables (`--btc`, `--usd`, `--pastel-*`) carry meaning only: coins, people, categories.

## 4. Type

Poppins only, weights 400 / 500 / 600. **Headlines are 500**; `base.css` defaults headings to 600, so use the classes below.

| Role | Class | Size | Weight | Tracking / leading |
| --- | --- | --- | --- | --- |
| Hero `h1` | `.hero__title` | `clamp(2.65rem, 1.2rem + 6.6vw, 8rem)` | 500 | -0.05em / 0.98 |
| Closing statement | `.close__title` | `clamp(2.65rem, 1.4rem + 5.4vw, 6.5rem)` | 500 | -0.05em / 1 |
| Section `h2` | `.sec-title` | `clamp(2rem, 1.25rem + 3vw, 3.5rem)`; `1.75rem` under 480px | 500 | -0.035em / 1.06 |
| Card `h3` | — | `1.25rem` | 500 | -0.02em |
| Supporting line | `.sec-line` | `1rem`, max `32rem`, `--muted` | 400 | 1.6 |
| Card text | — | `0.875–0.9375rem`, `--muted` | 400 | 1.5 |
| Meta / labels | — | `0.75–0.8125rem` | 400 | — |
| Big number | — | `2–4.25rem` | 500 | -0.03 to -0.045em, `tabular-nums` |

The grey second sentence is `.tone` inside `.sec-title`. It's for large text only: its contrast is too low for body copy.

The `--fs-*` scale in `tokens.css` still serves older `.njk` pages; on new work prefer the sizes above.

## 5. Space, shape, depth

- **Width:** `.wrap` (`--wrap` 1320px plus `--gutter`).
- **Section padding:** `var(--section)`.
- **Head to content:** `clamp(2.5rem, 5vw, 4rem)`.
- **Line under a headline:** `1.25rem`.
- **Columns:** stack by default; split at 900–1024px, usually `5fr 7fr` (or reversed).
- **Radius:** panels and cards `--r-card` (24px); inner tiles 14–22px; pills `--r-pill`. A nested art well uses `calc(var(--r-card) - 0.75rem)`.
- **Hairline:** `border: var(--hair)` (0.5px; becomes `--line` on dark and blue plates). `components.css` defines `--hair`, `--r-card`, `--tone`, `--ease-enter` and `--ease-ui`.
- **Shadow:** none on panels. Only things that float or are physical: the phone frame, header menu, chips and download bar.

## 6. Components

### Feature page layout

```njk
---
title: "Payment Pools | Blitz Wallet"
description: "…"
getBar: true
hero:
  title: "Collect money together."     # ink sentence
  tone: "No chasing anyone."           # grey sentence
  lead: "One plain sentence."
  video: /src/assets/app_videos/….mp4  # optional phone beside the words (poster, label)
  # actions: [{ label, href, ghost?, download?, device?: phone|desk }]  default = homepage set
  # plate: paper                       # quiet hero instead of blue
howTo: { name: "How to create a pool", steps: [{ title, text }] }   # HowTo JSON-LD
faq: [{ q, a }]                        # FAQ section + FAQPage JSON-LD
close: { title: "Start your first pool.", line: "…" }               # or false
---
{% extends "layouts/page.njk" %}
{% from "components/sections.njk" import section, cards, steps, compare, tiles %}
{% block body %}
  {% call section("how", "Three steps.", "Then it fills itself.", line="…") %}{{ steps(howTo.steps) }}{% endcall %}
  {% call section("why", "One link.", "Progress they can see.", recess=true, center=true) %}{{ cards([...]) }}{% endcall %}
{% endblock %}
```

A BreadcrumbList is always emitted (`crumb` / `crumbs` override the name and trail). Extra head tags: `{% block head %}{{ super() }}…{% endblock %}`. Custom hero art: override `{% block hero %}` with `{% call pageHero(hero) %}…{% endcall %}`.

### Section macros

| Macro | Makes |
| --- | --- |
| `section(id, title, tone, line, recess, center, split, flip, plate, class)` | `<section class="sec">` with a two-sentence head; content in the call body. `split` puts the head beside the body; `plate="dim"` for the one dark break |
| `cards(items, cols=3)` | Icon cards `{ icon, title, text, href?, link? }` |
| `artCard(title, text, href, link, rise)` | Art-over-words card; art in the call body |
| `tiles(items, cols=3)` | Tiled link grid `{ label, note, href, icon }` |
| `steps(items)` | Numbered sequence `{ title, text }` |
| `compare(head, rows, us=0, caption)` | Comparison table; row `us` is highlighted |
| `faq(items, title)` / `close(c)` | Rendered by the layout from front matter |
| `pageHero(hero)` / `headline(title, tone, …)` / `actions(list)` | Hero, headline with `words()`, button set |

`icon` is a Lucide name (built inline at build time by the `icon` filter); pass `svg` instead for raw 20-viewBox paths. Text fields (`line`, `text`, `lead`, `a`) accept inline HTML.

### Article layout

`layout: layouts/article.njk` with `headline`, `lead`, `author: { name, image }`, `date`, `updated`, `readTime`, `back: { label, href }`, `article: true` (Article JSON-LD), `close: true` to add the blue close. The body is plain HTML styled by `.prose`.

### Section head (hand-built)

```njk
{% from "components/ui.njk" import words %}
<section class="my-sec" aria-labelledby="x-title" data-inview>
  <div class="wrap">
    <h2 class="sec-title" id="x-title">{{ words("Split the bill.") }} <span class="tone">{{ words("Everyone gets a request.", 3) }}</span></h2>
    <p class="sec-line" data-rise>One plain sentence. <a class="text-link" href="/learn/…">How it works</a></p>
  </div>
</section>
```

The second argument of `words()` is the number of words before it, so the fade continues in order. Centre the head for a wide panel; left-align it when the demo sits beside it.

### Buttons and links

| Use | Class |
| --- | --- |
| Primary action | `.cta.cta--solid` |
| Secondary action | `.cta.cta--ghost` |
| Navigation ("Bitcoin pools") | `.text-link` |
| Header and download bar only | `.btn.btn-solid.btn-sm` |
| App Store / Google Play | `stores()` macro |

`.cta` is flat: 48px pill, no lift, no shadow. `.btn` (spring press, three variants) predates the homepage and is still used by the header, merchants, gift cards and design kit; don't add new uses in page content.

Add `download-btn` to anything that should open the download modal (desktop) or store (mobile). For device-specific actions use `.cta-phone` / `.cta-desk` (in `components.css`). No arrows in button text.

### Panels and cards

White or `--surface`, `var(--hair)`, `var(--r-card)`, no shadow.

- **Split panel** (`.bill`): input on the left, live result on the right, one hairline between.
- **Art-over-words card** (`.spend-card`): recessed card, white art well on top, `h3`, line, `.text-link`.
- **Tiled grid** (`.more-sec__grid`): one rounded frame, 1px gaps, a whole tile is the link, chevron top right.
- **Object card** (`.giftcard`, `.pool`): the thing itself, centred, amount large.
- **FAQ** (`.faq-sec`): heading left, native `<details>` with hairlines right.

### Small pieces

- `.tag`: icon plus short label ("Dinner at Lupa", "Claimed by Sam").
- Segmented control: pill track, buttons with `aria-pressed`, active one white with a hairline.
- Progress: 4px pill bar or a ring, blue on `--surface-2`, always with the numbers in text.
- Macros in `components/ui.njk`: `phone(plate, class, label)`, `avatar(initials, tone)`, `chip(initials, title, sub, tone)`, `stores()`. App screens are in `components/app.njk`.
- **Phone:** `.phone.phone--bare` (screen only, soft shadow) with a real app video and poster, as in the hero.

### Icons

Inline SVG, outline, `stroke="currentColor"`, width 1.4–1.6 (1.8 for small checks), 16 or 20 viewBox, `aria-hidden="true"`.

## 7. Motion

| Behaviour | How |
| --- | --- |
| Headline words fade in | `words()` inside a `[data-inview]` section |
| Elements rise 12px | `data-rise`, stagger with `style="--d:2"` |
| A demo plays once | `data-play` gets `.is-played`; `data-count` counts up (`moments.js`) |
| Scroll-driven scene | `data-progress` writes `--p` (0–1); used by the hero only |

- Entrances: `--ease-enter` `cubic-bezier(0.22, 1, 0.36, 1)`, 420–520ms.
- UI state changes: `--ease-ui` `cubic-bezier(0.4, 0, 0.2, 1)`, 160–200ms. Panel demos run longer (bar 600ms, ring 1400ms).
- Gate with `prefers-reduced-motion: no-preference` and `.js`, so without either the finished state shows.
- Nothing loops. Nothing runs off screen.
- One scroll-driven scene per page. It needs a static layout for reduced motion and short screens.

## 8. Writing

- Plain, warm, specific: real names, real amounts (`$96.00`, "Lake house weekend").
- Sentence case. No all-caps eyebrows, no 01/02/03 unless it is a real sequence.
- No "seamless", "revolutionary", "unlock", "empower", "effortless".
- Save protocol words (Spark, Lightning, self-custody) for the close and FAQ.
- Claim only what the app does. The verified list is in the [build contract](plans/2026-12-10-homepage-build-contract.md#writing-rules).

## 9. Accessibility

- One `h1` per page, one `h2` per section.
- Real buttons for actions, links for navigation; keep the focus ring from `base.css`.
- Demos work by keyboard; decorative art is `aria-hidden`, meaningful art has a label.
- Text contrast at least 4.5:1 (3:1 for large headlines).
- No horizontal overflow at 375px.

## 10. Legacy pages and Netlify functions

Content pages under `/pages/`, the 404, tips, pay and child pages are migrated. `/u/` is `pages/profile/index.njk`: Eleventy builds it with placeholders and `netlify/dynamic-profile.js` fills in the username. Page-specific CSS lives in `src/styles/pages/`. `flow.css` holds the payment-flow panel (`.flow`, `.flow__panel`, `.flow__input`, `.flow__qr`, plus the option list, network grid, sheets, status screens and notice overlay) used by tips and paylink; pay uses the panel only. Gift, pool and paylink pages are **standalone**: they use the tokens and components but not the site header or footer (not `base.njk`). `pages/gift/index.njk` is the example, filled in by `netlify/handle-gift.js`; `pages/paylink/index.njk` (with `src/js/paylink.js`, filled in by `netlify/handle-paylink.js`) is the same shell around the payment flow. `pages/pay/` is standalone (not `base.njk`) so no analytics ever sees the invoice in the URL.

The remaining legacy `.html` pages (`learn/` and `200.html`) and the `/pools/` function **do not have the homepage look yet**. They use:

| File | Purpose |
| --- | --- |
| [`src/assets/styles/index.css`](../src/assets/styles/index.css) | Tokens (`--color-*`, light palette mirrored from `tokens.css`) |
| [`src/assets/styles/components.css`](../src/assets/styles/components.css) | `.btn-primary`, `.btn-secondary`, `.spinner`, `.loading-screen`, `.error-box`, `.overlay-backdrop` |
| [`netlify/lib/design-css.js`](../netlify/lib/design-css.js) | The same tokens and primitives as a string for the functions |

Keep those three in sync. On these pages use their tokens, not literals. Every failed fetch shows `.error-box`; notifications use the overlay, never `alert()`.

When migrating one, rebuild it as `.njk` with the sections above. Don't mix the two class systems on one page.

## Known gaps

- The homepage sections (`split`, `gift`, `pools`, `spend`, `hero`) still use literal greys; they're fixed light, so it doesn't show.
- `learn/` hasn't moved to `layouts/page.njk` / `layouts/article.njk` yet.
- The design kit still uses the earlier 600-weight, `.btn` style.
- `index.njk` uses `hero`, `dinner`, `gift`, `pools`, `spend` and `close`. The other files in `_includes/home/` (and their CSS and JS) are from an earlier version; don't copy their styling.
