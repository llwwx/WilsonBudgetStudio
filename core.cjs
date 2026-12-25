"use strict";
const need = (condition, message) => {
  if (!condition) throw Error(message);
};
const finite = (x) => typeof x === "number" && Number.isFinite(x);
const int = (x, a, b) => Number.isSafeInteger(x) && x >= a && x <= b;
const esc = (x) =>
  String(x).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const result = (summary, details, artifact = null) => ({
  schema_version: 1,
  summary,
  details,
  artifact,
});
function table(headers, rows, heat = null) {
  return (
    '<div class="scroll"><table><thead><tr>' +
    headers.map((h) => '<th scope="col">' + esc(h) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r, i) =>
          "<tr>" +
          r
            .map(
              (v, j) =>
                "<td" +
                (heat && heat[i]?.[j] !== null
                  ? ' style="background:rgba(71,202,180,' +
                    Math.max(0, Math.min(0.75, heat[i][j] * 0.75)) +
                    ')"'
                  : "") +
                ">" +
                esc(v === null ? "—" : v) +
                "</td>",
            )
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}

function analyze(d, level = "95") {
  const p = d.proportion,
    w = d.half_width,
    max = d.max_n,
    z = { 90: 1.6448536269514722, 95: 1.959963984540054, 99: 2.5758293035489004 }[level];
  need(
    (typeof level === "string" || typeof level === "number") &&
      finite(p) &&
      p >= 0 &&
      p <= 1 &&
      finite(w) &&
      w > 0 &&
      w < 0.5 &&
      int(max, 1, 1e7) &&
      finite(z),
    "Invalid design",
  );
  const half = (n) =>
    (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n);
  let lo = 1,
    hi = max;
  while (lo < hi) {
    let mid = Math.floor((lo + hi) / 2);
    if (half(mid) <= w) hi = mid;
    else lo = mid + 1;
  }
  const feasible = half(lo) <= w,
    n = feasible ? lo : null;
  const curve = Array.from({ length: 15 }, (_, i) =>
    Math.max(1, Math.round((feasible ? n : max) * (0.25 + i * 0.125))),
  ).map((n) => ({ n, half_width: half(n) }));
  return result(
    { required_n: n, achieved_half_width: half(lo), target_half_width: w, feasible },
    { confidence: level, proportion: p, curve },
  );
}
function render(r) {
  return table(
    ["Sample count", "Wilson half-width"],
    r.details.curve.map((x) => [x.n, x.half_width.toFixed(5)]),
  );
}

if (typeof module !== "undefined") module.exports = { analyze, render };
