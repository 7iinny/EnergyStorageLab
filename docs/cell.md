# 单电芯恒流实验 · Single-cell lab

同一节模拟电芯，把放电电流加倍，发热功率和累计损耗会一起变成四倍吗？先手算，再用[单电芯实验](https://7iinny.github.io/EnergyStorageLab/#cell)和 [Python](../examples/cell_lab.py) 核对。[English quick run](#english-quick-run)

选恒流放电，设容量 **3 Ah**、倍率 **1C**、内阻 **50 mΩ**。这里 1C 表示每小时转移一个额定容量，故电流为 3 A。每次只走完 SOC 的 10%–90% 区间。进度 0% 代表本次实验开始，放电时对应 SOC 90%。

## 1. 负极少了多少锂

**预测**　从 90% 放到 10%，需要 60 分钟吗？

以理想的石墨负极和层状氧化物正极为例。放电时，负极发生氧化，锂脱嵌。Li⁺ 经电解质到达正极，电子经外电路和负载到达正极。正极发生还原并嵌入锂。外电路的约定电流方向与电子运动相反。[MIT 电池讲义，第 8–9 页](https://ocw.mit.edu/courses/2-60j-fundamentals-of-advanced-energy-conversion-spring-2020/ed4b85c28d16b5cc2dd0d2635a5723f4_MIT2_60s20_lec11.pdf#page=8) · [Swallow 等，图 1 与式 (3)–(4)](https://yildizgroup.mit.edu/wp-content/uploads/2020/07/yan_jecr_2013.pdf#page=3)

每转移一个 Li⁺，外电路对应一个电子。两极反应相加，Li⁺ 与电子在两边分别抵消，总锂量和电荷守恒。这里忽略副反应。

- 实际转移 `3 × (0.9 − 0.1) = 2.4 Ah`，用时 `2.4 / 3 = 0.8 h = 48 min`。
- 换算电荷得 `2.4 × 3600 = 8640 C`。用法拉第常数换算，转移的锂约为 `8640 / 96485.33 = 0.08955 mol`。这里的 C 是库仑，倍率中的 C 表示相对容量的充放电速率。[NIST / CODATA 法拉第常数](https://physics.nist.gov/cuu/pdf/wall_2022.pdf)

## 2. 功率变四倍，累计损耗呢

**预测**　固定容量、内阻和起止 SOC，只把倍率改为 2C。画出两条恒定的发热功率曲线，分别比较矩形的高度和面积。

| 倍率 / Rate | 电流 / A | 用时 / min | 欧姆发热 / W | 累计损耗 / Wh | 端口输出 / Wh |
| ----------- | -------: | ---------: | -----------: | ------------: | ------------: |
| 1C          |        3 |         48 |         0.45 |          0.36 |          8.28 |
| 2C          |        6 |         24 |         1.80 |          0.72 |          7.92 |

令容量为 `Q`（Ah），SOC 小数为 `s`，时间以小时计。放电电流取正，`ds/dt = −I/Q`。因此同一段 SOC 的用时为 `T = 0.8Q/|I|`。内阻取 `R = 0.050 Ω`，瞬时热功率为 `I²R`，累计损耗为 `∫ I²R dt = I²RT`。电流加倍，功率变成 **4 倍**，时间减半，面积变成 **2 倍**。[Marelli 与 Onori，式 (9.6)–(9.7)](https://pangea.stanford.edu/ERE/pdf/OnoriPDF/Books/2.pdf#page=10)

**换一个条件**　如果只比较前 24 分钟，两者损耗为 0.18 和 0.72 Wh，确实相差四倍。此时 1C 的 SOC 还有 50%，2C 已到 10%。两次转移的电量不同。

## 3. 充电时功率为负，损耗也会为负吗

**预测**　恢复 1C，改成从 10% 充到 90%。到达 SOC 50% 时，端电压会比放电时高还是低？

模型用开路电压 `U = 3.1 + s`（V）串联固定内阻，端电压 `V = U − IR`，端口功率 `P = IV`。在 SOC 50% 时，`U = 3.60 V`。放电取 +3 A，端电压为 3.45 V。充电取 −3 A，端电压为 3.75 V，端口功率为 −11.25 W，发热仍为 +0.45 W。[He 等，Rint 模型式 (1)](https://mdpi-res.com/d_attachment/energies/energies-04-00582/article_deploy/energies-04-00582.pdf#page=3)

从 10% 到 90%，开路电压在 3.20 和 4.00 V 之间线性变化，平均值为 3.60 V。两次转移的理想能量均为 `3.60 × 2.4 = 8.64 Wh`。放电满足 `8.64 = 8.28 + 0.36`，充电满足 `9.00 = 8.64 + 0.36`。把内阻改为零，两个方向的端口能量都回到 8.64 Wh。

## 用 Python 复算 · Python check

**想边改边看图？** 打开 [Jupyter 实验笔记本](../examples/cell_experiment.ipynb)，把它和 [cell_lab.py](../examples/cell_lab.py) 放在同一目录。填入预测值，选择 **Run All**，比较左端点法与梯形法的误差，再观察等时和等电量下的损耗。笔记本已保存示例图，使用现有 Python 3 内核即可离线运行。

在仓库根目录运行，只用 Python 3 标准库。最后两条展示如何生成和读回同格式的 CSV。写入时会拒绝覆盖同名文件。

```sh
python examples/cell_lab.py
python examples/cell_lab.py --rate 2
python examples/cell_lab.py --charge
python examples/cell_lab.py --mohm 0
python examples/cell_lab.py --write sample-cell.csv
python examples/cell_lab.py sample-cell.csv
```

从网页导出 `EnergyStorageLab-cell.csv` 后，把文件放进仓库根目录，运行 `python examples/cell_lab.py EnergyStorageLab-cell.csv`。也可直接传入带引号的完整路径。

默认放电得到

```text
PASS 101 samples | discharge | 3 A | 48 min
Moved 2.400000 Ah | Terminal 8.280000 Wh | Loss 0.360000 Wh
```

101 个采样点形成 **100 个区间**。在脚本的 `integrate` 中，每段先把分钟差除以 60，再累加 `|I| Δt` 和 `(P₀ + P₁) Δt / 2`。默认放电的首尾功率为 11.55、9.15 W。功率随时间线性变化，所以直接用一个大梯形也能得到 `(11.55 + 9.15) × 0.8 / 2 = 8.28 Wh`。用起点功率乘时长则会高估为 9.24 Wh。

`current_a` 和 `terminal_w` 保留方向，`moved_ah`、`terminal_wh`、`loss_wh` 均为非负累计量。脚本逐点核对积分和能量守恒，出错时报告采样点和字段。

**适用范围**　容量 1–5 Ah、倍率 0.1–2C、内阻 0–80 mΩ 均为模拟参数范围。线性开路电压为教学合成曲线，假设库仑效率为 100%，只计欧姆损耗。模型忽略极化、温度变化、老化和电压截止条件，无法据此推算真实电芯的温升、寿命或操作限值。

## English quick run

Try the [Jupyter notebook](../examples/cell_experiment.ipynb) for predictions, numerical integration and a heat-loss chart. Keep [cell_lab.py](../examples/cell_lab.py) alongside it and choose **Run All** in a Python 3 kernel. Saved outputs are included for offline preview.

Open the [single-cell lab](https://7iinny.github.io/EnergyStorageLab/?lang=en#cell) and run the commands above with standard Python 3. Pass `EnergyStorageLab-cell.csv` as the only argument to check all 101 samples. The model assumes unity coulombic efficiency, a synthetic linear open-circuit voltage and a fixed resistance. It omits polarization, temperature effects, aging and voltage cutoffs.

1. **Count charge.** During discharge, Li⁺ moves from the negative to the positive electrode through the electrolyte. Electrons take the external path. Each Li⁺ corresponds to one electron. A 3 Ah cell going from 90% to 10% transfers 2.4 Ah, or 8,640 C. At 3 A this takes 48 minutes.
2. **Double the current.** Going from 1C to 2C quadruples resistive power from 0.45 to 1.80 W. The same SOC window takes half the time, so loss doubles from 0.36 to 0.72 Wh. For equal 24-minute intervals, loss quadruples instead.
3. **Reverse the current.** At 1C the port delivers 8.28 Wh on discharge and takes in 9.00 Wh on charge. Signed power reverses, while both passes lose 0.36 Wh. The script integrates signed power over 100 trapezoids and compares its magnitude with the exported cumulative energy.
