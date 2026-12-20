// Dependency-free homepage check: builds the site, then asserts the story's
// structure, copy rules, SEO list and JS budget. Run with `npm test`.
import { execSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";

// Page order: sections 1-2 share the hero, then 3-7, then the close and FAQ.
const IDS = ["hero", "split", "gift", "pools", "spend", "more", "get", "faq"];
const STORY = ["hero", "split", "gift", "pools", "spend", "more"];

const MOMENTS = {
  hero: { h2: "Pay anyone by name.", search: "Pay friends with Bitcoin", link: "/learn/send-bitcoin-to-friends/" },
  split: { h2: "Split the bill.", search: "Split bills with Bitcoin", link: "/learn/send-bitcoin-to-friends/" },
  gift: { h2: "Send a gift with a link.", search: "Gift Bitcoin with a link", link: "/pages/gifts/" },
  pools: { h2: "Chip in together.", search: "Pools let you collect Bitcoin payments", link: "/pages/pools/" },
  spend: { h2: "Spend it in real life.", search: "Use Bitcoin as money", link: "/pages/merchants/" },
};

const TITLE = "Blitz Wallet — Experience Bitcoin Differently | Bitcoin Payments Wallet";

// No technical words inside the story (they're fine in the closers and FAQ).
const TECH = [
  /\bsats?\b/i, /\bseed\b/i, /self-custod/i, /\blightning\b/i, /\bspark\b/i, /\binvoices?\b/i,
  /\bstablecoins?\b/i, /\bswaps?\b/i, /\bon-chain\b/i, /\busd[btc]\b/i, /\bethereum\b/i, /\bsolana\b/i,
  /\btron\b/i, /\bliquid\b/i, /\bnetworks?\b/i,
];

// Writing rules: hype words and features Blitz doesn't have.
const BANNED = [
  /\bstickers?\b/i, /\bgifs?\b/i, /\bdebit cards?\b/i, /\binterest\b/i, /\byield\b/i, /\bapy\b/i,
  /\brewards?\b/i, /\bnfc\b/i, /\bseamless(ly)?\b/i, /\brevolutionary\b/i, /\bunlock/i, /\bempower/i,
  /\bnext-gen\b/i, /\beffortless(ly)?\b/i,
];

const KIT = [
  "People", "Favorites", "All contacts", "Request", "Pay with", "Review", "Fee ₿0", "Arrives", "Instant",
  "Slide to send", "Sent successfully", "Split", "Spent in December", "Personal",
  "Managed", "Add account", "You're joining a wallet that's managed for you",
];

export const textOf = (html) =>
  html
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();

/** HTML from the <section> tag carrying id="<id>" to its matching </section>. */
export function sectionHtml(html, id) {
  const m = new RegExp(`<section\\b[^>]*\\bid="${id}"[^>]*>`).exec(html);
  if (!m) return "";
  let depth = 1;
  const re = /<(\/?)section\b[^>]*>/g;
  re.lastIndex = m.index + m[0].length;
  for (let t; (t = re.exec(html)); ) {
    depth += t[1] ? -1 : 1;
    if (!depth) return html.slice(m.index, re.lastIndex);
  }
  return html.slice(m.index);
}

const results = [];
const check = (name, fn) => {
  try {
    const d = fn();
    results.push([name, !d, d || ""]);
  } catch (e) {
    results.push([name, false, e.message]);
  }
};

try {
  execSync("npx @11ty/eleventy --quiet", { stdio: "pipe" });
} catch (e) {
  console.log("FAIL build:", String(e.stderr || e.message).slice(0, 800));
  process.exit(1);
}
const html = readFileSync("dist/index.html", "utf8");
const head = html.slice(0, html.indexOf("</head>"));
const page = textOf(html);
const secs = Object.fromEntries(IDS.map((id) => [id, sectionHtml(html, id)]));
const meta = (attr, key) => new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`).exec(head)?.[1] ?? "";

/* Structure ---------------------------------------------------------------- */
check("order", () => {
  const found = [...html.matchAll(/<section\b[^>]*\bid="([a-z-]+)"/g)].map((m) => m[1]);
  return found.join() === IDS.join() ? "" : `got ${found.join(",")}`;
});
check("oneH1", () => {
  const h1 = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)];
  return h1.length === 1 && textOf(h1[0][1]) === "Experience Bitcoin differently." && /<h1\b/.test(secs.hero)
    ? "" : `${h1.length} <h1>: ${h1.map((m) => textOf(m[1])).join(" | ")}`;
});
check("h1BeforeH2", () => (html.indexOf("<h1") < html.indexOf("<h2") ? "" : "an <h2> comes before the <h1>"));
check("momentH2", () => {
  const bad = [];
  for (const [id, m] of Object.entries(MOMENTS)) {
    const h2 = [...secs[id].matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].map((x) => textOf(x[1]));
    if (h2.length !== 1 || !h2[0].startsWith(m.h2)) bad.push(`${id}: ${h2.join(" | ")}`);
  }
  return bad.join("; ");
});
check("searchWording", () => {
  const miss = Object.entries(MOMENTS).filter(([id, m]) => !textOf(secs[id]).includes(m.search)).map(([id, m]) => `${id}: "${m.search}"`);
  if (!textOf(secs.hero).includes("Bitcoin payments wallet")) miss.push('hero: "Bitcoin payments wallet"');
  if (!/simple Bitcoin wallet/i.test(page + meta("name", "description"))) miss.push('"simple Bitcoin wallet"');
  return miss.join("; ");
});
check("momentLinks", () => {
  const bad = [];
  for (const [id, m] of Object.entries(MOMENTS)) {
    const a = new RegExp(`<a\\b[^>]*href="${m.link}"[^>]*>([^<]+)</a>`).exec(secs[id]);
    if (!a) bad.push(`${id}: no link to ${m.link}`);
    else if (/^(learn more|read more|here|more|click here)$/i.test(a[1].trim())) bad.push(`${id}: vague link text "${a[1]}"`);
  }
  return bad.join("; ");
});
check("noTechInStory", () => {
  const hits = [];
  for (const id of STORY) {
    const t = textOf(secs[id]);
    for (const r of TECH) if (r.test(t)) hits.push(`${id}: ${r.exec(t)[0]}`);
  }
  return hits.join("; ");
});
check("banned", () => {
  const hit = BANNED.map((r) => r.exec(page)).find(Boolean);
  return hit ? `matched "${hit[0]}"` : "";
});

/* Motion: no travelling token, no GSAP, nothing bouncy. ------------------- */
check("quietMotion", () => {
  const bad = [];
  if (/data-slot=|token--float/.test(html)) bad.push("travelling token markup");
  if (/gsap|ScrollTrigger/i.test(html)) bad.push("GSAP on the page");
  const css = ["home/hero", "home/split", "home/gift", "home/pools", "home/spend", "sections"].map((f) => readFileSync(`src/styles/${f}.css`, "utf8")).join("");
  for (const r of [/\bspin\b|rotate\(/, /confetti/i, /cubic-bezier\([^)]*,\s*1\.\d/, /back\.out|elastic|bounce/i]) if (r.test(css)) bad.push(`css: ${r}`);
  return bad.join("; ");
});

/* JS off / reduced motion: nothing hidden in markup; the gift ships open. --- */
check("noJsFinalState", () => {
  const bad = [];
  for (const id of IDS)
    for (const m of secs[id].matchAll(/<[a-z]+\b[^>]*>/g))
      if (/\shidden(\s|=|>)/.test(m[0]) || /style="[^"]*(opacity:\s*0|display:\s*none)/.test(m[0])) bad.push(m[0].slice(0, 80));
  if (!/You've received a \$25\.00 gift!/.test(secs.gift)) bad.push("gift not open in markup");
  if (!/data-count="168">\$168\.00</.test(secs.pools)) bad.push("pool total not in markup");
  if ((secs.split.match(/bill__row is-paid/g) || []).length !== 3) bad.push("split not fully paid in markup");
  return bad.join(" | ");
});

/* Device-aware calls to action. ------------------------------------------- */
check("ctas", () => {
  const phone = /class="[^"]*\bcta-phone\b[^"]*"[^>]*href="\/pages\/download\/"|href="\/pages\/download\/"[^>]*class="[^"]*\bcta-phone\b/.test(secs.hero);
  const desk = /href="https:\/\/wallet\.blitzwalletapp\.com"[^>]*class="[^"]*\bcta-desk\b|class="[^"]*\bcta-desk\b[^"]*"[^>]*href="https:\/\/wallet\.blitzwalletapp\.com"/.test(secs.hero);
  return phone && desk ? "" : `hero phone download: ${phone}, desktop web wallet: ${desk}`;
});
check("getbarAfter", () => {
  const n = (html.match(/data-getbar-after/g) || []).length;
  return n === 1 && secs.hero.includes("data-getbar-after") ? "" : `${n} data-getbar-after; in hero: ${secs.hero.includes("data-getbar-after")}`;
});

/* SEO list ---------------------------------------------------------------- */
check("title", () => {
  const t = /<title>([^<]*)<\/title>/.exec(head)?.[1].replace(/&amp;/g, "&");
  return t === TITLE ? "" : `title is "${t}"`;
});
check("meta", () => {
  const miss = [];
  const d = meta("name", "description");
  if (!/Bitcoin payments wallet/i.test(d) || !/split/i.test(d) || !/gift/i.test(d)) miss.push("description wording");
  if (!/href="https:\/\/blitzwalletapp\.com\/"/.test(head.match(/<link rel="canonical"[^>]*>/)?.[0] ?? "")) miss.push("canonical");
  for (const k of ["og:title", "og:description", "og:image", "og:url"]) if (!meta("property", k)) miss.push(k);
  for (const k of ["twitter:card", "twitter:description"]) if (!meta("name", k)) miss.push(k);
  if (!head.includes("llms.txt")) miss.push("llms.txt link");
  if (!head.includes("G-WNRJ7Y4RVE")) miss.push("analytics");
  return miss.join(", ");
});
check("jsonLd", () => {
  const blocks = [...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const graph = blocks.flatMap((b) => b["@graph"] ?? [b]);
  const types = graph.map((g) => g["@type"]);
  const miss = ["Organization", "WebSite", "SoftwareApplication", "FAQPage"].filter((t) => !types.includes(t));
  const faq = graph.find((g) => g["@type"] === "FAQPage");
  const shown = (faq?.mainEntity ?? []).filter((q) => !textOf(secs.faq).includes(q.name) || !textOf(secs.faq).includes(q.acceptedAnswer.text));
  if (!faq?.mainEntity?.length) miss.push("FAQ questions");
  if (shown.length) miss.push(`FAQ not on page: ${shown.map((q) => q.name).join(" | ")}`);
  if (!/<details\b/.test(secs.faq)) miss.push("FAQ not collapsible");
  return miss.join("; ");
});
check("featureLinks", () => {
  const want = ["/pages/gift-cards/", "/pages/stablecoins/", "/pages/lightning-address/", "/pages/point-of-sale/", "/pages/dollar-goals/", "/pages/accounts/", "/pages/analytics/"];
  return want.filter((h) => !html.includes(`href="${h}"`)).join(", ");
});
check("railLinks", () => {
  const footer = html.slice(html.indexOf("<footer"));
  const miss = [];
  for (const href of ["/pages/spark-wallet/", "/pages/lightning-wallet/", "/pages/self-custody/"]) {
    if (!secs.get.includes(`href="${href}"`)) miss.push(`close: ${href}`);
    if (!footer.includes(`href="${href}"`)) miss.push(`footer: ${href}`);
  }
  return miss.join(", ");
});

/* JS: syntax and the homepage budget (compressed, analytics excluded). ----- */
const localScripts = [...html.matchAll(/<script\b[^>]*\bsrc="(\/[^"]+)"/g)].map((m) => m[1]);
check("jsSyntax", () => {
  const bad = [];
  for (const f of readdirSync("src/js/home").filter((f) => f.endsWith(".js")))
    try { execSync(`node --check src/js/home/${f}`, { stdio: "pipe" }); } catch { bad.push(f); }
  return bad.length ? `syntax errors: ${bad.join(",")}` : "";
});
let jsKB = 0;
check("jsBudget", () => {
  const missing = localScripts.filter((s) => !existsSync("dist" + s));
  if (missing.length) return `missing from dist: ${missing.join(", ")}`;
  jsKB = localScripts.reduce((n, s) => n + gzipSync(readFileSync("dist" + s)).length, 0) / 1024;
  return jsKB < 100 ? "" : `${jsKB.toFixed(1)}KB gzipped`;
});
/* Shared pieces other pages rely on. -------------------------------------- */
check("kit", () => {
  const p = "dist/pages/design-kit/index.html";
  if (!existsSync(p)) return "design kit not built";
  const t = textOf(readFileSync(p, "utf8"));
  const miss = KIT.filter((s) => !t.includes(s));
  return miss.length ? `missing: ${miss.join(", ")}` : "";
});
check("otherPages", () => {
  const miss = ["pages/merchants", "pages/gift-cards", "pages/download", "pages/gifts"].filter((p) => !existsSync(`dist/${p}/index.html`));
  return miss.length ? `not built: ${miss.join(", ")}` : "";
});

for (const [n, ok, d] of results) console.log(ok ? `PASS ${n}` : `FAIL ${n}: ${d}`);
console.log(`homepage JS: ${jsKB.toFixed(1)}KB gzipped across ${localScripts.length} local scripts`);
process.exit(results.every((r) => r[1]) ? 0 : 1);
