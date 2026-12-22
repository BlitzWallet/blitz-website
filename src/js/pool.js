"use strict";

// /pools/:id (pages/pool/index.njk). The HTML is cached at the edge, so the
// pool is fetched live. Pure helpers live in pool-logic.js, swap helpers in
// flow-shared.js. Pool-derived text only goes in through textContent.
(function () {
  const root = document.getElementById("pool");
  const POOL_ID = root.dataset.poolId;
  const $ = (id) => document.getElementById(id);
  const show = (id, on = true) => ($(id).hidden = !on);
  const text = (id, value) => ($(id).textContent = value);

  const HISTORY_KEY = "blitz_pool_swap_history";
  const FLASHNET_PROXY_URL = "/handleFLashnetRequset";
  const STABLE_POLL_MS = 6000;
  const MAX_STABLE_POLLS = 100; // ~10 min
  const SPARK_POLL_MS = 5000;
  const BACKEND_SAFETY_POLL_MS = 60000;
  const MIN_BACKEND_GAP_MS = 5000;
  const DEFAULT_INVOICE_EXPIRY_SECONDS = 3600;
  const SPARK_SDK_URL = "https://esm.sh/@buildonspark/spark-sdk@0.8.6?bundle";
  const BOLT11_DECODER_URL = "https://esm.sh/light-bolt11-decoder@3.2.0";
  const MIN_STABLECOIN_USD = 1;
  const MAX_STABLECOIN_USD = 10000;
  const SAT_PRESETS = [1000, 5000, 10000, 25000, 50000];
  const USD_PRESETS = [1, 5, 10, 25, 50];
  const SATS_ERROR = "Enter a whole number from ₿1 to ₿100,000,000.";
  const CIRCUMFERENCE = 2 * Math.PI * 75;

  const {
    NETWORK_MAP,
    NETWORK_LABELS,
    CURRENCY_NETWORKS,
    FLASHNET_FAILED,
    networkLabel,
    formatTokenAmount,
    statusLabel,
    eip681Uri,
    erc20TransferData,
    readJson,
    pushHistory,
    renderSwapHistory,
  } = window.BlitzFlow;
  const {
    progressPercent,
    formatAmount,
    backoffDelay,
    isValidSats,
    validateRefundAddress,
    classifyPoolResponse,
  } = window.PoolLogic;

  // ── State ────────────────────────────────────────────────────────────
  let pool = null;
  let btcPrice = 0;
  let method = null; // "btc" | "cashapp" | "stable"
  let amountSats = 0;
  let usdAmount = 0;
  let contributorName = "";
  let presetValue = null;

  let selectedNetwork = null;
  let selectedCurrency = "USDC";
  let depositAddress = null;
  let amountInRaw = null;
  let currentChainId = null;
  let currentTokenAddress = null;
  let currentQuoteId = null;
  let currentOrderId = null;
  let currentReadToken = null;
  let depositDetected = false;
  let txHashSubmitted = false;
  let stableTimer = null;
  let stableActive = false;
  let stablePolls = 0;

  // Lightning detection
  let paymentActive = false;
  let currentInvoice = null;
  let currentInvoiceId = null;
  let invoiceAmountSats = 0;
  let lastContributionSats = 0;
  let invoiceCreatedAtMs = 0;
  let invoiceExpiresAtMs = 0;
  let sparkTimer = null;
  let backendTimer = null;
  // Transfer ids the backend already rejected for this invoice; the Spark
  // pre-filter only matches by amount, so another payer can match too.
  const triedTransferIds = new Set();
  let sparkDetectorDisabled = false;
  let backendCheckInFlight = false;
  let lastBackendStartMs = 0;
  let sparkSdkPromise = null;
  let sparkClient = null;
  let bolt11DecoderPromise = null;

  // ── Helpers ──────────────────────────────────────────────────────────
  const isMobileDevice = () =>
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent,
    );

  async function post(path, body, ms = 8000) {
    return fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(ms),
    });
  }

  const ADDRESS_SCREENS = new Set(["screen-stable-pay", "screen-invoice"]);
  const closeAddressSheet = () =>
    $("pl-address-sheet").classList.remove("active");

  function showScreen(id) {
    document
      .querySelectorAll(".paylink__pay .tips-screen")
      .forEach((s) => s.classList.remove("active"));
    $(id).classList.add("active");
    closeAddressSheet();
    show("pl-address-btn", ADDRESS_SCREENS.has(id) && !!depositAddress);
  }
  const activeScreen = () =>
    document.querySelector(".paylink__pay .tips-screen.active")?.id;

  function openAddressSheet() {
    const invoice = $("screen-invoice").classList.contains("active");
    text("pl-address-title", invoice ? "Lightning invoice" : "Deposit address");
    const box = $("pl-address-text");
    box.replaceChildren();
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

  const fmt = (sats) => formatAmount(sats, "SAT", btcPrice);

  // ── Pool info ────────────────────────────────────────────────────────
  function renderInfo() {
    text("pool-title", pool.poolTitle || "Pool");
    const by = pool.creatorName ? "By " + pool.creatorName : "";
    text("pool-by", by);
    show("pool-by", !!by);

    const isClosed = pool.status === "closed";
    const closedDate = pool.closedAt
      ? new Date(pool.closedAt).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        })
      : "";
    text(
      "pool-closed",
      closedDate && closedDate !== "Invalid Date"
        ? "Closed " + closedDate
        : "Closed",
    );
    show("pool-closed", isClosed);
    document.querySelector(".paylink__pay").hidden = isClosed;

    show("pool-progress");
    const pct = progressPercent(pool.currentAmount, pool.goalAmount);
    const fill = root.querySelector(".pool__ring-fill");
    fill.style.strokeDasharray = CIRCUMFERENCE;
    if (!fill.style.strokeDashoffset)
      fill.style.strokeDashoffset = CIRCUMFERENCE; // start empty, then animate
    fill.getBoundingClientRect(); // commit the empty state so the change animates
    requestAnimationFrame(() => {
      fill.style.strokeDashoffset = CIRCUMFERENCE * (1 - pct / 100);
    });
    $("pool-ring").setAttribute("aria-label", Math.round(pct) + "% funded");
    $("pool-ring").removeAttribute("aria-hidden");
    $("pool-ring").setAttribute("role", "img");

    const raised = fmt(Number(pool.currentAmount) || 0);
    text("pool-raised", raised);
    $("pool-raised").style.setProperty("--len", raised.length);
    text("pool-goal", "of " + fmt(Number(pool.goalAmount) || 0) + " goal");

    // Sats lead; the creator's fiat is a quiet secondary line (needs a price).
    const alt = btcPrice > 0;
    text("pool-alt", alt ? "≈ " + formatAmount(Number(pool.currentAmount) || 0, pool.poolDenomination || "USD", btcPrice) + " raised" : "");
    show("pool-alt", alt);
  }

  // ── Terminal screens ─────────────────────────────────────────────────
  function showDone(id) {
    stopPaymentPolling();
    stopStablePolling();
    show("pool-card", false);
    ["pool-missing", "pool-failed", "pool-closed-screen"].forEach((x) =>
      show(x, x === id),
    );
    show("pool-done");
  }

  async function fetchPool() {
    try {
      const res = await post("/getPoolData", { poolId: POOL_ID });
      const json = await res.json().catch(() => null);
      const kind = classifyPoolResponse(res.status, json);
      return kind === "ok" ? { state: "ok", data: json.data } : { state: kind };
    } catch {
      return { state: "failed" };
    }
  }

  async function load() {
    showScreen("screen-loading");
    const live = await fetchPool();
    if (live.state === "missing") return showDone("pool-missing");
    if (live.state !== "ok") return showDone("pool-failed");
    pool = live.data;
    btcPrice = Number(pool.btcPrice) > 0 ? Number(pool.btcPrice) : 0;
    renderInfo();
    if (pool.status !== "closed") showScreen("screen-method");
  }

  // ── Amount ───────────────────────────────────────────────────────────
  // Lightning amounts are sats; stablecoins use USD.
  const amountDenom = () => (method === "stable" ? "USD" : "SAT");

  function presetLabel(v) {
    const denom = amountDenom();
    return denom === "SAT"
      ? "₿" + v.toLocaleString("en-US")
      : formatCurrency({ amount: String(v), code: denom })[0];
  }

  function renderAmountScreen() {
    const grid = $("amount-grid");
    grid.replaceChildren();
    presetValue = null;
    const presets = amountDenom() === "SAT" ? SAT_PRESETS : USD_PRESETS;
    for (const v of presets) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = presetLabel(v);
      b.dataset.value = String(v);
      b.setAttribute("aria-pressed", "false");
      grid.append(b);
    }
    const input = $("amount-custom");
    input.value = "";
    input.placeholder =
      "Custom amount" + (amountDenom() === "SAT" ? " (₿)" : "");
    show("amount-error", false);
    showScreen("screen-amount");
  }

  function setAmountError(message) {
    text("amount-error", message);
    show("amount-error", !!message);
  }

  function amountContinue() {
    const raw = $("amount-custom").value.trim();
    const value = raw !== "" ? Number(raw.replace(/,/g, "")) : presetValue;
    if (value === null || value === undefined || Number.isNaN(value))
      return setAmountError(
        raw !== "" ? "Enter a valid amount." : "Choose an amount.",
      );

    if (method === "stable") {
      if (
        !(
          Number.isFinite(value) &&
          value >= MIN_STABLECOIN_USD &&
          value <= MAX_STABLECOIN_USD
        )
      )
        return setAmountError("Enter an amount from $1 to $10,000.");
      usdAmount = value;
    } else {
      const sats = value;
      if (!isValidSats(sats)) return setAmountError(SATS_ERROR);
      amountSats = sats;
    }
    setAmountError("");
    showScreen("screen-name");
  }

  // ── Create invoice (Lightning, Cash App and stablecoin) ──────────────
  // Returns the response data, or null when a screen was already handled.
  async function createPoolInvoice(body) {
    const res = await post(
      "/createPoolInvoice",
      { poolId: POOL_ID, ...body },
      20000,
    );
    const json = await res.json().catch(() => null);
    if (json?.error === "Pool has been closed") {
      showDone("pool-closed-screen");
      return null;
    }
    if (json?.error === "invalid_amount") {
      setAmountError(SATS_ERROR);
      showScreen("screen-amount");
      return null;
    }
    if (json?.status === "SUCCESS" && json.data) return json.data;
    throw new Error(
      json?.message ||
        json?.reason ||
        "Couldn't create the invoice. Try again.",
    );
  }

  function buildInvoiceScreen(invoice) {
    currentInvoice = depositAddress = invoice;
    const title = $("screen-invoice").querySelector(".flow__title");
    title.textContent = "Send Bitcoin via Lightning";
    show("invoice-qr-wrapper");
    text("invoice-amount", fmt(amountSats));
    show("invoice-amount");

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
      primary.onclick = () => (window.location.href = "lightning:" + invoice);
    } else {
      primary.textContent = "Copy invoice";
      primary.onclick = () => copy(invoice, primary, "Invoice copied");
    }
    $("invoice-qr-wrapper").onclick = () => copy(invoice);
  }

  async function startLightning(cashApp) {
    showScreen("screen-creating-invoice");
    try {
      const data = await createPoolInvoice({
        satAmount: amountSats,
        contributorName,
      });
      if (!data) return;
      currentInvoiceId = data.id;
      buildInvoiceScreen(data.invoice.encodedInvoice);
      showScreen("screen-invoice");
      startPaymentPolling();
      if (cashApp)
        window.location.href =
          "https://cash.app/launch/lightning/" +
          encodeURIComponent(currentInvoice);
    } catch (err) {
      showAlert(
        err instanceof TypeError
          ? "Network error. Please try again."
          : err.message,
      );
      showScreen("screen-name");
    }
  }

  // ── Payment detection ────────────────────────────────────────────────
  // Spark's read-only API every 5s (free), /checkPoolPayment as a 60s safety
  // net, or backoff polling when Spark is unavailable. All stop at expiry.
  const sparkAvailable = () => !sparkDetectorDisabled && !!pool?.sparkAddress;
  const invoiceHasExpired = () =>
    !!invoiceExpiresAtMs && Date.now() >= invoiceExpiresAtMs;

  async function checkPayment(invoiceId) {
    try {
      const res = await post("/checkPoolPayment", { invoiceId });
      if (!res.ok) return { paid: false, error: true };
      return (await res.json()) || { paid: false, error: true };
    } catch {
      return { paid: false, error: true };
    }
  }

  async function getSparkClient() {
    if (sparkClient) return sparkClient;
    if (!sparkSdkPromise) sparkSdkPromise = import(SPARK_SDK_URL);
    const sdk = await sparkSdkPromise;
    sparkClient = sdk.SparkReadonlyClient.createPublic({ network: "MAINNET" });
    return sparkClient;
  }

  async function sparkCheckPaid() {
    const client = await getSparkClient();
    const out = await client.getTransfers({
      sparkAddress: pool.sparkAddress,
      limit: 20,
      createdAfter: new Date(invoiceCreatedAtMs - 60000),
    });
    return ((out && out.transfers) || [])
      .filter(
        (t) =>
          Number(t.totalValue) === invoiceAmountSats &&
          !triedTransferIds.has(t.id),
      )
      .map((t) => t.id);
  }

  function scheduleSparkCheck(ms) {
    clearTimeout(sparkTimer);
    sparkTimer = setTimeout(sparkLoop, ms);
  }
  function scheduleBackendCheck(ms) {
    clearTimeout(backendTimer);
    backendTimer = setTimeout(backendLoop, ms);
  }
  const backendDelay = () => backoffDelay(Date.now() - invoiceCreatedAtMs);

  async function sparkLoop() {
    sparkTimer = null;
    if (!paymentActive || !sparkAvailable()) return;
    if (invoiceHasExpired()) return handleInvoiceExpired();
    if (!document.hidden) {
      try {
        const ids = await sparkCheckPaid();
        if (!paymentActive) return;
        if (ids.length) {
          const result = await confirmWithBackend();
          if (!paymentActive) return;
          if (result === true) return;
          // Backend says our invoice isn't paid: these transfers aren't ours.
          if (result === false) ids.forEach((id) => triedTransferIds.add(id));
          // null (in flight / backend error): leave untried, retry.
        }
      } catch (error) {
        console.error("Spark check failed, using backend polling:", error);
        sparkDetectorDisabled = true;
        scheduleBackendCheck(backendDelay());
        return;
      }
    }
    scheduleSparkCheck(SPARK_POLL_MS);
  }

  async function backendLoop() {
    backendTimer = null;
    if (!paymentActive) return;
    if (invoiceHasExpired()) return handleInvoiceExpired();
    if (!document.hidden) {
      const confirmed = await confirmWithBackend();
      if (confirmed || !paymentActive) return;
    }
    scheduleBackendCheck(
      sparkAvailable() ? BACKEND_SAFETY_POLL_MS : backendDelay(),
    );
  }

  // Records the contribution in the backend; one check in flight at a time.
  async function confirmWithBackend() {
    if (backendCheckInFlight) return null;
    backendCheckInFlight = true;
    lastBackendStartMs = Date.now();
    try {
      const result = await checkPayment(currentInvoiceId);
      if (!paymentActive) return null;
      if (result.paid) {
        stopPaymentPolling();
        showSuccess(invoiceAmountSats);
        return true;
      }
      return result.error ? null : false;
    } finally {
      backendCheckInFlight = false;
    }
  }

  async function resolveInvoiceExpiry() {
    invoiceExpiresAtMs =
      invoiceCreatedAtMs + DEFAULT_INVOICE_EXPIRY_SECONDS * 1000;
    try {
      bolt11DecoderPromise ??= import(BOLT11_DECODER_URL);
      const decoded = (await bolt11DecoderPromise).decode(currentInvoice);
      let timestamp = 0;
      let expiry = DEFAULT_INVOICE_EXPIRY_SECONDS;
      (decoded.sections || []).forEach((s) => {
        if (s.name === "timestamp") timestamp = Number(s.value);
        if (s.name === "expiry") expiry = Number(s.value);
      });
      if (timestamp > 0 && expiry > 0)
        invoiceExpiresAtMs = (timestamp + expiry) * 1000;
    } catch (error) {
      console.error("Could not decode invoice expiry, using default:", error);
    }
  }

  async function handleInvoiceExpired() {
    if (!paymentActive) return;
    stopPaymentPolling();
    // One last check in case the payment landed at the buzzer.
    const result = await checkPayment(currentInvoiceId);
    if (result.paid) return showSuccess(invoiceAmountSats);
    if (activeScreen() !== "screen-invoice") return;
    $("screen-invoice").querySelector(".flow__title").textContent =
      "Invoice expired";
    show("invoice-qr-wrapper", false);
    show("invoice-amount", false);
    // A dead invoice must not stay viewable or copyable.
    closeAddressSheet();
    show("pl-address-btn", false);
    const primary = $("invoice-primary-btn");
    primary.textContent = "New invoice";
    primary.onclick = () => showScreen("screen-name");
  }

  function startPaymentPolling() {
    stopPaymentPolling();
    paymentActive = true;
    sparkDetectorDisabled = false;
    triedTransferIds.clear();
    invoiceAmountSats = amountSats;
    invoiceCreatedAtMs = Date.now();
    resolveInvoiceExpiry();
    if (sparkAvailable()) {
      scheduleSparkCheck(SPARK_POLL_MS);
      scheduleBackendCheck(BACKEND_SAFETY_POLL_MS);
    } else {
      scheduleBackendCheck(backendDelay());
    }
  }

  function stopPaymentPolling() {
    paymentActive = false;
    clearTimeout(sparkTimer);
    clearTimeout(backendTimer);
    sparkTimer = backendTimer = null;
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden || !paymentActive) return;
    if (invoiceHasExpired()) return handleInvoiceExpired();
    // Rate guard: quick tab flipping must not exceed 30 checks/min.
    if (Date.now() - lastBackendStartMs >= MIN_BACKEND_GAP_MS)
      confirmWithBackend();
  });

  // ── Success ──────────────────────────────────────────────────────────
  function showSuccess(sats = 0) {
    stopPaymentPolling();
    stopStablePolling();
    lastContributionSats = sats;
    showScreen("screen-success");
  }

  function backToPool() {
    // The backend caches the pool ~30s, so apply the contribution here.
    if (lastContributionSats > 0)
      pool.currentAmount =
        (Number(pool.currentAmount) || 0) + lastContributionSats;
    lastContributionSats = 0;
    resetFlow();
    renderInfo();
    showScreen("screen-method");
  }

  // ── Stablecoins ──────────────────────────────────────────────────────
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
    show("refund-error", false);
    input.value = "";
    input.placeholder =
      "Your " + networkLabel(selectedNetwork) + " address (optional)";
    showScreen("screen-refund-address");
  }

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
    primary.hidden = !evm;
    if (isMobileDevice()) {
      primary.textContent = "Open wallet";
      primary.onclick = openStableWallet;
    } else {
      primary.textContent = "Connect and pay";
      primary.onclick = connectAndPay;
    }
    $("stable-qr-wrapper").onclick = () => copy(depositAddress);

    show("stable-tron-error", false);
    show("stable-tron-submit", selectedNetwork === "tron");
    if (selectedNetwork === "tron") $("stable-tron-txhash").value = "";
  }

  async function createSwap() {
    const check = validateRefundAddress(
      $("refund-address-input").value,
      !!NETWORK_MAP[selectedNetwork]?.chainId,
      networkLabel(selectedNetwork),
    );
    if (!check.ok) {
      text("refund-error", check.error);
      show("refund-error");
      return showScreen("screen-refund-address");
    }
    show("refund-error", false);
    const refundAddress = check.value;
    show("creating-spinner");
    show("creating-status");
    text("creating-status", "Creating swap…");
    show("creating-error", false);
    show("creating-back-btn", false);
    showScreen("screen-creating-swap");

    try {
      const data = await createPoolInvoice({
        usdAmount,
        contributorName,
        network: selectedNetwork,
        currency: selectedCurrency,
        ...(refundAddress ? { refundAddress } : {}),
      });
      if (!data) return;
      if (!data.depositAddress) throw new Error("create-failed");

      depositAddress = data.depositAddress;
      amountInRaw = BigInt(String(data.amountIn));
      currentQuoteId = data.quoteId;

      const entry = NETWORK_MAP[selectedNetwork] || {};
      currentChainId = entry.chainId || null;
      currentTokenAddress = currentChainId
        ? entry[selectedCurrency.toLowerCase()] || null
        : null;
      txHashSubmitted = false;
      depositDetected = false;
      currentOrderId = currentReadToken = null;

      pushHistory(HISTORY_KEY, {
        poolId: POOL_ID,
        poolTitle: pool.poolTitle || "",
        quoteId: currentQuoteId,
        network: selectedNetwork,
        currency: selectedCurrency,
        usdAmount,
        timestamp: Date.now(),
      });

      renderStablePayScreen();
      showScreen("screen-stable-pay");
      // Tron can't be auto-detected: it waits for the pasted transaction hash.
      if (selectedNetwork !== "tron") startStablePolling();
    } catch (err) {
      text(
        "creating-error",
        err.message && err.message !== "create-failed"
          ? err.message
          : "Failed to create swap. Please try again.",
      );
      show("creating-error");
      show("creating-status", false);
      show("creating-spinner", false);
      show("creating-back-btn");
    }
  }

  function openStableWallet() {
    if (
      !currentTokenAddress ||
      !depositAddress ||
      !currentChainId ||
      !amountInRaw
    )
      return;
    window.location.href = eip681Uri({
      tokenAddress: currentTokenAddress,
      chainId: currentChainId,
      depositAddress,
      amountInRaw,
    });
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
      const data = erc20TransferData(depositAddress, amountInRaw);
      // Flashnet detects the deposit; the running poll picks it up.
      await window.ethereum.request({
        method: "eth_sendTransaction",
        params: [{ from: accounts[0], to: currentTokenAddress, data }],
      });
    } catch {
      copy(depositAddress, $("stable-primary-btn"));
    }
  }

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
        idempotencyKey: "pool-quote:" + currentQuoteId,
      });
      if (!res.ok) throw new Error("submit-failed");
      const json = await res.json();
      currentOrderId =
        json.orderId || json.order?.orderId || json.order?.id || null;
      currentReadToken = json.readToken || json.order?.readToken || null;
      if (!currentOrderId) throw new Error("no-order-id");
      depositDetected = true;
      startStablePolling();
    } catch {
      txHashSubmitted = false;
      showScreen("screen-stable-pay");
      showTronError("Submission failed. Check the hash and try again.");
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
            showScreen("screen-stable-processing");
          }
          if (order.status)
            text("stable-processing-status", statusLabel(order.status));
          if (order.status === "completed") {
            recordContribution(); // success isn't blocked on it
            // ponytail: USD→sats at the page's btcPrice; approximate until the cache refreshes
            return showSuccess(
              btcPrice > 0 ? Math.round((usdAmount / btcPrice) * 1e8) : 0,
            );
          }
          if (FLASHNET_FAILED.has(order.status)) return onSwapFailed();
        }
      } catch {
        /* transient: keep polling */
      }
    }
    if (++stablePolls >= MAX_STABLE_POLLS) return onSwapTimeout();
    stableTimer = setTimeout(pollStable, STABLE_POLL_MS);
  }

  function onSwapFailed() {
    stopStablePolling();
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

  // Bounded retry so a slow backend still records the contribution.
  async function recordContribution() {
    const quoteId = currentQuoteId;
    for (let i = 0; i < 5; i++) {
      try {
        const res = await post("/checkPoolPayment", { quoteId }, 8000);
        if ((await res.json().catch(() => null))?.paid) return;
      } catch {
        /* retry */
      }
      await new Promise((r) => setTimeout(r, 3000));
    }
  }

  // ── Reset / navigation ───────────────────────────────────────────────
  function resetFlow() {
    stopPaymentPolling();
    stopStablePolling();
    txHashSubmitted = depositDetected = false;
    currentOrderId = currentReadToken = currentQuoteId = null;
    selectedNetwork = depositAddress = amountInRaw = null;
    currentChainId = currentTokenAddress = currentInvoice = null;
    method = null;
    contributorName = "";
    $("contributor-name").value = "";
    text("stable-processing-status", "Waiting for payment…");
    $("qr-stable-address").replaceChildren();
    $("invoice-qr-code").replaceChildren();
  }

  function chooseMethod(m) {
    method = m;
    renderAmountScreen();
  }

  function nameContinue() {
    contributorName = $("contributor-name").value.trim().slice(0, 50);
    if (method === "stable") return showNetworkSelect();
    startLightning(method === "cashapp");
  }

  // Back/Cancel: the amount and network screens step back; others restart.
  function home() {
    const id = activeScreen();
    if (id === "screen-amount") return showScreen("screen-method");
    if (id === "screen-network") return showScreen("screen-name");
    resetFlow();
    showScreen("screen-method");
  }

  const actions = {
    btc: () => chooseMethod("btc"),
    cashapp: () => chooseMethod("cashapp"),
    stable: () => chooseMethod("stable"),
    currency: (el) => selectCurrency(el.dataset.currency),
    "to-amount": () => showScreen("screen-amount"),
    "to-refund": toRefundAddress,
    "to-network": () => showScreen("screen-network"),
    "create-swap": createSwap,
    "submit-tron": submitTronDeposit,
    home,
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
    const preset = e.target.closest("#amount-grid button");
    if (preset) {
      presetValue = Number(preset.dataset.value);
      $("amount-custom").value = "";
      setAmountError("");
      $("amount-grid")
        .querySelectorAll("button")
        .forEach((b) => b.setAttribute("aria-pressed", String(b === preset)));
      return;
    }
    const el = e.target.closest("[data-action]");
    if (el) actions[el.dataset.action]?.(el);
  });

  $("amount-custom").addEventListener("input", () => {
    presetValue = null;
    setAmountError("");
    $("amount-grid")
      .querySelectorAll("button")
      .forEach((b) => b.setAttribute("aria-pressed", "false"));
  });
  $("amount-continue").addEventListener("click", amountContinue);
  $("name-continue").addEventListener("click", nameContinue);
  $("success-back").addEventListener("click", backToPool);
  $("pl-address-btn").addEventListener("click", openAddressSheet);
  $("pl-address-backdrop").addEventListener("click", closeAddressSheet);
  $("pl-address-copy").addEventListener("click", (e) =>
    copy(depositAddress, e.currentTarget),
  );
  $("pl-history").addEventListener("click", () => {
    renderSwapHistory(
      $("pl-swap-history-list"),
      readJson(HISTORY_KEY, []).filter((e) => e.poolId === POOL_ID),
    );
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
  $("pool-retry").addEventListener("click", () => window.location.reload());

  load();
})();
