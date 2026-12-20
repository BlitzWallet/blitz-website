// @ts-nocheck
import type { Config, Context } from "@netlify/edge-functions";
import { ImageResponse } from "https://deno.land/x/og_edge/mod.ts";
import React from "https://esm.sh/react@18.2.0";

// ─── brand ───────────────────────────────────────────────────────────────────

// A soft mesh of radial gradients in the brand blues.
// [cx, cy, rx, ry, colour, opacity] on the 1200x628 card.
const GLOWS = [
  [857, 51, 1680, 435, "#00317f", 0.92],
  [1217, 66, 173, 247, "#5fb5ff", 0.75],
  [1298, -14, 222, 148, "#5b8cff", 1.0],
  [478, 506, 814, 284, "#4bc3ff", 1.0],
  [32, 506, 1051, 506, "#2a93ec", 0.94],
  [1004, 629, 1015, 283, "#70adf1", 0.85],
  [1320, 586, 511, 162, "#cddae0", 0.61],
  [-56, 51, 398, 879, "#004dba", 0.73],
  [1156, -17, 343, 218, "#81b7ff", 0.69],
] as const;

const BACKGROUND = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="628" viewBox="0 0 1200 628">
  <rect width="1200" height="628" fill="#0b75d3"/>
  ${GLOWS.map(
    ([cx, cy, rx, ry, color, opacity], i) =>
      `<radialGradient id="g${i}"><stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#g${i})"/>`,
  ).join("")}
</svg>`,
)}`;

// The app's Poppins cuts, which include the ₿ glyph.
const FONTS = [
  {
    name: "Poppins",
    weight: 500,
    style: "normal" as const,
    filePath: "Poppins-Medium.ttf",
  },
  {
    name: "Poppins",
    weight: 600,
    style: "normal" as const,
    filePath: "Poppins-SemiBold.ttf",
  },
];

const IMAGE_CACHE_HEADERS = {
  "Cache-Control": "public, max-age=3600",
  "CDN-Cache-Control": "public, s-maxage=3600",
  "Netlify-CDN-Cache-Control": "public, s-maxage=3600",

  // Create separate Netlify cache entries for different paylink amounts/currencies
  "Netlify-Vary": "query=amount|denom|satDisplay",

  "Content-Type": "image/png",
  "Access-Control-Allow-Origin": "*",
};

// Cache fonts per isolate so each OG render doesn't re-download the TTFs from
// our own origin (that fetch is billed as site bandwidth).
let fontsPromise: ReturnType<typeof fetchFonts> | undefined;
function loadFonts(origin: string) {
  fontsPromise ??= fetchFonts(origin).catch((err) => {
    fontsPromise = undefined;
    throw err;
  });
  return fontsPromise;
}

async function fetchFonts(origin: string) {
  return Promise.all(
    FONTS.map(async ({ name, weight, style, filePath }) => {
      const data = await fetch(`${origin}/public/fonts/${filePath}`).then(
        (r) => {
          if (!r.ok)
            throw new Error(`font fetch failed: ${filePath} ${r.status}`);
          return r.arrayBuffer();
        },
      );
      return { name, weight, style, data };
    }),
  );
}

// ─── amount formatter ─────────────────────────────────────────────────────────

// amount is sats for BTC gifts and dollars for USD gifts.
function formatAmount(amount: string, denom: string, satDisplay: string) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return null;

  if (denom.toUpperCase() === "USD") {
    const primary = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(n);
    return { primary, unit: "", isBtc: false };
  }

  const isBtc = satDisplay === "symbol" || !satDisplay;
  return {
    primary: n.toLocaleString("en-US"),
    unit: isBtc ? "" : "SAT",
    isBtc,
  };
}

// ─── card ─────────────────────────────────────────────────────────────────────

// Largest size at which the amount still fits the width of the card.
// ponytail: widths are estimated per character; retune if the font changes.
function amountSize({ primary, unit, isBtc }) {
  let ems = isBtc ? 0.66 : 0;
  for (const c of primary) ems += c === "," || c === "." ? 0.3 : 0.66;
  if (unit) ems += 1;
  return Math.min(200, Math.floor(1056 / ems));
}

// A payment card: wordmark top right, amount and one line bottom left.
function GiftCard({
  origin,
  amount,
}: {
  origin: string;
  amount: ReturnType<typeof formatAmount>;
}) {
  const size = amount ? amountSize(amount) : 0;
  // satori has no baseline alignment; the margin below lines SAT up by hand.
  const unitSize = Math.max(36, Math.round(size * 0.36));

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
      }}
    >
      <img
        src={BACKGROUND}
        width={1200}
        height={628}
        style={{ position: "absolute", top: 0, left: 0 }}
      />
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px 56px",
          color: "#fff",
          fontFamily: "Poppins",
        }}
      >
        <div style={{ display: "flex", justifyContent: "flex-start" }}>
          <img
            src={`${origin}/public/wordmarkWhite.png`}
            width={301}
            height={34}
          />
        </div>

        {amount ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "flex-end" }}>
              <span
                style={{
                  fontSize: size,
                  fontWeight: 600,
                  letterSpacing: "-0.04em",
                  lineHeight: 1.1,
                }}
              >
                {(amount.isBtc ? "₿" : "") + amount.primary}
              </span>
              {amount.unit ? (
                <span
                  style={{
                    fontSize: unitSize,
                    fontWeight: 500,
                    lineHeight: 1.1,
                    marginLeft: 20,
                    marginBottom: Math.round(0.45 * (size - unitSize)),
                  }}
                >
                  {amount.unit}
                </span>
              ) : null}
            </div>
            <span style={{ fontSize: 48, fontWeight: 500 }}>
              You received a gift
            </span>
          </div>
        ) : (
          <span
            style={{ fontSize: 80, fontWeight: 600, letterSpacing: "-0.03em" }}
          >
            You received a gift
          </span>
        )}
      </div>
    </div>
  );
}

// ─── handler ──────────────────────────────────────────────────────────────────

export default async (request: Request, _context: Context) => {
  const p = new URL(request.url).searchParams;
  const { origin } = new URL(request.url);

  const amount = p.get("amount") ?? "";
  const denom = p.get("denom") ?? "BTC";
  const satDisplay = p.get("satDisplay") ?? "symbol";

  const fonts = await loadFonts(origin);

  const image = new ImageResponse(
    <GiftCard
      origin={origin}
      amount={formatAmount(amount, denom, satDisplay)}
    />,
    { width: 1200, height: 628, fonts },
  );

  const response = new Response(image.body, image);
  for (const [key, value] of Object.entries(IMAGE_CACHE_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
};

export const config: Config = { cache: "manual", path: "/og-gift" };
