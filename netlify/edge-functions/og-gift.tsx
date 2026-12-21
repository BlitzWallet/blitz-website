// @ts-nocheck
import type { Config, Context } from "@netlify/edge-functions";
import { ogResponse } from "./assets/OgCard.tsx";

export default async (request: Request, _context: Context) => {
  const p = new URL(request.url).searchParams;

  // amount is sats for BTC gifts and dollars for USD gifts.
  const n = Number(p.get("amount"));
  const hasAmount = Number.isFinite(n) && n > 0;
  const isUSD = (p.get("denom") ?? "BTC").toUpperCase() === "USD";
  const satDisplay = p.get("satDisplay") ?? "symbol";
  const isBtc = !isUSD && (satDisplay === "symbol" || !satDisplay);

  return ogResponse(request, "amount|denom|satDisplay", {
    amountLabel: !hasAmount
      ? null
      : isUSD
        ? new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: "USD",
          }).format(n)
        : n.toLocaleString("en-US"),
    icon: isBtc,
    unit: !isUSD && !isBtc ? "SAT" : "",
    caption: "You received a gift",
  });
};

export const config: Config = { cache: "manual", path: "/og-gift" };
