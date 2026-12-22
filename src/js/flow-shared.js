"use strict";

// Stablecoin and swap-history helpers shared by /paylink and /pools.
(function () {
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

  function networkLabel(n) {
    return NETWORK_LABELS[n] || (n ? n[0].toUpperCase() + n.slice(1) : "");
  }

  function formatTokenAmount(raw, decimals) {
    return raw ? (Number(raw) / 10 ** decimals).toFixed(2) : "";
  }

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

  // ERC-20 transfer per EIP-681; the uint256 value is decimal, not hex.
  function eip681Uri({ tokenAddress, chainId, depositAddress, amountInRaw }) {
    return `ethereum:${tokenAddress}@${chainId}/transfer?address=${depositAddress}&uint256=${amountInRaw}`;
  }

  function erc20TransferData(depositAddress, amountInRaw) {
    return (
      "0xa9059cbb" +
      depositAddress.replace("0x", "").toLowerCase().padStart(64, "0") +
      amountInRaw.toString(16).padStart(64, "0")
    );
  }

  const readJson = (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  };

  function pushHistory(key, entry) {
    const history = readJson(key, []);
    history.unshift(entry);
    localStorage.setItem(key, JSON.stringify(history.slice(0, 50)));
  }

  function renderSwapHistory(list, history) {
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
      // Long IDs wrap after a hyphen, not mid-group.
      (quoteId.match(/[^-]+-?|-/g) || []).forEach((part) =>
        row
          .querySelector(".quote-id")
          .append(part, document.createElement("wbr")),
      );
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

  globalThis.BlitzFlow = {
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
  };
})();
