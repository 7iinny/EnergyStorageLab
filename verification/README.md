# Independent checks · 独立数值验算

## Cell, heat and pack · 电芯、温升与电池包

Use `python verification/check_examples.py` to test the standalone cell CSV checker with Python 3.9+ alone. It checks three valid CSV files and the error messages for five malformed inputs.

只需 Python 3.9 以上版本即可运行 [CSV 示例检查](check_examples.py)，复现放电、充电、小损耗三个算例，检查五种错误数据能否定位到原始行。以下 120 组模型交叉验算还需要 Node.js。

Run the following from the project root. Only Python 3.9+ (standard library) and Node.js 24+ are needed.

```sh
python verification/verify_cells.py
```

[verify_cells.py](verify_cells.py) compares 120 cases at 101 times each. Trapezoidal integration, an equivalent pack circuit and fourth-order Runge–Kutta integration check 36,360 records across the three models. The checks test agreement with the chosen equations. The parameters are synthetic.

用梯形积分、串并联等效电路和四阶龙格–库塔法独立核对三组方程。每组输入检查 101 个时刻和全程汇总。120 组输入共覆盖 36,360 条采样记录。通过表示数值实现与教学方程一致，实际电芯仍需要独立测量和标定。

## Microgrid dispatch · 微网调度

Run from the repository root with Python 3.13 and Node.js 24+. SciPy solves a separate
continuous linear program. Node runs the app's actual TypeScript engine. The app itself
has no Python dependency.

在仓库根目录运行，使用 Python 3.13 与 Node.js 24 或更高版本。SciPy 独立求解连续线性规划，
Node 直接调用应用的 TypeScript 引擎。日常使用应用无需安装 Python。

## Run · 运行

**Windows PowerShell**

```powershell
py -3.13 -m venv .local/verify
.\.local\verify\Scripts\python.exe -m pip install -r verification/requirements.txt
.\.local\verify\Scripts\python.exe verification/verify.py
```

**Linux / macOS**

```sh
python3.13 -m venv .local/verify
.local/verify/bin/python -m pip install -r verification/requirements.txt
.local/verify/bin/python verification/verify.py
```

Append flags to the last command. 可在最后一条命令后追加参数。

| Flags / 参数                      | Coverage / 范围                                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Default / 默认                    | 4 app presets + 18 hand checks + 128 random days / 4 个预设、18 个手算边界案例、128 个随机日           |
| `--random 0`                      | 4 app presets and 18 hand checks / 仅运行 4 个预设和 18 个手算案例                                     |
| `--random 5000 --seed 20261226`   | 5,000 random days with continuous or repeated prices / 5,000 个连续或分档电价随机日                    |
| `--stress --random 8192 --seed 0` | 8,192 days mixing tiny batteries, near-equal PV and loads, and high tariffs / 8,192 个跨数量级压力样本 |
| `--stress --random 1 --seed 1819` | Replay a single stress seed alongside the fixed cases / 复现指定压力样本并保留固定案例                 |
| `--lp-only --random 0`            | Only the 18 hand checks, no Node needed / 仅验算 18 个手算案例，无需 Node                              |

Each generated day uses the next integer seed. A failed check exits with a nonzero
status and identifies the case. The four strategies are checked hourly for power limits,
PV priority, no export, exclusive charging or discharging, energy balance, losses and
costs. All daily totals and the terminal reserve are checked. Tied schedules can differ.
We compare both total cost and the change from baseline, computed directly from flows
to preserve small savings on large bills.

随机种子逐日加一，失败时输出案例并以非零状态退出。逐小时检查四种策略的功率限制、
光伏优先自用、禁止上网、充放互斥、能量平衡、损耗与成本，再核对每日汇总及末端保底电量。
同价时可能存在多条最优路径，因此比较总成本和相对无储能的成本变化。后者直接从能量流计算，
避免两笔大账单相减丢失微小节省额。

The default run should end with these counts. 默认通过时汇总应含以下两行。

```text
PASS 150 LP solves
PASS 600 schedules, 14400 hourly rows
```

## WattShift start times · 开工时间验算

Use the same environment to run [verify_sweep.py](verify_sweep.py) separately.
沿用上面的环境，另行运行开工时间验算。

**Windows PowerShell**

```powershell
.\.local\verify\Scripts\python.exe verification/verify_sweep.py
```

**Linux / macOS**

```sh
.local/verify/bin/python verification/verify_sweep.py
```

For each of the four presets, the script calls `node scripts/run.mjs - --sweep` and
checks the order and boundaries of all 11 starts from 08:00 to 18:00. Python adds
the [sample job](../examples/park.json) to a fresh copy of the load at each start.
The [existing LP](verify.py) computes the no-storage bill and the optimal change
in cost. Both daily costs must match the CLI within the tolerances below.

脚本对四个预设分别调用真实命令行，核对 08:00 至 18:00 的 11 个开工时刻及对应结束时间。
每一行都从原负荷重新开始。以 11:00 开工为例，Python 在 11、12、13、14 点各加 65 kW，
再用已有的独立线性规划求解。无储能列应等于直接购电费，成本最优列应等于该费用加上
线性规划求得的成本变化。四个预设合计验证 44 个时段方案、88 个全天成本。

```text
PASS 44 start times, 88 daily costs
```

## Model · 模型

Each step is one hour. Let `d = max(load − PV, 0)`, `u = max(PV − load, 0)`,
`η = √efficiency`, `p = price`, `w = wear` and `P = power`. The state `E` is stored
energy **above** the minimum SOC reserve. Its hourly change `x` sets both AC flows.

每步一小时。下式中 `d` 是光伏自用后的净负荷，`u` 是余光，`η` 为单程效率，`p` 为购电价，
`w` 为每放出一度电的折旧，`P` 为交流侧功率上限。`E` 仅表示保底电量以上的可用储能，
每小时的有符号增量 `x` 唯一决定交流侧充放电量。

```text
E₀ = E₂₄ = 0
0 ≤ Eₜ ≤ capacity × (maxSoc − minSoc)
x = Eₜ − Eₜ₋₁
−min(P, d) / η ≤ x ≤ ηP
charge = max(x, 0) / η
discharge = η × max(−x, 0)

a = η(p − w)  if d > 0,  otherwise 0
y ≥ a × x
y ≥ p × (x / η − u)
minimize Σ y
daily cost = Σ(p × d) + Σ y
```

When demand remains, `u = 0` and the discharge slope cannot exceed the grid-charge
slope because tariffs and wear are nonnegative and `η ≤ 1`. With surplus PV, discharging
is blocked and the first `ηu` of stored energy is free. In either case the larger of
the two affine bounds gives the exact hourly cost change. There are 48 continuous
variables, with no SOC discretization. HiGHS uses a primal and dual feasibility
tolerance of `1e-10`. The comparisons use `math.isclose` with `abs_tol=2e-8` and
`rel_tol=2e-10`. This is a numerical check on the selected inputs.

存在净负荷时，余光为零。电价与折旧非负且单程效率不超过 1，因此放电段斜率不超过购电充电段。
有余光时不能放电，前 `ηu` 度入库电量免费。两条直线取较大值恰好等于该小时的成本变化。
模型含 48 个连续变量，无需离散 SOC。HiGHS 原始与对偶可行性容差均设为 `1e-10`，
比较时使用绝对容差 `2e-8` 和相对容差 `2e-10`。结论限于实测输入和数值精度。

## Worked example · 手算示例

In `loss-and-wear`, a 10 kWh battery operates from 20% to 38% SOC. Charging 2 kWh
at 0.25 CNY/kWh stores 1.8 kWh at 90% one-way efficiency. It delivers 1.62 kWh
toward a 2 kWh load at 1.25 CNY/kWh. Wear costs 0.10 CNY per delivered kWh.

`loss-and-wear` 中，10 度电池在 20% 至 38% 之间运行，单程效率 90%。以每度 0.25 元
充入 2 度，实际存入 1.8 度。下一小时电价每度 1.25 元，电池为 2 度负荷供电 1.62 度，
余下 0.38 度从电网购买。每放出一度电计提 0.10 元折旧。

**2 × 0.25 + 0.38 × 1.25 + 1.62 × 0.10 = 1.137 CNY / 元**
