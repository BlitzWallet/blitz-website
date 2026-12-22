// @ts-nocheck
// The one OG card for gift and paylink links. Callers only differ in the amount
// and the caption under it.
import { ImageResponse } from "https://deno.land/x/og_edge/mod.ts";
import React from "https://esm.sh/react@18.2.0";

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
          // The catch-all redirects serve HTML with a 200 for unknown paths, so
          // r.ok alone can't tell a missing font from a real one.
          const type = r.headers.get("content-type") ?? "";
          if (!r.ok || type.includes("text/html"))
            throw new Error(
              `font fetch failed: ${r.url} ${r.status} ${type}`,
            );
          return r.arrayBuffer();
        },
      );
      return { name, weight, style, data };
    }),
  );
}

// Largest size at which the amount still fits the card. The ₿ glyph is one
// more character and a unit takes about 1em after the digits.
// ponytail: widths are estimated per character; retune if the font changes.
function amountSize(label: string, icon: boolean, unit: string) {
  let ems = icon ? 0.66 : 0;
  for (const c of label) ems += c === "," || c === "." ? 0.3 : 0.66;
  if (unit) ems += 1;
  return Math.min(150, Math.floor(1056 / ems));
}

const oneLine = {
  maxWidth: 1056,
  overflow: "hidden",
  whiteSpace: "nowrap",
  textOverflow: "ellipsis",
} as const;

function Card({ origin, amountLabel, icon, unit, caption }) {
  const size = amountLabel ? amountSize(amountLabel, icon, unit) : 0;
  const unitSize = Math.max(36, Math.round(size * 0.36));

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "linear-gradient(135deg, #0476F6 0%, #009BF0 100%)",
        fontFamily: "'Poppins', sans-serif",
        color: "#fff",
        padding: "64px 72px 56px",
        boxSizing: "border-box",
        position: "relative",
      }}
    >
      {/* top-left glow */}
      <div
        style={{
          position: "absolute",
          top: -200,
          left: -150,
          width: 600,
          height: 600,
          borderRadius: "50%",
          filter: "blur(80px)",
          background:
            "radial-gradient(circle, rgba(56,189,248,0.45) 0%, rgba(56,189,248,0) 70%)",
        }}
      />
      {/* bottom-right glow */}
      <div
        style={{
          position: "absolute",
          bottom: -200,
          right: -150,
          width: 600,
          height: 600,
          borderRadius: "50%",
          filter: "blur(80px)",
          background:
            "radial-gradient(circle, rgba(3,117,246,0.45) 0%, rgba(3,117,246,0) 70%)",
        }}
      />

      <img src={`${origin}/public/wordmarkWhite.png`} width={301} height={34} />

      {amountLabel ? (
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
              {(icon ? "₿" : "") + amountLabel}
            </span>
            {unit ? (
              <span
                style={{
                  fontSize: unitSize,
                  fontWeight: 600,
                  lineHeight: 1.1,
                  marginLeft: 20,
                  marginBottom: Math.round(0.45 * (size - unitSize)),
                }}
              >
                {unit}
              </span>
            ) : null}
          </div>
          <span style={{ fontSize: 48, fontWeight: 500, ...oneLine }}>
            {caption}
          </span>
        </div>
      ) : (
        <span
          style={{
            fontSize: 80,
            fontWeight: 600,
            letterSpacing: "-0.03em",
            ...oneLine,
          }}
        >
          {caption}
        </span>
      )}
    </div>
  );
}

// `Netlify-Vary` names the query params that change the picture.
export async function ogResponse(
  request: Request,
  vary: string,
  {
    amountLabel,
    icon = false,
    unit = "",
    caption,
  }: {
    amountLabel: string | null;
    icon?: boolean;
    unit?: string;
    caption: string;
  },
) {
  const { origin } = new URL(request.url);
  const image = new ImageResponse(
    <Card
      origin={origin}
      amountLabel={amountLabel}
      icon={icon}
      unit={unit}
      caption={caption}
    />,
    { width: 1200, height: 628, fonts: await loadFonts(origin) },
  );

  const response = new Response(image.body, image);
  for (const [key, value] of Object.entries({
    "Cache-Control": "public, max-age=3600",
    "CDN-Cache-Control": "public, s-maxage=3600",
    "Netlify-CDN-Cache-Control": "public, s-maxage=3600",
    "Netlify-Vary": `query=${vary}`,
    "Content-Type": "image/png",
    "Access-Control-Allow-Origin": "*",
  })) {
    response.headers.set(key, value);
  }
  return response;
}
