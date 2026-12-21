"use strict";

// Pure helpers for /pools (src/js/pool.js). Amounts are sats.
(function () {
  const MAX_SATS = 100000000;

  function progressPercent(current, goal) {
    const c = Number(current);
    const g = Number(goal);
    if (!(g > 0) || Number.isNaN(c)) return 0;
    return Math.min(100, Math.max(0, (c / g) * 100));
  }

  const hasPrice = (p) => typeof p === "number" && p > 0;

  function satsToFiat(sats, btcPrice) {
    if (typeof sats !== "number" || !hasPrice(btcPrice)) return null;
    return sats * (btcPrice / 1e8);
  }

  function formatAmount(sats, denomination, btcPrice) {
    const fiat = denomination === "SAT" ? null : satsToFiat(sats, btcPrice);
    if (fiat === null) return "₿" + (sats || 0).toLocaleString("en-US");
    // formatCurrency is a top-level const in format-currency.js, not a window property.
    return formatCurrency({ amount: fiat.toFixed(2), code: denomination })[0];
  }

  function backoffDelay(elapsedMs) {
    if (elapsedMs < 60000) return 5000;
    if (elapsedMs < 180000) return 10000;
    if (elapsedMs < 600000) return 20000;
    return 30000;
  }

  const isValidSats = (n) => Number.isInteger(n) && n >= 1 && n <= MAX_SATS;

  function validateRefundAddress(value, isEvm, label) {
    const v = String(value || "").trim();
    if (!v) return { ok: true, value: "" };
    if (isEvm && !/^0x[0-9a-fA-F]{40}$/.test(v))
      return {
        ok: false,
        error: "Enter a valid " + label + " address (0x + 40 hex characters).",
      };
    if (!isEvm && v.length < 10)
      return { ok: false, error: "Enter a valid refund address." };
    return { ok: true, value: v };
  }

  // "ok" renders; "missing" is not-found; anything else is couldn't-load.
  function classifyPoolResponse(httpStatus, json) {
    if (httpStatus === 200) {
      return json?.status === "SUCCESS" && json.data ? "ok" : "missing";
    }
    if (httpStatus === 400 && json?.error === "invalid_id") return "missing";
    return "failed";
  }

  globalThis.PoolLogic = {
    progressPercent,
    satsToFiat,
    validateRefundAddress,
    formatAmount,
    backoffDelay,
    isValidSats,
    classifyPoolResponse,
  };
})();
