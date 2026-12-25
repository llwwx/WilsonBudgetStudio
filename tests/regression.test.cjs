"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { analyze, render } = require("../core.cjs");
const fixture = require("../examples/fixture.json");
const variant = require("../examples/variant.json");
const config = require("../config.json");

test("the default browser control reproduces the complete published example", () => {
  const expected = require("../examples/fixture.report.json");
  const snapshot = structuredClone(fixture);
  assert.deepEqual(analyze(fixture, config.default), expected);
  assert.deepEqual(fixture, snapshot);
  assert.doesNotMatch(render(expected), /\b(?:NaN|Infinity|undefined)\b/);
  for (const data of [fixture, variant]) {
    for (const arg of config.options?.map(([v]) => v) ?? [config.min, config.default, config.max]) {
      const r = analyze(data, arg);
      assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
      assert.equal(render(r), render(analyze(data, arg)));
    }
  }
});
test("a non-object root or missing required field cannot produce a report", () => {
  for (const d of [null, false, 0, [], "text"]) assert.throws(() => analyze(d));
  for (const field of Object.keys(fixture)) {
    const data = structuredClone(fixture);
    delete data[field];
    assert.throws(() => analyze(data), field);
  }
});

test("minimum count agrees with exhaustive search for all confidence levels", () => {
  for (const [level, z] of [
    ["90", 1.6448536269514722],
    ["95", 1.959963984540054],
    ["99", 2.5758293035489004],
  ]) {
    for (const p of [0, 0.05, 0.3, 0.5, 0.95, 1]) {
      for (const w of [0.01, 0.04, 0.1, 0.49]) {
        const r = analyze({ proportion: p, half_width: w, max_n: 1200 }, level);
        let n = 1;
        while (n <= 1200 && (z * Math.sqrt(n * p * (1 - p) + (z * z) / 4)) / (n + z * z) > w) n++;
        assert.equal(r.summary.required_n, n <= 1200 ? n : null);
        assert.equal(r.summary.feasible, n <= 1200);
      }
    }
  }
});

test("exact budget boundary, cap diagnostics and invalid designs", () => {
  const at = (max_n) => analyze({ ...fixture, max_n }).summary;
  assert.equal(at(381).required_n, 381);
  assert.equal(at(380).required_n, null);
  assert.ok(at(380).achieved_half_width > 0.05);
  assert.equal(at(10000000).required_n, 381);
  for (const [key, values] of [
    ["proportion", [-0.01, 1.01, true, "0", NaN]],
    ["half_width", [0, 0.5, Infinity, false]],
    ["max_n", [0, 1.1, 1e7 + 1, true]],
  ]) {
    for (const v of values)
      assert.throws(() => analyze({ ...fixture, [key]: v }), /Invalid design/);
  }
  for (const level of ["80", "toString", ["95"], null, true])
    assert.throws(() => analyze(fixture, level));
});
