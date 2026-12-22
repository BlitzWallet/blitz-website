import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.formatCurrency = ({ amount, code }) => [`${code} ${amount}`];
await import(new URL("../src/js/pool-logic.js", import.meta.url));
const P = globalThis.PoolLogic;

test("progressPercent", () => {
  assert.equal(P.progressPercent(50, 200), 25);
  assert.equal(P.progressPercent(300, 200), 100);
  assert.equal(P.progressPercent(5, 0), 0);
  assert.equal(P.progressPercent(5, undefined), 0);
  assert.equal(P.progressPercent(NaN, 10), 0);
});

test("satsToFiat", () => {
  assert.equal(P.satsToFiat(1000, null), null);
  assert.equal(P.satsToFiat(1000, 100000), 1);
});

test("formatAmount", () => {
  assert.equal(P.formatAmount(1000, "SAT", 100000), "₿1,000");
  assert.equal(P.formatAmount(1000, "USD", null), "₿1,000");
  assert.equal(P.formatAmount(1000, "USD", 100000), "USD 1.00");
});

test("validateRefundAddress", () => {
  const v = P.validateRefundAddress;
  const evm = "0x" + "a".repeat(40);
  assert.deepEqual(v("", true, "Base"), { ok: true, value: "" });
  assert.deepEqual(v(evm, true, "Base"), { ok: true, value: evm });
  assert.equal(v("0x123", true, "Base").ok, false);
  assert.equal(v("short", false, "Tron").ok, false);
  assert.equal(v("T" + "x".repeat(9), false, "Tron").ok, true);
  assert.equal(v("  " + evm + " ", true, "Base").value, evm);
});

test("backoffDelay", () => {
  assert.equal(P.backoffDelay(59999), 5000);
  assert.equal(P.backoffDelay(60000), 10000);
  assert.equal(P.backoffDelay(179999), 10000);
  assert.equal(P.backoffDelay(180000), 20000);
  assert.equal(P.backoffDelay(600000), 30000);
});

test("isValidSats", () => {
  assert.ok(P.isValidSats(1));
  assert.ok(P.isValidSats(100000000));
  assert.ok(!P.isValidSats(0));
  assert.ok(!P.isValidSats(1.5));
  assert.ok(!P.isValidSats(100000001));
});

test("classifyPoolResponse", () => {
  const c = P.classifyPoolResponse;
  assert.equal(c(200, { status: "SUCCESS", data: {} }), "ok");
  assert.equal(c(200, { status: "ERROR" }), "missing");
  assert.equal(c(400, { status: "DENIED", error: "invalid_id" }), "missing");
  assert.equal(c(400, { status: "ERROR", reason: "Error getting pool" }), "failed");
  assert.equal(c(429, null), "failed");
  assert.equal(c(502, null), "failed");
  assert.equal(c(200, { status: "SUCCESS" }), "missing");
});
