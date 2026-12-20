"use strict";

// /gift/:id (pages/gift/index.njk). The claim secret lives in the URL fragment,
// so it never reaches the server.
(function () {
  const root = document.getElementById("gift");
  const giftId = root.dataset.giftId;
  const el = (name) => document.getElementById("gift-" + name);
  const show = (name, on = true) => (el(name).hidden = !on);
  const text = (name, value) => (el(name).textContent = value);

  // Claimed, expired and load errors replace the two-panel card with one.
  function closed(kind, title, lead) {
    show("card", false);
    text("done-title", title);
    text("done-lead", lead);
    show("retry", kind === "error");
    show("get", kind !== "error");
    show("done");
  }

  function claimed() {
    closed(
      "claimed",
      "This gift was claimed.",
      "Each gift can only be claimed once. Send one of your own with Blitz.",
    );
  }

  function render(gift) {
    show("loading", false);
    if (!gift) return claimed();

    const isBtc = (gift.denomination || "BTC") === "BTC";
    const useSymbol = gift.satDisplay === "symbol" || !gift.satDisplay;
    const value =
      (isBtc ? gift.amount : gift.dollarAmount)?.toLocaleString() ?? "";
    const amount = useSymbol
      ? (isBtc ? "₿" : "$") + value
      : value + (isBtc ? " SAT" : " USD");

    const isClaimed = gift.state === "Claimed";
    if (isClaimed || Date.now() > gift.expireTime) {
      return isClaimed
        ? claimed()
        : closed(
            "expired",
            "This gift has expired.",
            "It wasn't claimed in time. Ask the sender for a new one.",
          );
    }

    text("amount", amount);
    show("amount");
    if (gift.description) {
      text("note", gift.description);
      show("note");
    }

    if (gift.expireTime) {
      text("tag", "Claim by " + new Date(gift.expireTime).toLocaleDateString());
      show("tag");
    }
    // The whole link, secret included: a phone that scans it opens the app.
    new window.QRCode(el("qr"), {
      text: window.location.href,
      width: 200,
      height: 200,
    });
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
      return closed(
        "error",
        "We couldn't load your gift.",
        "Check your connection, then try again. Your gift link still works.",
      );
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
