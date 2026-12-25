const assert = require("node:assert/strict");
const { analyze, render } = require("../core.cjs");
const fixture = require("../examples/fixture.json"),
  variant = require("../examples/variant.json");
const test = require("node:test");
test("domain oracle", () => {
  assert.equal(analyze(fixture).summary.required_n, 381);
  assert.equal(analyze({ ...fixture, max_n: 10 }).summary.feasible, false);
  assert.ok(analyze(fixture, "99").summary.required_n > analyze(fixture, "90").summary.required_n);
  for (const p of [0, 0.1, 0.5, 0.9, 1]) {
    const d = { ...fixture, proportion: p, max_n: 10000 },
      r = analyze(d),
      n = r.summary.required_n;
    const z = 1.959963984540054;
    const f = (k) => (z * Math.sqrt((p * (1 - p)) / k + (z * z) / (4 * k * k))) / (1 + (z * z) / k);
    assert.ok(f(n) <= d.half_width);
    if (n > 1) assert.ok(f(n - 1) > d.half_width);
  }
  assert.throws(() => analyze({ ...fixture, half_width: 0 }));
});
test("both examples and deterministic output", () => {
  for (const data of [fixture, variant]) {
    const a = analyze(data, "95");
    assert.deepEqual(a, analyze(data, "95"));
    assert.equal(a.schema_version, 1);
    assert.doesNotThrow(() => JSON.stringify(a));
    assert.equal(typeof render(a), "string");
  }
});
test("invalid input", () => {
  assert.throws(() => analyze({}, "95"));
});
