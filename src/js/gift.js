"use strict";

// /gift/:id (pages/gift/index.njk). The claim secret lives in the URL fragment,
// so it never reaches the server.
(function () {
  const root = document.getElementById("gift");
  const giftId = root.dataset.giftId;
  const el = (name) => document.getElementById("gift-" + name);
  const show = (name, on = true) => (el(name).hidden = !on);
  const text = (name, value) => (el(name).textContent = value);

  function closed(headline, tone, lead, retry = false) {
    text("headline", headline);
    text("tone", tone);
    text("lead", lead);
    show("closed");
    show("retry", retry);
  }

  function render(gift) {
    show("loading", false);
    if (!gift) {
      return closed("This gift was claimed.", "Send one of your own.",
        "Gifts can only be claimed once. You can send one with Blitz Wallet.");
    }

    const isBtc = (gift.denomination || "BTC") === "BTC";
    const useSymbol = gift.satDisplay === "symbol" || !gift.satDisplay;
    const value = (isBtc ? gift.amount : gift.dollarAmount)?.toLocaleString() ?? "";
    text("amount", useSymbol ? (isBtc ? "₿" : "$") + value : value + (isBtc ? " SAT" : " USD"));
    show("amount");
    if (gift.description) {
      text("note", gift.description);
      show("note");
    }

    const type = isBtc ? "Bitcoin" : "dollar";
    if (gift.state === "Claimed") {
      text("tag", "Already claimed");
      show("tag");
      return closed("This gift was claimed.", "Send one of your own.",
        `This ${type} gift has already been claimed.`);
    }
    if (Date.now() > gift.expireTime) {
      text("tag", "Expired");
      show("tag");
      return closed("This gift has expired.", "Send one of your own.",
        `This ${type} gift can no longer be claimed.`);
    }

    if (gift.expireTime) {
      text("tag", "Claim by " + new Date(gift.expireTime).toLocaleDateString());
      show("tag");
    }
    // The whole link, secret included: a phone that scans it opens the app.
    new window.QRCode(el("qr"), { text: window.location.href, width: 200, height: 200 });
    show("steps");
    show("open");
  }

  // A network or server failure is not the same as a claimed gift, so it gets
  // its own state with a retry.
  async function load() {
    let gift = null;
    try {
      const res = await fetch("/getBitcoinGiftDetails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ giftUUID: giftId }),
        signal: AbortSignal.timeout(6000),
      });
      if (res.status >= 500) throw new Error("HTTP " + res.status);
      if (res.ok) {
        const json = await res.json();
        if (json?.status === "SUCCESS") gift = json.data ?? null;
      }
    } catch (err) {
      console.error("[gift]", err.message);
      show("loading", false);
      return closed("We couldn't load your gift.", "Try again.",
        "Check your connection, then try again. Your gift link still works.", true);
    }
    render(gift);
  }

  el("claim").addEventListener("click", () => {
    const secret = window.location.hash.slice(1);
    window.location.href = `blitz-wallet://gift/${giftId}${secret ? "/" + secret : ""}`;
  });

  el("copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      text("copy", "Link copied");
    } catch {
      text("copy", "Couldn't copy");
    }
    setTimeout(() => text("copy", "Copy gift link"), 2000);
  });

  el("retry").addEventListener("click", () => window.location.reload());

  load();
})();
