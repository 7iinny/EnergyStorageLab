# 电芯实验记录 · Cell lab notes

选文末一题，复制下方空表。先写预测，再打开实验。每做一组就点 **导出 CSV**，将文件名加上 A 或 B。
Choose a question below and copy the blank record. Predict before opening the lab. Use **Export CSV** after each run and add A or B to the filename.

三种电芯实验都能在结果下方点 **记录为 A**。只改一个条件，当前组就是 B。刷新会清除 A，请先点 **导出记录**。

Below the results in Cell, Heat or Pack, click **Save as A**. Change one setting for B. Reloading clears A, so click **Export record** first.

## 空白记录 · Blank record

**复现信息 / Reproduction**　页脚版本 / Footer version … · 入口 / Page … · CSV 文件 / Files A … B …

### 1. 问题与预测 · Question and prediction

- 改变什么？比较哪个量，在什么时刻或荷电状态（SOC）比较？ / What changes? Which quantity will you compare, and at what time or state of charge (SOC)? …
- 预测 B 相对 A 的变化，给出数值、单位和理由。 / Predict how B will differ from A. Give a number, units and a reason. …
- 哪个结果会推翻你的预测？ / What observation would rule out your prediction? …

### 2. 设计与数据 · Design and data

- 自变量 / Independent variable …　A …　B …
- 控制量与取值 / Fixed settings and values …　因变量与单位 / Response and unit …
- 复现步骤，从 **重置** 开始 / Steps, starting with **Reset** … → … → …
- 取数依据，如 `minutes` 或 `progress_pct` / Row selection, e.g. `minutes` or `progress_pct` …

| 组别 / Run | 自变量值 / Setting | 取数行 / Row | CSV 字段 / Field | 读数 / Value | 独立计算 / Calculated | 绝对误差 / Absolute error |
| ---------- | ------------------ | ------------ | ---------------- | ------------ | --------------------- | ------------------------- |
| A          | …                  | …            | …                | …            | …                     | …                         |
| B          | …                  | …            | …                | …            | …                     | …                         |

每个观测量各填一张表，保留单位。电芯、温升 CSV 最多保留 9 位小数，电池包为了换算为 kW 和 kWh 保留至 12 位。计算中先别再舍入。
Use one table per response. Include units. Cell and heat CSVs keep up to nine decimal places. Pack CSVs use up to twelve for the conversion to kW and kWh. Avoid further rounding until the final step.

### 3. 计算与判断 · Calculation and interpretation

1. 写出公式、单位换算和代入过程。 / Show the formula, unit conversions and substitution. …
2. 绝对误差 = abs(独立计算值 − CSV 读数)。误差可能来自哪一步？ / Absolute error = abs(calculated − CSV). Which step might explain it? …
3. 报告 B − A，或在 A 非零时报告 B/A。结果支持预测吗？ / Report B − A, or B/A if A is nonzero. Does the evidence support the prediction? …
4. 写出一个限制和下一次想改变的条件。 / Name one limitation and one condition to vary next. …

## 已填示范 · Worked example

**同为 50% SOC，充电时的端电压会高多少？** 在[充放电](https://7iinny.github.io/EnergyStorageLab/#cell)点 **重置**，保持 3 Ah、1C、50 mΩ。A 选 **恒流放电**，B 选 **恒流充电**。先画出外电路中电子和电芯内 Li⁺ 的运动方向。对照剖面图核对后，再标出外电路的约定电流方向。

**At 50% SOC, how much higher is the terminal voltage during charging?** In [Cell](https://7iinny.github.io/EnergyStorageLab/?lang=en#cell), click **Reset**. Keep 3 Ah, 1C and 50 mΩ. Choose **Discharge** for A and **Charge** for B. Sketch electron flow in the external circuit and Li⁺ motion inside the cell. Check the diagram, then add the direction of conventional current in the external circuit.

两份 CSV 都取 `soc_fraction = 0.5` 的行，本例均为第 24 分钟。开路电压为 3.60 V，内阻为 0.050 Ω。用 `V = U − IR` 预测端电压。

Find `soc_fraction = 0.5` in each CSV. Both runs reach it at 24 minutes. Predict the terminal voltage with `V = U − IR`, using 3.60 V open circuit and 0.050 Ω resistance.

| 组别 / Run | `current_a` (A) | 预测 / Prediction (V)   | `terminal_v` (V) | 绝对误差 / Absolute error (V) |
| ---------- | --------------: | ----------------------- | ---------------: | ----------------------------: |
| A          |              +3 | 3.60 − 3 × 0.050 = 3.45 |             3.45 |                             0 |
| B          |              −3 | 3.60 + 3 × 0.050 = 3.75 |             3.75 |                             0 |

电流反向使端电压升高 0.30 V。两组的 `moved_ah` 均为 `3 × 24/60 = 1.2 Ah`，相当于 `4320 C`。[用法拉第常数换算](cell.md)，约有 `4320 / 96485.33 ≈ 0.04477 mol` 电子通过外电路。放电时，电子经外电路、Li⁺ 经电解质从负极移向正极。外电路约定电流与电子运动反向。充电时三者都反向。

Reversing the current raises the terminal voltage by 0.30 V. Both runs transfer 1.2 Ah, or 4320 C, corresponding to 44.77 mmol of electrons. During discharge, electrons move from the negative to the positive electrode through the external circuit, while Li⁺ travels through the electrolyte. Conventional current in the external circuit opposes electron motion. All three directions reverse during charging.

## 独立练习 · Try it yourself

### 1. 同一段电量，还是同一段时间？ · Same SOC window or same duration?

在 **充放电** 中，固定 3 Ah、50 mΩ、恒流放电，只把 **充放电倍率** 从 1C 改为 2C。先比较从 SOC 90% 放到 10% 的两组末行，再比较两组的第 12 分钟。`loss_w` 和 `loss_wh` 的倍数各是多少？用 `I²R` 和持续时间解释。

In **Cell**, use a 3 Ah cell with 50 mΩ resistance. Select **Discharge** and change only **C-rate** from 1C to 2C. Compare the final rows (90% to 10% SOC), then the rows at 12 minutes. How do the ratios for `loss_w` and `loss_wh` compare? Explain using `I²R` and elapsed time.

### 2. 散热带走多少能量？ · How much heat leaves the cell?

在[温升](https://7iinny.github.io/EnergyStorageLab/#thermal)中固定 3 Ah、1C、50 mΩ、恒流放电。将 **等效热导** 设为 A 组 0（绝热）、B 组 0.05 W/K。比较第 48 分钟的 `rise_k`，用 `input_j − 50 × rise_k` 反推累计散热量（热容 50 J/K）。若用末端散热功率乘总时间，B 组会高估还是低估？

In [Heat](https://7iinny.github.io/EnergyStorageLab/?lang=en#thermal), discharge a 3 Ah, 50 mΩ cell at 1C. Set **Conductance** to 0 for A and 0.05 W/K for B. Compare `rise_k` at 48 minutes. Infer heat released from `input_j − 50 × rise_k` with a heat capacity of 50 J/K. Would final cooling power times duration overestimate or underestimate the heat released in B?

**再用面积核对。** 散热功率为 `热导 G × 温升`（W）。用 100 个梯形近似曲线下面积，每段 28.8 秒，`W × s = J`。将两份 CSV 改名为 `thermal-A.csv` 和 `thermal-B.csv`，在同一文件夹运行以下 Python 3 代码。

**Check by area.** Integrate cooling power `conductance G × temperature rise` using 100 trapezoids, each 28.8 seconds wide. Watts times seconds give joules. Rename the exports `thermal-A.csv` and `thermal-B.csv`. Run this Python 3 code in their folder.

```python
import csv

for name in ("thermal-A.csv", "thermal-B.csv"):
    with open(name, encoding="utf-8-sig", newline="") as file:
        rows = list(csv.DictReader(file))
    g = float(rows[0]["conductance_w_k"])
    heat = 0.0
    for a, b in zip(rows, rows[1:]):
        seconds = 60 * (float(b["minutes"]) - float(a["minutes"]))
        mean_rise = (float(a["rise_k"]) + float(b["rise_k"])) / 2
        heat += g * mean_rise * seconds
    reported = float(rows[-1]["released_j"])
    error = abs(heat - reported)
    print(f"{name}  area {heat:.2f} J  CSV {reported:.2f} J  error {error:.3f} J")
```

**自查**　A 组散热功率始终为零。B 组积分得 871.23 J，CSV 为 871.26 J。两点间用直线近似弯曲的功率曲线，产生约 0.029 J 的误差。

**Check**　A loses no heat. For B, the area gives 871.23 J and the CSV gives 871.26 J. Approximating each curved segment by a straight line accounts for about 0.029 J of error.

这些是合成模型的计算结果。算式吻合说明计算一致，真实电芯还需要独立测量验证。
These are synthetic simulations. Agreement checks the calculations. Validating a real cell requires independent measurements.
