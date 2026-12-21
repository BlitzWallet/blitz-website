"use strict";

// /paylink/:id (pages/paylink/index.njk). The page is static; everything about
// the request is fetched live, because the HTML is cached at the edge and a
// request can be paid at any moment.
(function () {
  const root = document.getElementById("paylink");
  const PAYLINK_ID = root.dataset.paylinkId;
  const $ = (id) => document.getElementById(id);
  const show = (id, on = true) => ($(id).hidden = !on);
  const text = (id, value) => ($(id).textContent = value);

  const SWAP_STORAGE_KEY = "paylink_swap_" + PAYLINK_ID;
  const SWAP_HISTORY_KEY = "blitz_swap_history";
  const MIN_STABLE_SATS = 1300;

  // Flashnet is proxied through the VPS so its key stays server-side.
  const FLASHNET_PROXY_URL = "/handleFLashnetRequset";
  const STABLE_POLL_MS = 6000;
  const MAX_STABLE_POLLS = 150; // ~15 min
  const LN_POLL_MS = 10000;
  const FLASHNET_FAILED = new Set([
    "failed",
    "expired",
    "refunded",
    "unfulfilled",
  ]);

  const NETWORK_MAP = {
    ethereum: {
      chainId: 1,
      usdc: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
      usdt: "0xdac17f958d2ee523a2206206994597c13d831ec7",
      decimals: 6,
    },
    polygon: {
      chainId: 137,
      usdc: "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359",
      usdt: null,
      decimals: 6,
    },
    arbitrum: {
      chainId: 42161,
      usdc: "0xaf88d065e77c8cc2239327c5edb3a432268e5831",
      usdt: "0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9",
      decimals: 6,
    },
    optimism: {
      chainId: 10,
      usdc: "0x0b2c639c533813f4aa9d7837caf62653d097ff85",
      usdt: "0x94b008aa00579c1307b0ef2c499ad98a8ce58e58",
      decimals: 6,
    },
    base: {
      chainId: 8453,
      usdc: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
      usdt: null,
      decimals: 6,
    },
    bsc: {
      chainId: 56,
      usdc: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d",
      usdt: "0x55d398326f99059fF775485246999027B3197955",
      decimals: 18,
    },
    solana: { chainId: null, usdc: null, usdt: null },
    tron: { chainId: null, usdc: null, usdt: null },
  };
  const NETWORK_LABELS = {
    ethereum: "Ethereum",
    polygon: "Polygon",
    arbitrum: "Arbitrum",
    optimism: "Optimism",
    base: "Base",
    bsc: "BNB",
    solana: "Solana",
    tron: "Tron",
  };
  const CURRENCY_NETWORKS = {
    USDC: [
      "ethereum",
      "arbitrum",
      "optimism",
      "polygon",
      "base",
      "bsc",
      "solana",
    ],
    USDT: ["ethereum", "arbitrum", "optimism", "bsc", "tron"],
  };

  // ── State ────────────────────────────────────────────────────────────
  let paylink = null;
  let selectedNetwork = null;
  let selectedCurrency = "USDC";
  let refundAddress = null;
  let depositAddress = null;
  let amountInRaw = null;
  let currentChainId = null;
  let currentTokenAddress = null;
  let currentQuoteId = null;
  let currentAttemptId = null;
  let currentOrderId = null;
  let currentReadToken = null;
  let depositDetected = false;
  let txHashSubmitted = false;
  let bitcoinInvoice = null;
  let stableTimer = null;
  let stableActive = false;
  let stablePolls = 0;
  let lnTimer = null;
  let lnActive = false;

  // ── Helpers ──────────────────────────────────────────────────────────
  const isMobileDevice = () =>
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent,
    );

  const usd = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  });
  function amountLabel(data) {
    if (data.currencyType !== "BTC" && Number(data.displayAmount ?? 0) > 0) {
      return usd.format(Number(data.displayAmount));
    }
    return "₿" + Number(data.amount ?? 0).toLocaleString("en-US");
  }

  function networkLabel(n) {
    return NETWORK_LABELS[n] || (n ? n[0].toUpperCase() + n.slice(1) : "");
  }

  function formatTokenAmount(raw, decimals) {
    return raw ? (Number(raw) / 10 ** decimals).toFixed(2) : "";
  }

  async function post(path, body, ms = 8000) {
    return fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(ms),
    });
  }

  function showScreen(id) {
    document
      .querySelectorAll(".paylink__pay .tips-screen")
      .forEach((s) => s.classList.remove("active"));
    $(id).classList.add("active");
    closeAddressSheet();
    show("pl-address-btn", ADDRESS_SCREENS.has(id) && !!depositAddress);
  }

  // The address only lives in a half modal, opened from the top-left button.
  const ADDRESS_SCREENS = new Set(["screen-stable-pay", "screen-invoice"]);
  const closeAddressSheet = () =>
    $("pl-address-sheet").classList.remove("active");

  function openAddressSheet() {
    const invoice = $("screen-invoice").classList.contains("active");
    text("pl-address-title", invoice ? "Lightning invoice" : "Deposit address");
    const box = $("pl-address-text");
    box.replaceChildren();
    // Invoices and 0x/base58 addresses read better in short, alternating groups.
    (depositAddress.match(/.{1,5}/g) || []).forEach((g, i) => {
      const span = document.createElement("span");
      span.textContent = g + " ";
      if (i % 2) span.className = "pl-sheet__alt";
      box.append(span);
    });
    $("pl-address-sheet").classList.add("active");
  }

  function showAlert(message) {
    text("alert-message", message);
    $("alert-overlay").classList.add("active");
  }

  // A button click flips its own label (like /gift); a QR tap shows a toast.
  async function copy(value, btn, done = "Address copied") {
    let ok = true;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      ok = false;
    }
    if (!btn)
      return BlitzToast.show(ok ? "Copied to clipboard" : "Couldn't copy");
    btn._label ??= btn.textContent;
    btn.textContent = ok ? done : "Couldn't copy";
    clearTimeout(btn._t);
    btn._t = setTimeout(() => {
      btn.textContent = btn._label;
      btn._label = null;
    }, 2000);
  }

  // ── Swap context (resume) and history ────────────────────────────────
  const readJson = (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  const clearSwapContext = () => localStorage.removeItem(SWAP_STORAGE_KEY);

  function persistSwapContext() {
    localStorage.setItem(
      SWAP_STORAGE_KEY,
      JSON.stringify({
        quoteId: currentQuoteId,
        attemptId: currentAttemptId,
        orderId: currentOrderId,
        readToken: currentReadToken,
        selectedNetwork,
        selectedCurrency,
        depositAddress,
        amountInRaw: amountInRaw != null ? amountInRaw.toString() : null,
        currentChainId,
        currentTokenAddress,
        time: Date.now(),
      }),
    );
  }

  function saveToSwapHistory(entry) {
    const history = readJson(SWAP_HISTORY_KEY, []);
    history.unshift(entry);
    localStorage.setItem(
      SWAP_HISTORY_KEY,
      JSON.stringify(history.slice(0, 50)),
    );
  }

  function renderSwapHistory() {
    const list = $("pl-swap-history-list");
    const history = readJson(SWAP_HISTORY_KEY, []);
    list.replaceChildren();
    if (!history.length) {
      const p = document.createElement("p");
      p.className = "flow__note";
      p.textContent = "No swaps yet.";
      list.append(p);
      return;
    }
    for (const entry of history) {
      const chain = String(
        entry.selectedNetwork || entry.network || "",
      ).toLowerCase();
      const currency = String(
        entry.selectedCurrency || entry.currency || "",
      ).toLowerCase();
      const quoteId = String(entry.quoteId || entry.currentQuoteId || "");
      const icon = chain === "bsc" ? "bnb" : chain;
      const row = document.createElement("div");
      row.className = "swap-quote";
      // Only fixed paths and the (escaped) text nodes below reach the DOM.
      row.innerHTML =
        '<div class="chain-icon-wrapper"><img class="chain-icon" alt="" /><img class="token-overlay" alt="" /></div>' +
        '<div class="quote-middle"><div class="quote-id"></div><div class="quote-time"></div></div>' +
        '<button type="button" class="copy-btn">Copy</button>';
      const [chainImg, tokenImg] = row.querySelectorAll("img");
      chainImg.src =
        "/src/assets/images/chain-" +
        encodeURIComponent(icon) +
        (chain === "polygon" ? ".png" : ".svg");
      tokenImg.src =
        "/src/assets/images/" +
        (currency === "usdc" ? "usdc" : "usdt") +
        ".svg";
      row.querySelector(".quote-id").textContent = quoteId;
      row.querySelector(".quote-time").textContent = new Date(
        entry.time || entry.timestamp,
      ).toLocaleString();
      const btn = row.querySelector(".copy-btn");
      btn.addEventListener("click", async () => {
        let ok = true;
        try {
          await navigator.clipboard.writeText(quoteId);
        } catch {
          ok = false;
        }
        clearTimeout(btn._t);
        btn.classList.toggle("copied", ok);
        btn.textContent = ok ? "Copied!" : "Failed";
        btn._t = setTimeout(() => {
          btn.classList.remove("copied");
          btn.textContent = "Copy";
        }, 1500);
      });
      list.append(row);
    }
  }

  // ── Reset ────────────────────────────────────────────────────────────
  function resetToInitial() {
    stopLnPolling();
    stopStablePolling();
    txHashSubmitted = false;
    depositDetected = false;
    currentOrderId = currentReadToken = currentQuoteId = null;
    selectedNetwork = depositAddress = amountInRaw = null;
    currentChainId = currentTokenAddress = refundAddress = null;
    clearSwapContext();
    document
      .querySelectorAll(".network-card")
      .forEach((c) => c.classList.remove("selected"));
    text("stable-processing-status", "Waiting for payment…");
    $("qr-stable-address").replaceChildren();
    $("invoice-qr-code").replaceChildren();
    $("btn-btc").disabled = false;
    showScreen("screen-initial");
  }

  // ── Paid / success ───────────────────────────────────────────────────
  function showPaid() {
    stopLnPolling();
    stopStablePolling();
    clearSwapContext();
    show("pl-lead", false);
    show("pl-history", false);
    showScreen("screen-paid");
  }

  function showSuccess() {
    stopLnPolling();
    stopStablePolling();
    clearSwapContext();
    show("pl-lead", false);
    showScreen("screen-success");
  }

  // ── Lightning ────────────────────────────────────────────────────────
  // The backend answers DENIED once someone else has already paid.
  async function createInvoice(extra) {
    const res = await post(
      "/createPayLinkInvoice",
      { paylinkId: PAYLINK_ID, ...extra },
      20000,
    );
    const json = await res.json().catch(() => null);
    if (json?.error === "Paylink has been paid") {
      showPaid();
      return null;
    }
    return json?.status === "SUCCESS" ? json : null;
  }

  function buildInvoiceScreen(invoice) {
    bitcoinInvoice = depositAddress = invoice;
    const label = Number(paylink?.amount ?? 0) > 0 ? amountLabel(paylink) : "";
    text("invoice-amount", label);
    show("invoice-amount", !!label);

    const qr = $("invoice-qr-code");
    qr.replaceChildren();
    new window.QRCode(qr, {
      text: invoice.toUpperCase(),
      width: 220,
      height: 220,
      correctLevel: window.QRCode.CorrectLevel.M,
    });

    const primary = $("invoice-primary-btn");
    if (isMobileDevice()) {
      primary.textContent = "Open wallet";
      primary.onclick = () =>
        (window.location.href = "lightning:" + bitcoinInvoice);
    } else {
      primary.textContent = "Copy invoice";
      primary.onclick = () => copy(invoice, primary, "Invoice copied");
    }
    $("invoice-qr-wrapper").onclick = () => copy(invoice);
  }

  async function startBtcFlow() {
    $("btn-btc").disabled = true;
    showScreen("screen-creating-invoice");
    try {
      const json = await createInvoice();
      if (!json?.invoice) {
        if (!$("screen-paid").classList.contains("active")) {
          showAlert("Could not create a Lightning invoice. Please try again.");
          showScreen("screen-initial");
        }
        return;
      }
      currentAttemptId = json.attemptId || null;
      buildInvoiceScreen(json.invoice);
      showScreen("screen-invoice");
      startLnPolling();
    } catch {
      showAlert("Network error. Please try again.");
      showScreen("screen-initial");
    } finally {
      $("btn-btc").disabled = false;
    }
  }

  async function startCashAppFlow() {
    const btn = $("btn-cashapp");
    btn.disabled = true;
    try {
      const json = await createInvoice();
      if (!json?.invoice) throw new Error("invoice");
      bitcoinInvoice = depositAddress = json.invoice;
      currentAttemptId = json.attemptId || null;
      startLnPolling();
      window.location.href =
        "https://cash.app/launch/lightning/" + encodeURIComponent(json.invoice);
    } catch {
      if (!$("screen-paid").classList.contains("active")) {
        showAlert("Could not create a Lightning invoice. Please try again.");
      }
    } finally {
      setTimeout(() => (btn.disabled = false), 500);
    }
  }

  // Polls while the payer is on the invoice screen or away in their wallet.
  function startLnPolling() {
    stopLnPolling();
    lnActive = true;
    if (document.visibilityState !== "hidden")
      lnTimer = setTimeout(pollLn, LN_POLL_MS);
  }

  function stopLnPolling() {
    lnActive = false;
    clearTimeout(lnTimer);
    lnTimer = null;
  }

  async function pollLn() {
    lnTimer = null;
    if (!lnActive) return;
    try {
      const res = await post(
        "/getPaylinkData",
        {
          paylinkId: PAYLINK_ID,
          checkInvoice: true,
          ...(currentAttemptId ? { attemptId: currentAttemptId } : {}),
        },
        15000,
      );
      if (res.ok) {
        const data = (await res.json())?.data;
        if (data?.attemptPaid) return showSuccess();
        // Paid by someone else while this payer waited: never a success screen.
        if (data?.isPaid) return showPaid();
      }
    } catch {
      /* transient: keep polling */
    }
    if (lnActive) lnTimer = setTimeout(pollLn, LN_POLL_MS);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      clearTimeout(lnTimer);
      lnTimer = null;
    } else if (lnActive && !lnTimer) {
      lnTimer = setTimeout(pollLn, LN_POLL_MS);
    }
  });

  // ── Stablecoins: choose ──────────────────────────────────────────────
  function renderNetworks() {
    const grid = $("network-grid");
    grid.replaceChildren();
    for (const n of CURRENCY_NETWORKS[selectedCurrency]) {
      const card = document.createElement("button");
      card.type = "button";
      card.className =
        "network-card" + (n === selectedNetwork ? " selected" : "");
      card.dataset.network = n;
      card.textContent = NETWORK_LABELS[n];
      grid.append(card);
    }
  }

  function showNetworkSelect() {
    const usdAmount = Number(paylink.displayAmount ?? paylink.rawAmount ?? 0);
    const btcPrice = Number(paylink.bitcoinPrice ?? 0);
    const sats =
      paylink.currencyType !== "BTC" && usdAmount > 0 && btcPrice > 0
        ? Math.round((usdAmount / btcPrice) * 1e8)
        : Number(paylink.amount ?? 0);
    if (sats < MIN_STABLE_SATS) {
      return showAlert(
        "Minimum USDC/USDT amount is ₿" +
          MIN_STABLE_SATS.toLocaleString("en-US") +
          ".",
      );
    }
    selectedNetwork = null;
    renderNetworks();
    showScreen("screen-network");
  }

  function selectCurrency(currency) {
    selectedCurrency = currency;
    selectedNetwork = null;
    $("btn-usdc").classList.toggle("active", currency === "USDC");
    $("btn-usdt").classList.toggle("active", currency === "USDT");
    renderNetworks();
  }

  function toRefundAddress() {
    if (!selectedNetwork) return showAlert("Please select a network.");
    const input = $("refund-address-input");
    input.value = "";
    input.placeholder =
      "Your " + networkLabel(selectedNetwork) + " address (optional)";
    showScreen("screen-refund-address");
  }

  // ── Stablecoins: swap + deposit screen ───────────────────────────────
  function renderStablePayScreen() {
    text(
      "stable-screen-title",
      "Send " + selectedCurrency + " on " + networkLabel(selectedNetwork),
    );
    text(
      "stable-amount",
      formatTokenAmount(
        amountInRaw,
        NETWORK_MAP[selectedNetwork]?.decimals || 6,
      ) +
        " " +
        selectedCurrency,
    );

    const qr = $("qr-stable-address");
    qr.replaceChildren();
    new window.QRCode(qr, {
      text: depositAddress,
      width: 220,
      height: 220,
      correctLevel: window.QRCode.CorrectLevel.H,
    });

    const primary = $("stable-primary-btn");
    const evm = !!(currentTokenAddress && currentChainId);
    if (isMobileDevice()) {
      primary.textContent = "Open wallet";
      primary.hidden = !evm;
      primary.onclick = openStableWallet;
    } else {
      primary.textContent = "Connect and pay";
      primary.hidden = !evm;
      primary.onclick = connectAndPay;
    }

    $("stable-qr-wrapper").onclick = () => copy(depositAddress);

    show("stable-tron-error", false);
    show("stable-tron-submit", selectedNetwork === "tron");
    if (selectedNetwork === "tron") $("stable-tron-txhash").value = "";
  }

  async function createSwap() {
    refundAddress = $("refund-address-input").value.trim() || null;
    show("creating-spinner");
    show("creating-status");
    text("creating-status", "Creating swap…");
    show("creating-error", false);
    show("creating-back-btn", false);
    showScreen("screen-creating-swap");

    try {
      const json = await createInvoice({
        network: selectedNetwork,
        currency: selectedCurrency,
        ...(refundAddress ? { refundAddress } : {}),
      });
      if (!json) {
        if ($("screen-paid").classList.contains("active")) return;
        throw new Error("create-failed");
      }
      if (!json.depositAddress) throw new Error("create-failed");

      depositAddress = json.depositAddress;
      amountInRaw = BigInt(String(json.amountIn));
      currentQuoteId = json.quoteId;
      currentAttemptId = json.attemptId || null;

      const entry = NETWORK_MAP[selectedNetwork] || {};
      currentChainId = entry.chainId || null;
      currentTokenAddress = currentChainId
        ? entry[selectedCurrency.toLowerCase()] || null
        : null;

      txHashSubmitted = false;
      depositDetected = false;
      currentOrderId = currentReadToken = null;

      saveToSwapHistory({
        quoteId: currentQuoteId,
        selectedNetwork,
        selectedCurrency,
        time: Date.now(),
      });
      persistSwapContext();

      renderStablePayScreen();
      showScreen("screen-stable-pay");
      // Tron is the one chain Flashnet can't auto-detect: it waits for the
      // manual proof-of-payment. Every other chain polls straight away.
      if (selectedNetwork !== "tron") startStablePolling();
    } catch {
      text("creating-error", "Failed to create swap. Please try again.");
      show("creating-error");
      show("creating-status", false);
      show("creating-spinner", false);
      show("creating-back-btn");
    }
  }

  // ── Wallet hand-off ──────────────────────────────────────────────────
  function openStableWallet() {
    if (
      !currentTokenAddress ||
      !depositAddress ||
      !currentChainId ||
      !amountInRaw
    )
      return;
    // ERC-20 transfer per EIP-681; the uint256 value is decimal, not hex.
    window.location.href = `ethereum:${currentTokenAddress}@${currentChainId}/transfer?address=${depositAddress}&uint256=${amountInRaw}`;
  }

  async function connectAndPay() {
    if (
      !window.ethereum ||
      !currentTokenAddress ||
      !depositAddress ||
      !currentChainId ||
      !amountInRaw
    ) {
      return copy(depositAddress, $("stable-primary-btn"));
    }
    try {
      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: "0x" + currentChainId.toString(16) }],
      });
      const data =
        "0xa9059cbb" +
        depositAddress.replace("0x", "").toLowerCase().padStart(64, "0") +
        amountInRaw.toString(16).padStart(64, "0");
      // Flashnet detects the deposit on its own; the poll already running
      // picks it up, so there is nothing to submit here.
      await window.ethereum.request({
        method: "eth_sendTransaction",
        params: [{ from: accounts[0], to: currentTokenAddress, data }],
      });
    } catch (err) {
      copy(depositAddress, $("stable-primary-btn"));
    }
  }

  // ── Tron: manual proof of payment ────────────────────────────────────
  function showTronError(message) {
    text("stable-tron-error", message);
    show("stable-tron-error");
  }

  async function submitTronDeposit() {
    const txHash = $("stable-tron-txhash").value.trim();
    if (txHash.length < 10)
      return showTronError("Enter a valid transaction hash.");
    if (txHashSubmitted) return;
    txHashSubmitted = true;
    showScreen("screen-stable-processing");
    text("stable-processing-status", "Confirming your payment…");
    try {
      const res = await post(FLASHNET_PROXY_URL, {
        action: "submit",
        quoteId: currentQuoteId,
        txHash,
        idempotencyKey: "paylink-quote:" + currentQuoteId,
      });
      if (!res.ok) throw new Error("submit-failed");
      const json = await res.json();
      currentOrderId =
        json.orderId || json.order?.orderId || json.order?.id || null;
      currentReadToken = json.readToken || json.order?.readToken || null;
      if (!currentOrderId) throw new Error("no-order-id");
      depositDetected = true;
      persistSwapContext();
      startStablePolling();
    } catch {
      txHashSubmitted = false;
      showScreen("screen-stable-pay");
      showTronError("Submission failed. Check the hash and try again.");
    }
  }

  // ── Flashnet status polling ──────────────────────────────────────────
  function statusLabel(status) {
    switch (status) {
      case "processing":
      case "confirming":
        return "Confirming your payment…";
      case "bridging":
      case "swapping":
      case "awaiting_approval":
        return "Swapping to Bitcoin…";
      case "delivering":
        return "Delivering your Bitcoin…";
      case "refunding":
        return "Refunding your payment…";
      default:
        return "Processing swap…";
    }
  }

  function startStablePolling() {
    stopStablePolling();
    stableActive = true;
    stablePolls = 0;
    stableTimer = setTimeout(pollStable, STABLE_POLL_MS);
  }

  function stopStablePolling() {
    stableActive = false;
    clearTimeout(stableTimer);
    stableTimer = null;
  }

  async function pollStable() {
    stableTimer = null;
    if (!stableActive) return;
    if (!document.hidden) {
      try {
        // No orderId yet: ask by quoteId to detect the deposit and learn the
        // order Flashnet created. After that, ask by orderId.
        const body = { action: "status" };
        if (currentOrderId) body.orderId = currentOrderId;
        else body.quoteId = currentQuoteId;
        if (currentReadToken) body.readToken = currentReadToken;
        const res = await post(FLASHNET_PROXY_URL, body);
        const order = res.ok ? (await res.json())?.order : null;
        if (!stableActive) return;
        if (order?.id) {
          currentOrderId = order.id;
          if (!depositDetected) {
            depositDetected = true;
            persistSwapContext();
            showScreen("screen-stable-processing");
          }
          if (order.status)
            text("stable-processing-status", statusLabel(order.status));
          if (order.status === "completed") return onSwapCompleted();
          if (FLASHNET_FAILED.has(order.status)) return onSwapFailed();
        }
      } catch {
        /* transient: keep polling */
      }
    }
    if (++stablePolls >= MAX_STABLE_POLLS) return onSwapTimeout();
    stableTimer = setTimeout(pollStable, STABLE_POLL_MS);
  }

  function onSwapCompleted() {
    markPaid(); // records the credit in the Blitz backend; success isn't blocked on it
    showSuccess();
  }

  function onSwapFailed() {
    stopStablePolling();
    clearSwapContext();
    text(
      "failed-quote-id",
      currentQuoteId ? "Quote ID: " + currentQuoteId : "",
    );
    showScreen("screen-swap-failed");
  }

  function onSwapTimeout() {
    stopStablePolling();
    text(
      "timeout-quote-id",
      currentQuoteId ? "Quote ID: " + currentQuoteId : "",
    );
    showScreen("screen-timeout");
  }

  // Bounded retry so a slow backend still records the payment.
  async function markPaid() {
    for (let i = 0; i < 5; i++) {
      try {
        const res = await post("/getPaylinkData", {
          paylinkId: PAYLINK_ID,
          checkInvoice: true,
          ...(currentAttemptId ? { attemptId: currentAttemptId } : {}),
        });
        const data = (await res.json())?.data;
        if (data?.attemptPaid || data?.isPaid) return;
      } catch {
        /* retry */
      }
      await new Promise((r) => setTimeout(r, 3000));
    }
  }

  // ── Load ─────────────────────────────────────────────────────────────
  function closed(kind) {
    show("pl-card", false);
    show("pl-missing", kind === "missing");
    show("pl-failed", kind === "failed");
    show("pl-done");
  }

  // A backend or network failure is not the same as a missing request.
  async function fetchPaylink() {
    try {
      const res = await post(
        "/getPaylinkData",
        { paylinkId: PAYLINK_ID, shouldLoadBitcoinPrice: true },
        8000,
      );
      if (res.status >= 500) return { state: "failed" };
      const json = await res.json();
      if (json?.status === "SUCCESS" && json.data)
        return { state: "ok", data: json.data };
      return { state: "missing" };
    } catch {
      return { state: "failed" };
    }
  }

  function renderRequest(data) {
    text("pl-title", (data.name || "Someone") + " requested");
    const hasAmount = Number(data.amount ?? 0) > 0;
    if (hasAmount) text("pl-amount", amountLabel(data));
    show("pl-amount", hasAmount);
    if (data.description) text("pl-note", "for " + data.description);
    show("pl-note", !!data.description);
    document.title =
      (data.name || "Someone") +
      " is requesting " +
      (hasAmount ? amountLabel(data) : "a payment");
  }

  // Picks up an unfinished stablecoin swap from this browser.
  function resumeSwap(stored) {
    currentQuoteId = stored.quoteId;
    currentAttemptId = stored.attemptId || null;
    currentOrderId = stored.orderId || null;
    currentReadToken = stored.readToken || null;
    selectedNetwork = stored.selectedNetwork || null;
    selectedCurrency = stored.selectedCurrency || "USDC";
    depositAddress = stored.depositAddress || null;
    amountInRaw =
      stored.amountInRaw != null ? BigInt(stored.amountInRaw) : null;
    currentChainId = stored.currentChainId || null;
    currentTokenAddress = stored.currentTokenAddress || null;
    if (currentOrderId) {
      depositDetected = true;
      showScreen("screen-stable-processing");
    } else {
      renderStablePayScreen();
      showScreen("screen-stable-pay");
    }
    startStablePolling();
  }

  async function load() {
    showScreen("screen-loading");
    const live = await fetchPaylink();
    if (live.state !== "ok") return closed(live.state);
    paylink = live.data;
    renderRequest(paylink);

    if (paylink.isPaid) return showPaid();

    const stored = readJson(SWAP_STORAGE_KEY, null);
    if (stored?.quoteId) return resumeSwap(stored);
    showScreen("screen-initial");
  }

  // ── Events ───────────────────────────────────────────────────────────
  const actions = {
    btc: startBtcFlow,
    stable: showNetworkSelect,
    cashapp: startCashAppFlow,
    currency: (el) => selectCurrency(el.dataset.currency),
    "to-refund": toRefundAddress,
    "to-network": () => showScreen("screen-network"),
    "create-swap": createSwap,
    "submit-tron": submitTronDeposit,
    home: resetToInitial,
    recheck: () => {
      startStablePolling();
      showScreen("screen-stable-processing");
    },
  };

  root.addEventListener("click", (e) => {
    const card = e.target.closest(".network-card");
    if (card) {
      selectedNetwork = card.dataset.network;
      document
        .querySelectorAll(".network-card")
        .forEach((c) => c.classList.toggle("selected", c === card));
      return;
    }
    const el = e.target.closest("[data-action]");
    if (el) actions[el.dataset.action]?.(el);
  });

  $("pl-address-btn").addEventListener("click", openAddressSheet);
  $("pl-address-backdrop").addEventListener("click", closeAddressSheet);
  $("pl-address-copy").addEventListener("click", (e) =>
    copy(depositAddress, e.currentTarget),
  );
  $("pl-history").addEventListener("click", () => {
    renderSwapHistory();
    $("pl-swap-history").classList.add("active");
  });
  $("pl-history-close").addEventListener("click", () =>
    $("pl-swap-history").classList.remove("active"),
  );
  $("alert-ok").addEventListener("click", () =>
    $("alert-overlay").classList.remove("active"),
  );
  $("alert-overlay").addEventListener("click", (e) => {
    if (e.target === e.currentTarget)
      e.currentTarget.classList.remove("active");
  });
  $("pl-retry").addEventListener("click", () => window.location.reload());

  load();
})();
