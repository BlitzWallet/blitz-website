import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "pool-"));
mkdirSync(join(dir, "dist"));
writeFileSync(
  join(dir, "dist/pool-template.html"),
  "T:__TITLE__|D:__DESC__|I:__IMAGE__|U:__URL__|ID:__ID__",
);
process.chdir(dir);
process.env.API_SIGNATURE_TOKEN = "x";
process.env.SITE_ID = "x";
delete process.env.URL;
const { handler } = await import(new URL("../netlify/handle-pool.js", import.meta.url));

const CACHE = "public, durable, max-age=3600, stale-while-revalidate=86400";
const ok = (data) => async () => ({ ok: true, json: async () => ({ status: "SUCCESS", data }) });

test("escapes pool data and builds og image", async () => {
  globalThis.fetch = ok({ poolTitle: '<b>"x"</b>', creatorName: "A&B", goalAmount: 1000, currentAmount: 250 });
  const r = await handler({ path: "/pools/abc" });
  assert.equal(r.statusCode, 200);
  assert.ok(!r.body.includes("<b>"));
  assert.ok(r.body.includes("&#60;b&#62;"));
  assert.ok(r.body.includes("A&#38;B"));
  assert.ok(r.body.includes("https://blitzwalletapp.com/og-pool?goal=1000&#38;pct=25&#38;id=abc&#38;v=2"));
  assert.equal(r.headers["Netlify-CDN-Cache-Control"], CACHE);
});

test("fetch failure falls back", async () => {
  globalThis.fetch = async () => { throw new Error("down"); };
  const r = await handler({ path: "/pools/abc" });
  assert.ok(r.body.includes("Join this Bitcoin Pool on Blitz Wallet"));
  assert.ok(r.body.includes("Contribute to a community Bitcoin pool via Lightning — no app required."));
  assert.ok(r.body.includes("https://blitzwalletapp.com/public/twitterCard.png"));
});

test("pool id is escaped", async () => {
  globalThis.fetch = async () => { throw new Error("down"); };
  const r = await handler({ path: "/pools/x%22%3E%3Cscript%3E" });
  assert.ok(!r.body.includes('"><script>'));
  assert.ok(r.body.includes("x&#34;&#62;&#60;script&#62;"));
});

test("zero goal gives pct=0", async () => {
  globalThis.fetch = ok({ poolTitle: "t", creatorName: "c", goalAmount: 0, currentAmount: 5 });
  const r = await handler({ path: "/pools/abc" });
  assert.ok(r.body.includes("pct=0"));
});
