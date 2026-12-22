import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { signedRequestHeaders, PROXY_ORIGIN } from "./lib/sign-request.js";

// The page is pages/pool/index.njk, built by Eleventy and shipped with this
// function via netlify.toml. This function only fills in the link-preview tags;
// src/js/pool.js fetches the live pool, since this HTML is cached at the edge.
const TEMPLATE = join(process.cwd(), "dist/pool-template.html");

// The pool ID comes straight from the URL and the title/name from users, so
// values are escaped before they land in markup.
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

async function fetchPoolData(poolId) {
  try {
    const res = await fetch(PROXY_ORIGIN + "/getPoolData", {
      method: "POST",
      headers: signedRequestHeaders(),
      body: JSON.stringify({ poolId }),
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      console.error("[handle-pool] Cloud Function returned", res.status);
      return null;
    }

    const json = await res.json();
    if (json?.status !== "SUCCESS") {
      console.error("[handle-pool] Unexpected status:", json?.status);
      return null;
    }

    return json.data ?? null;
  } catch (err) {
    console.error("[handle-pool] fetch error:", err.message);
    return null;
  }
}

export async function handler(event) {
  let poolId = (event.path || "").replace(/\/+$/, "").split("/").pop() || "";
  try {
    poolId = decodeURIComponent(poolId);
  } catch (e) {
    // Keep raw poolId if decode fails.
  }
  const baseUrl = process.env.URL || "https://blitzwalletapp.com";

  const data = await fetchPoolData(poolId);

  let title, description, image;
  if (data) {
    const goal = Number(data.goalAmount ?? 0);
    const current = Number(data.currentAmount ?? 0);
    const pct = goal > 0 ? Math.min(Math.round((current / goal) * 100), 100) : 0;
    title =
      `${data.creatorName ?? ""} shared a pool for ${data.poolTitle ?? "Pool"}, Open the link to contribute.`.trim();
    description = title;
    image = `${baseUrl}/og-pool?goal=${goal}&pct=${pct}&id=${encodeURIComponent(poolId)}&v=2`;
  } else {
    title = "Join this Bitcoin Pool on Blitz Wallet";
    description =
      "Contribute to a community Bitcoin pool via Lightning — no app required.";
    image = "https://blitzwalletapp.com/public/twitterCard.png";
  }

  const values = {
    __TITLE__: escapeHtml(title),
    __DESC__: escapeHtml(description),
    __IMAGE__: escapeHtml(image),
    __URL__: escapeHtml(
      `https://blitzwalletapp.com/pools/${encodeURIComponent(poolId)}`,
    ),
    __ID__: escapeHtml(poolId),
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
