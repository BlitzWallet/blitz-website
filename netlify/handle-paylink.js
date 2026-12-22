import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { signedRequestHeaders, PROXY_ORIGIN } from "./lib/sign-request.js";

// The page is pages/paylink/index.njk, built by Eleventy and shipped with this
// function via netlify.toml. This function only fills in the link-preview tags;
// the request itself is fetched live by src/js/paylink.js, since this HTML is
// cached at the edge and a paylink can be paid at any moment.
const TEMPLATE = join(process.cwd(), "dist/paylink-template.html");

// The paylink ID comes straight from the URL and the name from user profiles,
// so values are escaped before they land in markup.
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

async function fetchPaylinkData(paylinkId) {
  try {
    const res = await fetch(PROXY_ORIGIN + "/getPaylinkData", {
      method: "POST",
      headers: signedRequestHeaders(),
      body: JSON.stringify({ paylinkId, shouldLoadBitcoinPrice: true }),
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      console.error("[handle-paylink] Cloud Function returned", res.status);
      return null;
    }

    const json = await res.json();
    if (json?.status !== "SUCCESS") {
      console.error("[handle-paylink] Unexpected status:", json?.status);
      return null;
    }

    return json.data ?? null;
  } catch (err) {
    console.error("[handle-paylink] fetch error:", err.message);
    return null;
  }
}

function formatAmountLabel(data) {
  if (data.currencyType !== "BTC" && Number(data.displayAmount ?? 0) > 0) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(Number(data.displayAmount));
  }
  return `₿${Number(data.amount ?? 0).toLocaleString("en-US")}`;
}

function buildOgImageUrl(origin, data) {
  const params = new URLSearchParams({
    amount: data.amount ?? 0,
    rawAmount: data.rawAmount ?? 0,
    currencyType: data.currencyType ?? "BTC",
    name: data.name ?? "",
    description: data.description ?? "",
    v: 4,
  });
  return `${origin}/og-paylink?${params}`;
}

export async function handler(event) {
  let paylinkId = (event.path || "").replace(/\/+$/, "").split("/").pop() || "";
  try {
    paylinkId = decodeURIComponent(paylinkId);
  } catch (e) {
    // Keep raw paylinkId if decode fails.
  }
  const origin = new URL(event.rawUrl).origin;

  const data = await fetchPaylinkData(paylinkId);

  let title, description, image;
  if (data) {
    const name = data.name ?? "Someone";
    title = `${name} is requesting ${formatAmountLabel(data)}`;
    description = `Pay ${name} on Blitz Wallet`;
    image = buildOgImageUrl(origin, data);
  } else {
    title = "Payment Request — Blitz Wallet";
    description = "Pay with Bitcoin Lightning or stablecoins on Blitz Wallet.";
    image = "https://blitzwalletapp.com/public/twitterCard.png";
  }

  const values = {
    __TITLE__: escapeHtml(title),
    __DESC__: escapeHtml(description),
    __IMAGE__: escapeHtml(image),
    __URL__: escapeHtml(
      `https://blitzwalletapp.com/paylink/${encodeURIComponent(paylinkId)}`,
    ),
    __ID__: escapeHtml(paylinkId),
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
    body: template.replace(/__(TITLE|DESC|IMAGE|URL|ID)__/g, (key) => values[key]),
  };
}
