"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { analyze, budgetComparison, renderComparison } = require("../core.cjs");
const fixture = require("../examples/fixture.json");
const variant = require("../examples/variant.json");
const config = require("../config.json");
test("side report is reproducible, serializable and leaves the input unchanged", () => {
  for (const d of [fixture, variant]) {
    const copy = structuredClone(d);
    const x = budgetComparison(d, config.default);
    assert.deepEqual(d, copy);
    assert.deepEqual(x, JSON.parse(JSON.stringify(x)));
    assert.deepEqual(x, budgetComparison(copy, config.default));
    assert.doesNotMatch(renderComparison(x), /\b(?:undefined|NaN|Infinity)\b/);
  }
  assert.throws(() => budgetComparison(null));
});

test("all levels share one cap and the p=0.5 design maximizes n", () => {
  const r = budgetComparison(fixture);
  assert.deepEqual(
    r.rows.map((row) => row.planned),
    [268, 381, 657],
  );
  assert.equal(r.rows[1].selected, true);
  assert.ok(r.rows.every((row) => row.extra === 0));
  for (const p of [0, 0.1, 0.49, 0.5, 0.75, 1]) {
    const data = { ...fixture, proportion: p };
    const x = budgetComparison(data, 99);
    assert.equal(x.rows[2].selected, true);
    for (const row of x.rows) {
      assert.ok(row.extra >= 0);
      assert.equal(row.planned, analyze(data, row.confidence).summary.required_n);
    }
  }
});
test("a missing conservative count is not zero additional samples", () => {
  const x = budgetComparison({ ...fixture, max_n: 200, proportion: 0.1 });
  assert.ok(x.rows[1].planned < 200);
  assert.equal(x.rows[1].conservative, null);
  assert.equal(x.rows[1].extra, null);
  const exhausted = budgetComparison({ ...fixture, max_n: 1 });
  assert.ok(exhausted.rows.every((row) => row.remaining === null && row.width_at_cap > 0.05));
  assert.throws(() => budgetComparison(fixture, "80"));
});
test("the exact cap has no spare samples and preserves full precision", () => {
  const x = budgetComparison({ ...fixture, max_n: 381 }).rows[1];
  assert.equal(x.remaining, 0);
  assert.equal(x.width_at_cap, analyze(fixture).summary.achieved_half_width);
  assert.ok(budgetComparison({ ...fixture, max_n: 380 }).rows[1].width_at_cap > 0.05);
});

test("documented diagnostic matches the complete standalone export", () => {
  const expected = require("../examples/confidence-plans.json");
  assert.deepEqual(budgetComparison(fixture, config.default), expected);
});
