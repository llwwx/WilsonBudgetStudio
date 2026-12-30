"use strict";
const $ = (id) => document.getElementById(id);
const field = $("input"),
  state = $("status"),
  metrics = $("metrics"),
  chart = $("chart"),
  output = $("output"),
  option = $("option");
let last = null;
let revision = 0;
let pendingRaw = false;

function val() {
  return option.type === "range" ? Number(option.value) : option.value;
}
function clearResults(message, invalid = false) {
  revision++;
  last = null;
  for (const key of ["download", "artifact", "exportExtra"]) $(key).disabled = true;
  for (const el of [metrics, chart, output, $("diagnostic")]) el.replaceChildren();
  $("overview").replaceChildren();
  $("resultBlock").hidden = true;
  state.textContent = message;
  state.className = invalid ? "status error" : "status";
}
function card(key, value) {
  const label = document.createElement("small");
  const labels = { required_n: "Required n" };
  label.textContent = labels[key] ?? key.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
  const text = document.createElement("b");
  const rate = [].includes(key);
  if (typeof value !== "number")
    text.textContent =
      value === null ? "—" : typeof value === "boolean" ? (value ? "Yes" : "No") : String(value);
  else {
    text.title = String(value);
    text.textContent = rate ? Number((value * 100).toFixed(2)) + "%" : Number(value.toPrecision(6));
    if (text.textContent.length > 9) text.textContent = value.toExponential(3);
  }
  const node = document.createElement("div");
  node.className = "card";
  if (!text.title) text.title = text.textContent;
  node.append(label, text);
  return node;
}
function run() {
  clearResults("Analyzing…");
  if (option.type === "range") $("value").textContent = String(val());
  try {
    const data = JSON.parse(field.value);
    const r = analyze(data, val());
    const extra = budgetComparison(data, val());
    metrics.replaceChildren(...Object.entries(r.summary).map(([key, value]) => card(key, value)));
    chart.innerHTML = render(r);
    $("diagnostic").innerHTML = renderComparison(extra);
    output.textContent = JSON.stringify(r, null, 2);
    syncFields(data);
    drawOverview(data, r, extra);
    $("resultBlock").hidden = false;
    pendingRaw = false;

    last = { report: r, extra };
    $("download").disabled = false;
    $("artifact").disabled = !r.artifact;
    $("exportExtra").disabled = false;
    state.textContent = "Ready · computed locally";
  } catch (error) {
    clearResults("Invalid input · " + error.message, true);
  }
}
function setSample(data, id) {
  field.value = JSON.stringify(data, null, 2);
  for (const key of ["fixture", "variant"]) $(key).setAttribute("aria-pressed", String(id === key));
  run();
}
function edited(message) {
  clearResults(message);
  for (const key of ["fixture", "variant"]) $(key).setAttribute("aria-pressed", "false");
}
function save(name, type, content) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$("run").onclick = run;
$("fixture").onclick = () => setSample(samples.fixture, "fixture");
$("variant").onclick = () => setSample(samples.variant, "variant");
option.addEventListener("input", () => {
  if (!pendingRaw) run();
});
field.addEventListener("input", () => {
  pendingRaw = false;
  edited("Edited · run analysis");
});
$("download").onclick = () =>
  last && save("report.json", "application/json", JSON.stringify(last.report, null, 2));
$("exportExtra").onclick = () =>
  last && save("confidence-plans.json", "application/json", JSON.stringify(last.extra, null, 2));
$("artifact").onclick = () => {
  const artifact = last?.report.artifact;
  if (artifact) save(artifact.name, artifact.type, artifact.content);
};
$("file").addEventListener("change", async () => {
  const file = $("file").files[0];
  if (!file) return;
  // Let the same file be selected again after an edit or rejection.
  $("file").value = "";
  edited("Reading file…");
  const id = revision;
  try {
    need(file.size <= 3000000, "File exceeds 3 MB");
    const bytes = await file.arrayBuffer();
    if (id !== revision) return;
    field.value = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    run();
  } catch (error) {
    if (id === revision) clearResults("File rejected · " + error.message, true);
  }
});

// Build the overview from the same analysis that drives the downloadable report.
// Insert source values as text, even when a label happens to contain markup.
function drawOverview(data, report, extra) {
  const target = $("overview");
  target.replaceChildren();
  const { details, summary } = report;
  const number = (v) => Number(v.toPrecision(5)).toString();
  function item(parent, tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = String(text);
    parent.append(el);
    return el;
  }
  const heading = item(target, "div", "viewhead");
  function caption(name, note) {
    item(heading, "h3", "", name);
    item(heading, "span", "viewnote", note);
  }

  function paint(width, height, title) {
    const root = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    root.setAttribute("role", "img");
    root.setAttribute("aria-label", title);
    root.setAttribute("viewBox", [0, 0, width, height].join(" "));
    root.setAttribute("class", "plot");
    target.append(root);
    function shape(name, attrs, text) {
      const node = document.createElementNS(root.namespaceURI, name);
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
      if (text !== undefined) node.textContent = String(text);
      root.append(node);
      return node;
    }
    function segment(x1, y1, x2, y2, color = "var(--edge)", width = 1, dash = "") {
      shape("line", {
        x1,
        y1,
        x2,
        y2,
        stroke: color,
        "stroke-width": width,
        ...(dash ? { "stroke-dasharray": dash } : {}),
      });
    }
    function label(x, y, text, anchor = "middle") {
      shape("text", { x, y, "text-anchor": anchor, fill: "var(--muted)" }, text);
    }
    return { shape, segment, label };
  }

  const points = details.curve.filter((x, i, all) => !i || x.n !== all[i - 1].n);
  const maxN = points.at(-1).n;
  const maxH = Math.max(...points.map((x) => x.half_width), summary.target_half_width);
  const x = (n) => 74 + (544 * n) / maxN;
  const y = (h) => 159 - (131 * h) / maxH;
  caption("Precision as the sample grows", "Wilson half-width");
  const { shape, segment, label } = paint(
    648,
    197,
    "Half-width versus sample size. The dashed line marks the target.",
  );
  for (const level of [0, 0.5, 1]) {
    const h = level * maxH;
    segment(74, y(h), 618, y(h));
    label(61, y(h) + 4, number(h), "end");
  }
  for (const n of [...new Set([0, Math.round(maxN / 2), maxN])])
    label(x(n), 182, n, n === maxN ? "end" : "middle");
  segment(
    74,
    y(summary.target_half_width),
    618,
    y(summary.target_half_width),
    "var(--second)",
    1.5,
    "5 4",
  );
  const path = points.map((s) => x(s.n) + "," + y(s.half_width)).join(" ");
  shape("polygon", {
    points: x(points[0].n) + ",159 " + path + " 618,159",
    fill: "var(--accent)",
    opacity: 0.08,
  });
  shape("polyline", { points: path, stroke: "var(--accent)", fill: "none", "stroke-width": 2.4 });
  for (const v of points) {
    const dot = shape("circle", {
      cx: x(v.n),
      cy: y(v.half_width),
      r: v.n === summary.required_n ? 5 : 3,
      fill: "var(--accent)",
      stroke: "var(--paper)",
      "stroke-width": 1,
    });
    const tip = document.createElementNS(dot.namespaceURI, "title");
    tip.textContent = "n = " + v.n + " · " + number(v.half_width);
    dot.append(tip);
  }
  const legend = item(target, "div", "legend");
  item(legend, "span", "swatch", "Half-width at sample size n");
  item(legend, "span", "swatch second", "Target " + number(summary.target_half_width));
}

// The form is a second editor for the same JSON, never a second source of results.
const parameters = document.querySelectorAll("[data-input]");
function syncFields(values) {
  for (const x of parameters) x.value = values[x.dataset.input];
}
for (const x of parameters) {
  x.addEventListener("input", () => {
    edited("Edited · run analysis");
    try {
      const data = JSON.parse(field.value);
      // Keep unset values invalid. A blank field must not silently become zero.
      data[x.dataset.input] = Number.isFinite(x.valueAsNumber) ? x.valueAsNumber : null;
      field.value = JSON.stringify(data, null, 2);
    } catch {
      state.textContent = "Fix the JSON before editing the parameters";
      state.className = "status error";
    }
  });
  x.addEventListener("change", run);
}
field.addEventListener("input", () => {
  try {
    syncFields(JSON.parse(field.value));
  } catch {
    for (const x of parameters) x.value = "";
  }
});

$("openFile").addEventListener("click", () => $("file").click());
window.analyze = analyze;
setSample(samples.fixture, "fixture");
