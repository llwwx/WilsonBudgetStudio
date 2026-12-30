<div align="center">

<img src="assets/banner.svg" width="100%" alt="WilsonBudgetStudio · How many observations are enough?">

**English** · [简体中文](README.zh-CN.md) · [Download ZIP](https://github.com/llwwx/WilsonBudgetStudio/archive/refs/heads/main.zip) · [CI](https://github.com/llwwx/WilsonBudgetStudio/actions/workflows/ci.yml) · [Issues](https://github.com/llwwx/WilsonBudgetStudio/issues)

**Plan sample size with a Wilson interval. Compare precision targets and confidence levels against a fixed observation budget.**

</div>

> **One-minute demo** · [Download and extract the ZIP](https://github.com/llwwx/WilsonBudgetStudio/archive/refs/heads/main.zip), open [index.html](index.html) and select **Example A · Even split**. Everything runs offline.
>
> Plan a proportion survey with a 5-point half-width. At an expected proportion of 0.5, Example A needs **381 observations** for 95% confidence. The same precision needs 268 at 90% and 657 at 99%.

These are design calculations for independent Bernoulli observations, before any data collection. [See the input](examples/fixture.json) · [Check the result](examples/confidence-plans.json)

<a href="assets/demo.png"><img src="assets/demo.png" alt="For a proportion of 0.5 and a half-width of 0.05, the 95% plan needs 381 observations." width="100%"></a>

<div align="center">

[Why it helps](#why-it-helps) · [Quick start](#quick-start) · [How it works](#how-it-works) · [Input and output](#input-and-output) · [Limits](#limits) · [Development](#development) · [License](#license)

</div>

## Why it helps

Suppose an audit budget must cover a proportion estimate to within five percentage points of half-width. The answer depends on the assumed proportion and confidence level.

- Confusing full width and half-width changes the design.
- Rounding down can leave the interval just too wide.
- A hard cap can prevent any feasible sample size.

<img src="assets/concept.svg" alt="Example A · At p = 0.5 and half-width 0.05, 95% requires 381 trials." width="960">

## Quick start

1. [Download and extract the ZIP](https://github.com/llwwx/WilsonBudgetStudio/archive/refs/heads/main.zip). Open [index.html](index.html) **from the extracted folder**. The single page runs offline without Node.js, an account or a server.
2. **Example A** needs 381 trials at 95% and 657 at 99%. Return to 95%, set `max_n` to 380 and run again. The report marks the design infeasible. **Example B** needs 868 at 95%.
3. Use **Open JSON** or expand **Source JSON** to edit the raw input, then click **Analyze**. **Download report** saves `report.json`.

**Reading the view** · Edit **Half-width** or **Sample cap**, then select **Analyze**. Compare the required counts at 90%, 95% and 99% under the same assumptions.

[Example A](examples/fixture.json) · [Example B](examples/variant.json) · [Browser screenshot](assets/demo.png)

<img src="assets/demo.svg" alt="Node.js · fixture.json · Minimum n · 95% confidence" width="960">

### How sensitive is the sample budget?

On **Example A**, click **Save confidence-plans.json** for the [separate diagnostic file](examples/confidence-plans.json). **Download report** still exports the original v1 report.

The comparison repeats the same bounded integer search at 90%, 95% and 99%. Each row shows the design proportion, a conservative count at p = 0.5 and the attainable half-width at `max_n`. An infeasible count and any dependent difference become `null`. Visit Example B to see how many extra samples the conservative assumption requires.

From the project root with Node.js 22 or newer, check `rows[1].planned` for Example A using `budgetComparison`. Expected output is `381`.

```sh
node -p "require('./core.cjs').budgetComparison(require('./examples/fixture.json'), '95').rows[1].planned"
```

## How it works

For planning proportion `p`, trial count `n` and normal critical value `z`, the Wilson half-width is `z × sqrt(p(1−p)/n + z²/(4n²)) / (1 + z²/n)`.

A binary search checks integer counts from 1 to `max_n`. The first count with half-width at most the target wins. If even the cap is too small, the report gives the half-width attainable at the cap.

Run the following from the repository root using Node.js 22 or newer.

```sh
node -p "JSON.stringify(require('./core.cjs').analyze(require('./examples/fixture.json'), '95').summary)"
```

A small CI check for Example A can use the same analyzer. Save this as `check.cjs` in the repository root and run `node check.cjs`. The condition is specific to this example.

```js
const { analyze } = require('./core.cjs');
const data = require('./examples/fixture.json');
const r = analyze(data, '95');
console.log(r.summary);
if (!r.summary.feasible || r.summary.required_n !== 381) process.exitCode = 1;
```

## Input and output

| Field | Contract |
| --- | --- |
| `proportion` | Planning proportion from 0 through 1. |
| `half_width` | Target strictly between 0 and 0.5. Use 0.05 for five percentage points. |
| `max_n` | Integer budget cap from 1 through 10⁷. |

**Nominal confidence** · `90` · `95` · `99`. The browser starts at `'95'`. The API default is `'95'`.

Example A is a complete input object. Pass the control value as the second argument to `analyze`.

```json
{
  "proportion": 0.5,
  "half_width": 0.05,
  "max_n": 1000000
}
```

The [expected report](examples/fixture.report.json) uses `schema_version: 1` and contains `summary`, `details` and `artifact`. `required_n` is `null` when `feasible` is false. `details.curve` samples 15 nearby counts for comparison and may include points above the budget cap. This tool exports the report only (`artifact: null`).

## Limits

The calculation assumes independent Bernoulli trials at the planning proportion, which may imply fractional successes. The realized width can differ. Clustered samples need a separate design.

The examples are synthetic. Files opened in the browser are limited to 3,000,000 bytes. Data stays in the tab until you save a report. Reports may contain your input values. Use distinct JSON keys and finite numbers. The editor uses JavaScript `JSON.parse` and duplicate keys keep the last value.

## Development

<img src="assets/badges.svg" alt="Node.js 22+ · 0BSD">

[CI](.github/workflows/ci.yml) covers Node.js 22 and 24 on Linux, Windows and macOS. No packages are required.

```sh
npm test
npm run build
git diff --exit-code -- index.html
npm pack --dry-run
```

Edit [core.cjs](core.cjs) or [src](src/) and rebuild before committing [index.html](index.html). The diff check detects a stale generated page on a clean checkout. Include a minimal synthetic example in a bug report.

[Tests](tests/) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

## License

[0BSD](LICENSE)
