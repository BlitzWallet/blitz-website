// @ts-nocheck
import type { Config, Context } from "@netlify/edge-functions";
import { ogResponse } from "./assets/OgCard.tsx";

export default async (request: Request, _context: Context) => {
  const p = new URL(request.url).searchParams;

  const amount = Number(p.get("amount") ?? 0);
  const rawAmount = Number(p.get("rawAmount") ?? 0);
  const showUSD = p.get("currencyType") === "USD" && rawAmount > 0;
  const name = p.get("name");
  const description = p.get("description");

  return ogResponse(request, "amount|rawAmount|currencyType|name|description", {
    amountLabel: showUSD
      ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(rawAmount)
      : amount
        ? amount.toLocaleString("en-US")
        : null,
    icon: !showUSD,
    caption: name
      ? `Pay ${name}${description ? ` for ${description}` : ""}`
      : "Payment request",
  });
};

export const config: Config = { cache: "manual", path: "/og-paylink" };
