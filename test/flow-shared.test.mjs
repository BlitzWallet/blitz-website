import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
await import(new URL("../src/js/flow-shared.js", import.meta.url));
const F = globalThis.BlitzFlow;

test("networkLabel", () => {
  assert.equal(F.networkLabel("bsc"), "BNB");
  assert.equal(F.networkLabel("zkfoo"), "Zkfoo");
});

test("formatTokenAmount", () => {
  assert.equal(F.formatTokenAmount("1500000", 6), "1.50");
  assert.equal(F.formatTokenAmount(null, 6), "");
});

test("statusLabel", () => {
  assert.equal(F.statusLabel("swapping"), "Swapping to Bitcoin…");
  assert.equal(F.statusLabel("delivering"), "Delivering your Bitcoin…");
  assert.equal(F.statusLabel("nope"), "Processing swap…");
});

test("eip681Uri", () => {
  assert.equal(
    F.eip681Uri({
      tokenAddress: F.NETWORK_MAP.base.usdc,
      chainId: 8453,
      depositAddress: "0xabc",
      amountInRaw: 1500000n,
    }),
    "ethereum:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913@8453/transfer?address=0xabc&uint256=1500000",
  );
});

test("erc20TransferData", () => {
  const d = F.erc20TransferData("0xAbC", 1500000n);
  assert.equal(
    d,
    "0xa9059cbb" + "abc".padStart(64, "0") + (1500000).toString(16).padStart(64, "0"),
  );
  assert.equal(d.length, 138);
});

test("CURRENCY_NETWORKS", () => {
  assert.equal(F.CURRENCY_NETWORKS.USDC.length, 7);
  assert.equal(F.CURRENCY_NETWORKS.USDT.length, 5);
  assert.ok(!F.CURRENCY_NETWORKS.USDT.includes("base"));
  assert.ok(!F.CURRENCY_NETWORKS.USDT.includes("polygon"));
  assert.ok(F.CURRENCY_NETWORKS.USDT.includes("tron"));
});

test("FLASHNET_FAILED", () => {
  for (const s of ["failed", "expired", "refunded", "unfulfilled"])
    assert.ok(F.FLASHNET_FAILED.has(s));
});

test("pushHistory / readJson", () => {
  for (let i = 0; i < 51; i++) F.pushHistory("h", { i });
  const h = F.readJson("h", []);
  assert.equal(h.length, 50);
  assert.equal(h[0].i, 50);
  store.set("bad", "{");
  assert.deepEqual(F.readJson("bad", []), []);
});
