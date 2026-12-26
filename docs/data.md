# 实验数据格式 · Input and output formats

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

## 数据留存 · Local data

页面只在本地解析数据。浏览器允许时，当前输入保存在该站点的 localStorage，清除站点数据会移除它们。切换设备、切换地址或使用隐私模式前请保存 JSON。共享电脑上避免将敏感负荷记录长期留在浏览器中。

All calculations run locally. The app retains the latest inputs in browser storage when permitted. Download JSON before changing devices or clearing site data. Avoid leaving sensitive operational records on shared devices.
