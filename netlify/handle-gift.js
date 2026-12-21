import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { signedRequestHeaders, PROXY_ORIGIN } from "./lib/sign-request.js";

// The page is pages/gift/index.njk, built by Eleventy (so it has the site's
// real header and footer) and shipped with this function via netlify.toml.
const TEMPLATE = join(process.cwd(), "dist/gift-template.html");

// The gift ID comes straight from the URL, so values are escaped before they
// land in markup.
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

async function fetchGiftData(giftId, baseUrl) {
  try {
    const res = await fetch(PROXY_ORIGIN + "/getBitcoinGiftDetails", {
      method: "POST",
      headers: signedRequestHeaders(),
      body: JSON.stringify({ giftUUID: giftId }),
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      console.error("[OG gift] Cloud Function returned", res.status);
      return null;
    }

    const json = await res.json();
    if (json?.status !== "SUCCESS") {
      console.error("[OG gift] Unexpected status:", json?.status);
      return null;
    }

    return json?.data ?? null;
  } catch (err) {
    console.error("[OG gift] fetch error:", err.message);
    return null;
  }
}

// ── 2. Build the og:image URL from the gift data object ───────────────────────

function buildGiftOgImageUrl(baseUrl, giftId, data) {
  // data fields (adjust these keys to match what your Cloud Function actually returns)
  const amount =
    (data?.denomination === "USD" ? data?.dollarAmount : data?.amount) ?? "";
  const denom = data?.denomination ?? "BTC"; // "BTC" | "USD"
  const satDisplay = data?.satDisplay || "symbol"; // "symbol" | "word"

  return (
    `${baseUrl}/og-gift` +
    `?amount=${amount}` +
    `&denom=${encodeURIComponent(denom)}` +
    `&satDisplay=${encodeURIComponent(satDisplay)}` +
    `&id=${encodeURIComponent(giftId)}` +
    `&v=8`
  );
}

// ── 3. Format amount for og:title / og:description ────────────────────────────

function formatGiftAmountLabel(data) {
  if (!data) return null;

  const denomination = data.denomination ?? "BTC";
  const useSatSymbol = data.satDisplay === "symbol" || !data.satDisplay;

  if (denomination === "USD") {
    const amount = Number(data.dollarAmount ?? 0);
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount);
  }

  const amount = Number(data.amount ?? 0);
  return useSatSymbol
    ? `₿${amount.toLocaleString("en-US")}`
    : `${amount.toLocaleString("en-US")} SAT`;
}

export async function handler(event, context) {
  const path = (event.path || "").replace(/\/+$/, "");
  let giftId = path.split("/").pop() || "";
  try {
    giftId = decodeURIComponent(giftId);
  } catch (e) {
    // Keep raw giftId if decode fails.
  }
  const baseUrl = process.env.URL || "https://blitzwalletapp.com";
  const giftData = await fetchGiftData(giftId, baseUrl);

  let ogTitle, ogDescription, ogImage;

  if (giftData) {
    const denomination = giftData.denomination ?? "BTC";
    const amountLabel = formatGiftAmountLabel(giftData);
    ogTitle = `Claim your ${amountLabel} ${denomination === "BTC" ? "Bitcoin" : "Dollar"} Gift!`;
    const giftType = denomination === "BTC" ? "Bitcoin" : "dollar";
    ogDescription = `You've received a ${amountLabel} ${giftType} gift. Open the link in Blitz Wallet to claim it.`;
    ogImage = buildGiftOgImageUrl(baseUrl, giftId, giftData);
  } else {
    ogTitle = "You've received a Bitcoin Gift!";
    ogDescription = "Claim your Bitcoin gift on Blitz Wallet.";
    ogImage = `${baseUrl}/og-gift?v=8`;
  }

  const values = {
    __TITLE__: escapeHtml(ogTitle),
    __DESC__: escapeHtml(ogDescription),
    __IMAGE__: escapeHtml(ogImage),
    __URL__: `https://blitzwalletapp.com/gift/${encodeURIComponent(giftId)}`,
    __ID__: escapeHtml(giftId),
  };
  const template = await readFile(TEMPLATE, "utf8");

  return {
    statusCode: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Netlify-CDN-Cache-Control":
        "public, durable, max-age=3600, stale-while-revalidate=86400",
    },
    // One pass, so a value containing a placeholder is not expanded again.
    body: template.replace(
      /__(TITLE|DESC|IMAGE|URL|ID)__/g,
      (key) => values[key],
    ),
  };
}
