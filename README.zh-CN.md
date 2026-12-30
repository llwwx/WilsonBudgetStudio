<div align="center">

<img src="assets/banner.zh-CN.svg" width="100%" alt="WilsonBudgetStudio · 需要多少次观测？">

[English](README.md) · **简体中文** · [下载 ZIP](https://github.com/llwwx/WilsonBudgetStudio/archive/refs/heads/main.zip) · [CI](https://github.com/llwwx/WilsonBudgetStudio/actions/workflows/ci.yml) · [反馈问题](https://github.com/llwwx/WilsonBudgetStudio/issues)

**用 Wilson 区间规划样本量，对照不同置信水平和精度目标，检查样本预算是否够用。**

</div>

> **1 分钟上手** · [下载并解压](https://github.com/llwwx/WilsonBudgetStudio/archive/refs/heads/main.zip)，双击 [index.html](index.html)，选择 **Example A · Even split**。全程离线。
>
> 为比例调查设定 5 个百分点的半宽。示例 A 取预期比例 0.5，95% 置信水平需 **381 个样本**。保持精度不变，90% 时需 268 个，99% 时需 657 个。

这是独立伯努利观测的事前样本量估算，不适用于直接处理聚类样本。 [查看输入](examples/fixture.json) · [核对结果](examples/confidence-plans.json)

<a href="assets/demo.png"><img src="assets/demo.png" alt="比例为 0.5、半宽为 0.05 时，95% 的方案需要 381 次观测。" width="100%"></a>

<div align="center">

[使用场景](#使用场景) · [快速开始](#快速开始) · [计算方法](#计算方法) · [输入与输出](#输入与输出) · [适用边界](#适用边界) · [开发验证](#开发验证) · [许可](#许可)

</div>

## 使用场景

如果审查任务要求比例估计的区间半宽不超过五个百分点，预算取决于预期比例和置信水平。

- 把区间总宽误当成半宽会改变预算。
- 向下取整可能使区间仍略宽于目标。
- 固定的预算上限可能使目标无法实现。

<img src="assets/concept.zh-CN.svg" alt="示例 A · 预期比例 0.5、目标半宽 0.05 时，95% 置信水平需要 381 次试验。" width="960">

## 快速开始

1. [下载并解压 ZIP](https://github.com/llwwx/WilsonBudgetStudio/archive/refs/heads/main.zip)，在解压目录内双击 [index.html](index.html)。页面可独立离线运行，无需安装 Node.js、注册账号或启动服务器。
2. **Example A** 在 95% 时需要 381 次试验，99% 时需要 657 次。切回 95%，把 `max_n` 设为 380 后再运行，报告会标记为不可行。**Example B** 在 95% 时需要 868 次。
3. 用 **Open JSON** 载入本地 JSON，也可展开 **Source JSON** 修改原始输入。点击 **Analyze**，再用 **Download report** 保存 `report.json`。

**读图提示** · 修改 **Half-width** 或 **Sample cap** 后点击 **Analyze**。在相同假设下横向对比 90%、95% 与 99% 所需的样本量。

[示例 A](examples/fixture.json) · [示例 B](examples/variant.json) · [浏览器截图](assets/demo.png)

<img src="assets/demo.zh-CN.svg" alt="Node.js · fixture.json · 最小样本量 · 95% 置信水平" width="960">

### 样本量对置信水平有多敏感

在 **Example A** 下点击 **Save confidence-plans.json**，即可单独下载[示例明细](examples/confidence-plans.json)。**Download report** 仍导出原版 v1 报告。

对 90%、95% 和 99% 分别执行同一有界整数搜索。每行比较设计比例与保守假设 p = 0.5 的所需样本量，并列出 `max_n` 时的半宽。超过上限的样本量及相关差值记为 `null`。切到示例 B 可查看保守假设需要额外准备多少样本。

用 Node.js 22 或更高版本在仓库根目录调用 `budgetComparison`，核对示例 A 的 `rows[1].planned`，预期输出 `381`。

```sh
node -p "require('./core.cjs').budgetComparison(require('./examples/fixture.json'), '95').rows[1].planned"
```

## 计算方法

给定预期比例 `p`、试验次数 `n` 和正态临界值 `z`，Wilson 区间半宽为 `z × sqrt(p(1−p)/n + z²/(4n²)) / (1 + z²/n)`。

在 1 到 `max_n` 的整数范围二分查找，取首个半宽不超过目标的样本量。若预算上限仍不足，报告给出上限处能达到的半宽。

在仓库根目录使用 Node.js 22 或以上版本运行以下命令。

```sh
node -p "JSON.stringify(require('./core.cjs').analyze(require('./examples/fixture.json'), '95').summary)"
```

可把以下代码保存为仓库根目录的 `check.cjs`，运行 `node check.cjs` 接入 CI。断言针对示例 A，换数据时应相应调整。

```js
const { analyze } = require('./core.cjs');
const data = require('./examples/fixture.json');
const r = analyze(data, '95');
console.log(r.summary);
if (!r.summary.feasible || r.summary.required_n !== 381) process.exitCode = 1;
```

## 输入与输出

| 字段 | 约束 |
| --- | --- |
| `proportion` | 0 到 1 之间的预期比例，含端点。 |
| `half_width` | 目标半宽严格介于 0 和 0.5 之间，五个百分点写为 0.05。 |
| `max_n` | 样本数预算上限，为 1 至 10⁷ 的整数。 |

**Nominal confidence** · `90` · `95` · `99`. 网页初始值为 `'95'`，API 默认值为 `'95'`。

示例 A 是完整的输入对象。调用 `analyze` 时把控件值作为第二个参数传入。

```json
{
  "proportion": 0.5,
  "half_width": 0.05,
  "max_n": 1000000
}
```

[预期报告](examples/fixture.report.json) 的版本为 `schema_version: 1`，包含 `summary`、`details` 和 `artifact`。当 `feasible` 为假时，`required_n` 为 `null`。`details.curve` 提供 15 个附近样本量作比较，其中可能包含超过预算上限的点。此工具只导出报告，`artifact` 为 `null`。

## 适用边界

计算假定伯努利试验相互独立，并采用预期比例，因此隐含成功数可能为小数。实际区间宽度可能不同，聚类样本需单独设计。

示例使用合成数据。浏览器打开的文件上限为 3,000,000 字节。输入在当前标签页内处理，导出的报告可能包含输入值。请使用唯一的 JSON 键和有限数值。编辑器使用 JavaScript 的 `JSON.parse`，重复键只保留最后一个值。

## 开发验证

<img src="assets/badges.zh-CN.svg" alt="Node.js 22+ · 0BSD">

[CI](.github/workflows/ci.yml) 覆盖 Linux、Windows、macOS 及 Node.js 22、24，无需安装第三方包。

```sh
npm test
npm run build
git diff --exit-code -- index.html
npm pack --dry-run
```

修改 [core.cjs](core.cjs) 或 [src](src/) 后，重新生成并一同提交 [index.html](index.html)。在干净的检出目录运行上述检查，可发现生成页与源码不同步的问题。反馈问题时请附最小合成示例。

[测试](tests/) · [贡献指南](CONTRIBUTING.md) · [更新记录](CHANGELOG.md)

## 许可

[0BSD](LICENSE)
