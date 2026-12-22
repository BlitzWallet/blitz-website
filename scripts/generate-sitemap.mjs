// Generates sitemap.xml from the real page set + blogContentList.js, with
// accurate <lastmod> from git. Runs at build time so the sitemap can't drift.
// noindex pages (terms, privacy, child) and utility pages are intentionally omitted.
import { execSync } from "child_process";
import { writeFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { postList } from "../pages/blog/blogContentList.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const ORIGIN = "https://blitzwalletapp.com";
const today = new Date().toISOString().slice(0, 10);

function gitLastmod(relPath, fallback) {
  try {
    const out = execSync(`git log -1 --format=%cs -- "${relPath}"`, {
      cwd: root,
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : fallback;
  } catch {
    return fallback;
  }
}

// Static, indexable pages. Keep this list aligned with canonical URLs.
const staticPages = [
  { loc: "/", file: "index.html", priority: "1.00" },
  { loc: "/pages/about/", file: "pages/about/index.njk", priority: "0.80" },
  { loc: "/pages/blog/", file: "pages/blog/index.njk", priority: "0.80" },
  {
    loc: "/pages/contact/",
    file: "pages/contact/index.njk",
    priority: "0.70",
  },
  { loc: "/pages/brand/", file: "pages/brand/index.njk", priority: "0.60" },
  {
    loc: "/pages/bitcoin-wallet/",
    file: "pages/bitcoin-wallet/index.njk",
    priority: "0.80",
  },
  {
    loc: "/pages/self-custody/",
    file: "pages/self-custody/index.njk",
    priority: "0.80",
  },
  {
    loc: "/pages/security/",
    file: "pages/security/index.njk",
    priority: "0.80",
  },
  {
    loc: "/pages/lightning-wallet/",
    file: "pages/lightning-wallet/index.njk",
    priority: "0.80",
  },
  {
    loc: "/pages/spark-wallet/",
    file: "pages/spark-wallet/index.njk",
    priority: "0.80",
  },
  {
    loc: "/pages/stablecoins/",
    file: "pages/stablecoins/index.njk",
    priority: "0.80",
  },
  { loc: "/pages/gifts/", file: "pages/gifts/index.njk", priority: "0.70" },
  { loc: "/pages/pools/", file: "pages/pools/index.njk", priority: "0.70" },
  {
    loc: "/pages/point-of-sale/",
    file: "pages/point-of-sale/index.njk",
    priority: "0.80",
  },
  {
    loc: "/pages/merchants/",
    file: "pages/merchants/index.njk",
    priority: "0.80",
  },
  {
    loc: "/pages/gift-cards/",
    file: "pages/gift-cards/index.njk",
    priority: "0.80",
  },
  {
    loc: "/pages/accounts/",
    file: "pages/accounts/index.njk",
    priority: "0.60",
  },
  {
    loc: "/pages/dollar-goals/",
    file: "pages/dollar-goals/index.njk",
    priority: "0.60",
  },
  {
    loc: "/pages/accumulation-addresses/",
    file: "pages/accumulation-addresses/index.njk",
    priority: "0.70",
  },
  {
    loc: "/pages/analytics/",
    file: "pages/analytics/index.njk",
    priority: "0.60",
  },
  { loc: "/pages/nostr/", file: "pages/nostr/index.njk", priority: "0.60" },
  {
    loc: "/pages/spend-and-replace/",
    file: "pages/spend-and-replace/index.njk",
    priority: "0.40",
  },
  {
    loc: "/pages/download/",
    file: "pages/download/index.njk",
    priority: "0.90",
  },
  { loc: "/pages/faq/", file: "pages/faq/index.njk", priority: "0.70" },
  { loc: "/features/", file: "pages/features/index.njk", priority: "0.70" },
  {
    loc: "/pages/lightning-address/",
    file: "pages/lightning-address/index.njk",
    priority: "0.80",
  },
  {
    loc: "/nwc/",
    file: "pages/nwc/index.njk",
    priority: "0.80",
  },
  { loc: "/learn/", file: "learn/index.njk", priority: "0.80" },
  {
    loc: "/learn/how-to-receive-bitcoin/",
    file: "learn/how-to-receive-bitcoin/index.njk",
    priority: "0.90",
  },
  {
    loc: "/learn/best-bitcoin-wallet-for-beginners/",
    file: "learn/best-bitcoin-wallet-for-beginners/index.njk",
    priority: "0.90",
  },
  {
    loc: "/learn/send-bitcoin-to-friends/",
    file: "learn/send-bitcoin-to-friends/index.njk",
    priority: "0.90",
  },
  {
    loc: "/learn/what-is-seed-phrase/",
    file: "learn/what-is-seed-phrase/index.njk",
    priority: "0.90",
  },
  {
    loc: "/learn/usd-btc-rewards/",
    file: "learn/usd-btc-rewards/index.njk",
    priority: "0.90",
  },
];

const blogPages = postList
  // The 2025 Spark explainer contains outdated technical assertions and is
  // kept accessible as a historical article, but the current Spark guide is
  // the sole indexable source for that intent.
  .filter((p) => p.searchName !== "what-is-spark")
  .map((p) => {
  const link = p.htmlPageLink.replace(/\/$/, "");
  const file = `${link.replace(/^\//, "")}/index.njk`;
  const fallback = p.time
    ? new Date(parseInt(p.time)).toISOString().slice(0, 10)
    : today;
  return { loc: `${link}/`, file, priority: "0.70", fallback };
  });

const urls = [
  ...staticPages.map((p) => ({ ...p, lastmod: gitLastmod(p.file, today) })),
  ...blogPages.map((p) => ({ ...p, lastmod: gitLastmod(p.file, p.fallback) })),
];

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${ORIGIN}${u.loc}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <priority>${u.priority}</priority>
  </url>`,
  )
  .join("\n")}
</urlset>
`;

writeFileSync(path.join(root, "sitemap.xml"), xml);
console.log(`sitemap.xml written with ${urls.length} URLs`);
