# 实验数据格式 · Input and output formats

## 电芯实验 · Cell, heat and pack CSV

每个实验导出整段 101 个等间隔采样时刻，首行是英文列名，UTF-8 带 BOM。进度 `progress_pct` 为 0 到 100，时间 `minutes` 从零起算。电芯按安时计 SOC。电流和端口功率以放电为正、充电为负，累计能量均为非负幅值。微网输入使用下节的另一种格式。

| 下载文件 / File                | 数据与单位 / Values                                                                             |
| ------------------------------ | ----------------------------------------------------------------------------------------------- |
| `EnergyStorageLab-cell.csv`    | 恒流 A，SOC 比例，开路和端口电压 V，端口和发热功率 W，累计转移量 Ah，端口能量和损耗 Wh          |
| `EnergyStorageLab-thermal.csv` | 发热 W，热容 J/K，热导 W/K，解析、绝热、欧拉温升及绝对误差 K，输入、储存和散出热量 J            |
| `EnergyStorageLab-pack.csv`    | 串、并联数量，电流 A，SOC 比例，电压 V，直流功率和发热 kW，累计能量和参考容量 kWh，往返效率比例 |

电芯和温升文件最多保留 9 位小数。电池包把 W、Wh 换算为 kW、kWh，最多保留 12 位小数。很小的值会用科学计数法表示。

Each file contains 101 samples from 0 to 100% progress. SOC and efficiency are fractions. Current and terminal power are signed, positive on discharge. Cumulative energies are magnitudes. Cell and heat exports keep up to nine decimal places. Pack files keep up to twelve. Only the cell file is an input to [the Python sample checker](../examples/cell_lab.py). See the [export definitions](../src/bench-data.ts) for field order.

## 对照实验 · A/B records

在 **记录为 A** 后调整条件，点 **导出记录** 得到 `EnergyStorageLab-cell-AB.md`（温升和电池包分别为 `thermal` 和 `pack`）。Markdown 包括实验条件、全程结果、各组游标读数和复算问题。改变进度只影响游标区。三个实验各保留一组 A，切换实验时共用电芯参数，刷新会清空记录。原始采样点需分别导出 CSV。

**Save as A** holds a reference run for each tab in memory. **Export record** writes a UTF-8 Markdown file with settings, whole-run totals, separate cursor readings and prompts for your own analysis. Reloading clears A. Download each CSV separately to retain all samples.

## 输入曲线 · Hourly profiles

从 [park.csv](../examples/park.csv) 修改一个完整的本地日。第一行是可选列名，接下来为从 0 到 23 顺序排列的 24 行。每行表示从该整点开始的一小时，功率为交流侧小时平均值。

```csv
hour,load_kw,pv_kw,price
0,36,0,0.33
1,32,0,0.33
```

| 列 / Field | 说明                           | Accepted values         |
| ---------- | ------------------------------ | ----------------------- |
| hour       | 时段起点                       | 0–23 in order, or HH:00 |
| load_kw    | 储能和可调任务加入前的用电负荷 | 0–1,000,000 kW          |
| pv_kw      | 弃光前的可发功率               | 0–1,000,000 kW          |
| price      | 购电价                         | 0–1,000 CNY/kWh         |

- UTF-8 with optional BOM, up to 1 MiB. Use decimal points and no thousands separators. Use comma, tab or semicolon delimiters. Avoid formula cells, embedded delimiters and multiline fields. Every row must have four numeric cells.
- 导入 CSV 后倍率恢复为 100%。网页保留当前电池设置，命令行采用默认电池。比较两端结果时优先使用 JSON。
- The web editor accepts 24 rows pasted from a spreadsheet. Applying CSV resets multipliers to 100% and preserves the current web battery. The CLI uses the default battery for CSV. Use JSON to reproduce custom inputs across tools.
- 录入部分时段、错误顺序、负数或缺失值均会被拒绝。建议先检查原始数据的单位、时区和采样间隔，按小时聚合后再导入。

## 完整场景 · Version 1 JSON

[park.json](../examples/park.json) 是可直接使用的完整例子。通过 **导出 → 可复现实验** 保存，通过 **编辑数据 → 导入 CSV / JSON** 还原。JSON 存储基础数据、倍率、电池、策略和任务。显示语言、当前时刻、打开的标签页和图例开关仅改变呈现。

Save a full input profile with **Export → Reproducible inputs**. Use **Edit data → Import CSV / JSON** to restore it. Presentation state such as the active view and cursor is separate from simulation inputs.

| Field                      | Unit / meaning                        | Web and CLI v1 limits              |
| -------------------------- | ------------------------------------- | ---------------------------------- |
| version                    | Format version                        | 1                                  |
| lab.preset                 | 场景 / profile index                  | 0–3 built in, 4 custom             |
| lab.hours                  | 逐时数组 / 24 objects                 | load, pv, price in the units above |
| lab.loadScale, lab.pvScale | 乘数 / multiplier                     | 0–3 in 0.01 steps                  |
| lab.battery.capacity       | 铭牌容量 / nameplate energy           | 0–10,000 kWh, integer              |
| lab.battery.power          | 双向交流功率上限 / AC limit           | 0–5,000 kW, integer                |
| lab.battery.efficiency     | 往返效率 / round-trip efficiency      | 0.5–1 in 0.001 steps               |
| lab.battery.minSoc, maxSoc | 保底与上限 / reserve and ceiling      | 0–1 in 0.01 steps, min ≤ max       |
| lab.battery.wear           | 每放 1 kWh 的折旧 / AC discharge wear | 0–5 CNY/kWh in 0.01 steps          |
| strategy                   | 调度策略 / policy                     | baseline, solar, tou, optimal      |
| task.earliest, deadline    | 任务窗口 / start and end boundaries   | 0–24, integer hours                |
| task.duration              | 连续时长 / uninterrupted hours        | 1–24, integer, must fit window     |
| task.power                 | 追加任务功率 / incremental load       | 1–5,000 kW, integer                |

WattShift applies the task **after** scaling the base load. The main simulator and policy comparison exclude the task. The CLI defaults to the saved policy for ordinary dispatch and to least cost for WattShift. The [TypeScript core](engine.md) accepts continuous ratings beyond the UI's slider steps.

## 输出 · Result CSV

- 单方案明细含功率、弃光、转换损耗、期末电量、期末 SOC 及每小时含折旧成本。WattShift 的负荷列已经包含新增任务。结果 CSV 有额外列，仅用于分析。
- 策略表中的节省率与光伏利用率以小数存储，分母为零时留空。联合扫描的 CSV 含 49 组容量、功率、成本、节省额、峰值、等效循环和弃光量。
- Hourly results include post-task demand for WattShift, AC powers in kW, losses and energy in kWh, end-of-hour SOC as a fraction and operating cost in CNY. Result CSVs are for analysis. To rerun a case, import an input profile instead.
- Comparison ratios are fractions, left blank for zero denominators. The sizing CSV includes 49 configurations and their re-optimized results. Tiny rounding differences are expected between formatted display values and raw numeric exports.

## 报告与开工扫描 · Reports and start-time sweep

微网的 **导出 → 实验报告** 生成可打印的 HTML，包含四种方案、选中方案的功率图与 24 行明细。策略对比页的明细使用成本最优方案。WattShift 的报告跟随选中的方案卡片，底下的固定开工选择只影响对照值。扫描表每个可行起点占一行，列名及命令行用法见[开工时间扫描](cli.md)。

**Export → Lab report** saves printable HTML with a four-way comparison and 24 hourly rows. Compare uses least-cost dispatch for the ledger. In WattShift, the active plan card determines the report. The separate fixed-start selector inspects one row of the sweep CSV.

## 数据留存 · Local data

页面只在本地解析数据。浏览器允许时，微网输入、任务、调度策略、语言和主题保存在该站点的 localStorage，清除站点数据会移除它们。电芯、热导和串并联设置仅在当前页面中保留，刷新会恢复默认值。切换设备、切换地址或使用隐私模式前请保存微网 JSON。共享电脑上避免将敏感负荷记录长期留在浏览器中。

All calculations run locally. Browser storage, when permitted, retains grid inputs, job, strategy, language and theme. Reloading resets cell, cooling and pack settings. Download the grid JSON before changing devices or clearing site data. Avoid leaving sensitive operational records on shared devices.
