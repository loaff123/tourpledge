# TourPledge

[Open TourPledge · 在线体验](https://loaff123.github.io/tourpledge/)

Eight of nine customers can save **49.76 cost units** by leaving the shared tour in the airport example. Their Shapley shares add up to 3,661.76. Their own shortest return tour costs 3,612. A different split covers the same 3,873-unit bill and removes that incentive for every group.

TourPledge compares ways to share a depot tour, checks every possible breakaway group and calculates how much of the bill can be recovered without overcharging any group. If full recovery is impossible, it shows the smallest outside contribution and the group costs that prove it. All computation runs locally.

## Try it

With Node 24.2+ or 22.18+ on the 22 line, run `node cli.mjs` for the full offline example. No runtime packages are required. For the web interface run `python3 -m http.server 8000 --bind 127.0.0.1` here and visit [localhost](http://127.0.0.1:8000/).

1. In **Australian airports**, switch the split from Shapley to Stable. The same eight customers now pay exactly 3,612. Open **Optimal charge ranges**. WGA must pay 261 under the chosen objectives. Several other customers have room to negotiate.
2. Choose **Funding gap**. The tour costs 10, yet stable charges cannot exceed 9. Expand the proof. Three groups each cost 6 and each gets weight ½. Together they cover every customer at least once.
3. Compare **Shapley at stable total** with **Stable** in that case. Both charge 9, but three groups can still save under the first split. Select customers to see the exact route that makes leaving worthwhile.

## Use your own data

Copy this into the editor or save as `small.json`.

```json
{"names":["Hub","A","B"],"matrix":[[0,3,5],[3,0,8],[5,8,0]]}
```

```sh
node cli.mjs small.json > report.json
node cli.mjs --verify report.json
node -p 'require("./report.json").plans.stable.shares'
# [ '6', '10' ]
```

The depot is first, followed by 2–12 customers. Use distinct, trimmed names of 1–24 UTF-16 units without control characters. Provide a symmetric matrix in the same order with zero diagonal and integer costs from 1 to 100,000 elsewhere. Every direct leg must cost at most any two-leg detour. All groups can arrange a separate trip from and back to the same depot. The metric model excludes vehicle capacity, time windows, service costs and directional tariffs.

Reports include your names and costs. Keep sensitive exports private. The CLI also accepts an array of designs on standard input with `--batch`. [Example input](regional.json) · [Full result](evidence/regional.json) · [Method, evidence and limits](REPORT.md)

## Interpreting the split

A stable split charges nonnegative amounts and never charges a group more than the cost of serving it separately. We maximise recovery, then minimise the largest absolute change from Shapley, then minimise the sum of absolute changes. These priorities are modelling choices. The remaining ties can depend on input order. Each displayed endpoint has its own witness in the report when adjustments are needed. You cannot freely combine endpoints.

**Use the fractions for decisions.** Rounding three charges of 8/3 to 2.67 collects 8.01 on a bill of 8. This tool analyses divisible costs. It does not issue invoices. Airport coordinates are real. Costs use an illustrative spherical distance rule. No freight quotes or real decisions by carriers are represented.

## Reproduce the tests

```sh
ORACLE=0 sh tests/run.sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements.txt
npm ci --ignore-scripts --no-audit --no-fund
BENCH=1 BROWSER=1 sh tests/run.sh
```

The first command is offline. The full suite uses Python 3.12 and Chromium on Linux. Set CHROMIUM if your executable differs from /usr/bin/chromium. Tests serve the app under /tourpledge/ on loopback and write results to dist/. [Acceptance criteria](ACCEPTANCE.md) · [MIT licence](LICENSE)

## 简体中文

在澳大利亚机场示例中，九名客户中的八人按夏普利值共承担约 3,661.76 个成本单位。如果他们另组一队，最短往返路线只需 3,612。TourPledge 给出另一种分法，仍能收回全部 3,873 个单位，并使所有组合都无法通过单独配送省钱。

运行 `node cli.mjs` 即可离线计算。也可按上面的命令启动网页，切换至「简体中文」。先看默认案例，再选择「资金缺口」。后者的总成本为 10，稳定收费最多为 9。展开证明可查看限制收费的三个组合。把夏普利值等比例缩减到 9 仍有三组可节省费用。

编辑 JSON 时，将配送中心放在首位，再列出 2 至 12 个客户。费用矩阵按同一顺序排列，必须对称，对角线为零，其余为 1 至 100,000 之间的整数，经第三站绕行不能更便宜。保存报告后用 `node cli.mjs --verify report.json` 复核。报告包含输入的名称和费用，分享前请检查隐私。

稳定方案先尽可能收回成本，再将相对夏普利值的最大个人调整量降到最低，最后最小化调整绝对值之和。客户顺序可能影响并列解的选择。各人的区间端点可以分别实现，不能任意拼接。计算采用精确分数，直接按页面显示值分别取整可能导致账目不平。

真实机场坐标只用于构造距离示例，费用为假设值。模型未考虑载重、时间窗、方向差异或实际报价。复现实验见上方命令和[技术报告](REPORT.md)。
