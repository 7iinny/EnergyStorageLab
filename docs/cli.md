# 在命令行和 Python 中运行储能实验

[命令行入口](../scripts/run.mjs) 与网页共用数据校验、储能调度和 WattShift 排程。准备 Node.js 24 或更高版本，在仓库根目录执行即可，无需安装网页依赖。Python 示例仅使用标准库。

## 第一次运行

```sh
node scripts/run.mjs --help
node scripts/run.mjs
node scripts/run.mjs --strategy solar
node scripts/run.mjs --wattshift
node scripts/run.mjs --profile | node scripts/run.mjs - --csv
```

默认使用工商业园区。对照下表可检查运行结果，JSON 保留计算精度，表内金额取两位小数。

| 命令参数                          | 从 JSON 读取                         | 实测结果               |
| --------------------------------- | ------------------------------------ | ---------------------- |
| 无                                | `summary.cost`                       | 805.17 元              |
| `--strategy baseline`             | `summary.cost`                       | 1,034.43 元            |
| `--strategy solar`                | `summary.cost`                       | 885.86 元              |
| `--wattshift`                     | `start` 与 `simulation.summary.cost` | 11 点开工，918.51 元   |
| `--wattshift --strategy baseline` | `start` 与 `simulation.summary.cost` | 11 点开工，1,090.07 元 |

最后两行都包含一项 65 kW、连续 4 小时的新增任务。无储能时仍允许任务移时，所以最后一行对应网页中的 **仅任务移时**。要固定立即执行，可将输入的 `task.deadline` 设为 `task.earliest + task.duration`。

## 读取网页实验

可以先用仓库中的 [park.csv](../examples/park.csv) 和 [park.json](../examples/park.json) 练习，再换成自己的文件。每次只读一个文件。路径可以有中文和空格，用引号包住即可。用单独的 `-` 明确指定标准输入，省略文件名则使用默认园区。文件和管道均接收 UTF-8 文本，可带 BOM，最大 1 MiB。

```sh
node scripts/run.mjs examples/park.csv --csv
node scripts/run.mjs examples/park.json
node scripts/run.mjs examples/park.json --wattshift --csv
node scripts/run.mjs --profile examples/park.csv | node scripts/run.mjs - -s tou
```

- **完整场景**在网页点 **导出 → 可复现实验 · JSON**。v1 文件保留基础曲线、电池参数、倍率、策略和任务。程序会先应用倍率，再按需添加任务。
- **仅逐时曲线**在网页点 **编辑数据 → 下载 CSV 模板**。列顺序为 `hour,load_kw,pv_kw,price`，按 0 至 23 点连续填写 24 行。负荷和光伏单位为 kW，电价为元/kWh。CSV 使用默认电池、100% 倍率和默认任务。网页的计算结果 CSV 含额外列，不能当作输入模板。

| 选项                           | 行为                                                                                                                   |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `-s NAME` 或 `--strategy NAME` | 可选 `baseline`、`solar`、`tou`、`optimal`。普通模拟沿用 JSON 中的策略，CSV 和内置场景默认 `optimal`。                 |
| `--wattshift`                  | 添加并排程输入中的任务。默认使用 `optimal`，与网页 **联合优化** 一致。可用 `--strategy` 显式指定其他策略。             |
| `--sweep`                      | 逐一固定开工时刻，比较无储能和成本最优两种方案。可加 `--csv`，不能与 `--strategy`、`--profile` 或 `--wattshift` 同用。 |
| `--csv`                        | 输出表头和 24 行逐时结果。配合 `--wattshift` 时负荷已含任务，开工时刻见 JSON。配合 `--sweep` 时改为每个开工时刻一行。  |
| `--profile`                    | 输出可回导网页的 v1 输入 JSON。可与 `--strategy` 组合修改保存的策略，不能与 `--csv`、`--wattshift` 或 `--sweep` 同用。 |
| `-h` 或 `--help`               | 显示简要用法。                                                                                                         |

程序只向标准输出写结果，不上传数据，不修改输入文件。若想在 PowerShell 保存一份可回导的副本，下面的命令会拒绝覆盖已有同名文件。

```powershell
node scripts/run.mjs --profile --strategy solar |
  Out-File -LiteralPath ".\园区自用.json" -Encoding utf8 -NoClobber
```

在网页中点 **编辑数据 → 导入 CSV / JSON → 应用数据** 即可恢复该实验。

## 比较每个开工时刻

```sh
node scripts/run.mjs examples/park.json --sweep --csv
node scripts/run.mjs examples/park.json --sweep
```

默认任务需连续运行 4 小时，最早 08:00 开工，最迟 22:00 完成。扫描从 08:00 到 18:00 共 11 个开工时刻。每一行都把同一项任务放入同一时段，分别计算无储能和成本最优的全天费用。输入 JSON 中保存的策略不影响这两列。

| 开工到结束  | 无储能（元） | 成本最优（元） | 同一开工时刻的储能节省（元） |
| ----------- | -----------: | -------------: | ---------------------------: |
| 08:00–12:00 |     1,224.31 |         946.09 |                       278.22 |
| 11:00–15:00 |     1,090.07 |         918.51 |                       171.56 |
| 12:00–16:00 |     1,107.87 |         925.03 |                       182.84 |

上表摘录其中三行。08:00 开工时储能节省得更多，但 11:00 开工的全天成本最低。固定 11:00 后加储能可省 171.56 元。若从 08:00 立即执行且无储能的方案出发，同时优化开工时间和储能调度，合计可省 `1,224.31 − 918.51 = 305.80` 元。

- **CSV** 按顺序给出起止整点 `start_hour`、`end_hour`，全天成本 `baseline_cost_cny`、`optimal_cost_cny` 和两者之差 `savings_cny`。最后三列为成本最优方案的购电峰值 `optimal_peak_kw`、弃光量 `optimal_curtailed_kwh` 和放电折旧 `optimal_wear_cny`。折旧已计入全天成本。
- **JSON** 返回按开工时刻升序排列的数组。每项含 `start`、`end`、`baseline`、`optimal`。后两项各为完整的 [Summary](../src/core/types.ts)，可直接读取 `optimal.cost`。结束时刻不计入任务，可为 24。
- **复核最优开工** 时，分别在两列找最低全天成本。无储能列对应 `--wattshift --strategy baseline`，含储能列对应 `--wattshift`。两列可能在不同时间达到最低值。用 JSON 原始精度比较，平价时选最早可行时刻。

换成网页的 **居民社区**，重置电池参数，保留默认任务后导出 JSON，再用 `--sweep` 读取。无储能时 11:00 开工最省，全天 909.94 元。加储能后若固定 11:00 开工，成本为 733.05 元。允许重新选时则会提前到 10:00，成本降到 726.58 元。两种比较方式分别节省 176.89 元和 183.36 元。

## 从 Python 调用

以下代码在仓库根目录运行，先拿到完整输入，在内存中变更容量，然后把新场景通过标准输入传回引擎。

```python
import json
import subprocess

cli = ["node", "scripts/run.mjs"]
opts = dict(check=True, capture_output=True, encoding="utf-8")
profile = json.loads(subprocess.run([*cli, "--profile"], **opts).stdout)
profile["lab"]["battery"]["capacity"] = 480
payload = json.dumps(profile, allow_nan=False)
run = subprocess.run([*cli, "-", "--wattshift"], input=payload, **opts)
result = json.loads(run.stdout)
print(result["start"], round(result["simulation"]["summary"]["cost"], 2))
# 11 798.13
```

[完整示例](../examples/analyze.py) 固定其他输入，依次比较 0、120、240、360、480 kWh，输出便于继续处理的 CSV。可选参数为网页文件路径或 `-`。

```sh
python examples/analyze.py
python examples/analyze.py --wattshift
python examples/analyze.py examples/park.csv --wattshift
node scripts/run.mjs --profile | python examples/analyze.py -
```

默认园区运行 `python examples/analyze.py --wattshift` 得到

```csv
capacity_kwh,day_cost_cny,saved_vs_zero_cny,peak_kw,start_hour
0,1090.07,0.00,150.0,11
120,990.76,99.31,138.9,11
240,918.51,171.56,116.0,11
360,846.25,243.82,116.0,11
480,798.13,291.94,116.0,11
```

每个容量都重新求解任务开工时间。`saved_vs_zero_cny` 的参照是同样能移时的零容量方案。240 kWh 的 171.56 元是两列最低成本之差。默认园区的两列恰好都在 11:00 达到最低值。网页 **联合节省** 的参照则是无储能且立即执行的 1,224.31 元。

## 数据与错误处理

- 在 `--profile` 的输出上改参数最方便。电池 `capacity` 和 `power` 分别使用整数 kWh 和 kW，`efficiency`、`minSoc`、`maxSoc` 使用比例，例如 90% 写作 `0.9`。`wear` 按每放出 1 kWh 的折旧计价。参数范围与网页导入一致。
- 任务窗口为 `[earliest, deadline)`，开始、截止、时长均为整数小时，`task.power` 为正整数 kW。普通结果为 `{ strategy, rows, summary }`，排程结果为 `{ start, task, simulation }`。详见[引擎接口与单位](engine.md)。
- 逐时购电、负荷和充放电功率以 kW 表示，每段 1 小时。汇总电量以 kWh 表示，`summary.peak` 以 kW 表示，`summary.cost` 以元表示，包含购电费与放电折旧。
- 成功退出码为 `0`。参数、文件读取或输入校验错误为 `2`，其他运行错误为 `1`。出错时诊断写入标准错误，标准输出留空。调用方先检查退出码再解析数据。

可用 `node --test tests/cli.test.mjs tests/sweep.test.mjs` 运行命令行与开工时间扫描测试。
