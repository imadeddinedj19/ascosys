import test from "node:test";
import assert from "node:assert/strict";
import { period, pages, summarize } from "../src/lib/dashboard";
test("Inclusive leap dates and prior window", () => {
  const p = period({ p: "month" }, "2024-02-29");
  assert.equal(p.days, 29);
  assert.equal(p.previous, "2024-01-03");
  assert.equal(p.previousEnd, "2024-01-31");
  assert.equal(period({ p: "week" }, "2025-01-01").from, "2024-12-30");
});
test("Invalid and future ranges", () => {
  for (const [from, to] of [
    ["2025-02-29", "2025-03-01"],
    ["2025-01-01", "2024-01-01"],
    ["2023-01-01", "2025-01-01"],
    ["2025-01-01", "2026-01-01"],
  ]) {
    assert.ok(period({ p: "custom", from, to }, "2025-06-01").invalid);
  }
});
test("Results spanning a server cap below the requested page size", async () => {
  const rows = Array.from({ length: 1327 }, (_, i) => i);
  assert.deepEqual(
    await pages(async (a, b) => ({
      data: rows.slice(a, Math.min(a + 300, b + 1)),
      count: rows.length,
      error: null,
    })),
    rows,
  );
});
test("Failed queries and incomplete pages never become zeros", async () => {
  await assert.rejects(
    pages(async () => ({ data: null, error: "offline", count: null })),
  );
  await assert.rejects(
    pages(async () => ({ data: [], error: null, count: 24 })),
  );
});
test("50,000 documents reconcile to chart in cents", () => {
  const p = period({ p: "year" }, "2026-12-29");
  const docs = Array.from({ length: 50000 }, (_, i) => ({
    date: i % 2 ? "2026-02-01" : "2026-11-15",
    client_id: String(i % 20),
    total_ttc: 1.13,
  }));
  docs.push({ date: "2025-12-30", client_id: "prior", total_ttc: 4 });
  const s = summarize(p, docs, [{ date: "2026-04-04", montant: 100.11 }]);
  assert.equal(s.sales, 5650000);
  assert.equal(s.clients.size, 20);
  assert.equal(s.previous, 400);
  assert.equal(s.paid, 10011);
  assert.deepEqual(s.inactive, ["prior"]);
  assert.equal(
    s.points.reduce((v, r) => v + r.sales, 0),
    56500,
  );
});
