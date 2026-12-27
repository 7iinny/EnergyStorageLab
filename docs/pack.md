# 一万节电芯，两种接法 · Same cells, different packs

[电池组实验](https://7iinny.github.io/EnergyStorageLab/#pack) · [单电芯手册](cell.md) · [微网调度](https://7iinny.github.io/EnergyStorageLab/#lab) · [English quick run](#english-quick-run)

**先猜一猜**　把串联数翻倍、并联数减半，端电压、电流和能量各变几倍？保持单电芯参数相同，分别试 **100S100P** 和 **200S50P**。

选放电，单电芯容量 **3 Ah**，倍率 **1C**，内阻 **50 mΩ**。每节电芯都以 3 A 从 90% 放到 10%，用时 48 分钟。这里的 `S` 表示每条支路串联的电芯数，`P` 表示并联的支路数。

## 实验一　电压翻倍，能量也翻倍吗

假设电芯完全一致、SOC 均衡、各支路均流且连接无损。串联时电压相加，并联时电流和安时容量相加。记串、并联数为 `Ns`、`Np`。下列关系来自 [Marelli 与 Onori 教材 §9.3.2，式 (9.11)–(9.17)](https://pangea.stanford.edu/ERE/pdf/OnoriPDF/Books/2.pdf#page=12)。表中数值使用[本项目的合成模型](../src/core/pack.ts)。

| 量 / Quantity                 | 从单体到整组 / Scale |        100S100P |         200S50P |
| ----------------------------- | -------------------- | --------------: | --------------: |
| 电芯数 / Cells                | Ns × Np              |          10,000 |          10,000 |
| 参考电压 / Reference voltage  | 3.6 V × Ns           |           360 V |           720 V |
| 安时容量 / Capacity           | 3 Ah × Np            |          300 Ah |          150 Ah |
| 放电电流 / Current            | 3 A × Np             |           300 A |           150 A |
| 等效内阻 / Resistance         | 0.05 Ω × Ns / Np     |          0.05 Ω |          0.20 Ω |
| 起止端电压 / Terminal voltage | 单体端电压 × Ns      |     385 → 305 V |     770 → 610 V |
| 起止功率 / DC output          | 单体功率 × Ns × Np   | 115.5 → 91.5 kW | 115.5 → 91.5 kW |

用起点复核，`385 × 300 = 770 × 150 = 115,500 W`。第二组电流减半，等效电阻却变为四倍，故 `I²R` 都是 4.5 kW。持续 0.8 h，各损耗 3.6 kWh。**保持相同的是单体倍率**，如果强行固定整组电流，两个方案的单体电流就不同了。

## 实验二　走完一半 SOC 窗口，放出多少能量

回到 **100S100P**。先分清三个读数。

| 读数 / Energy                       | 计算 / Calculation     |   kWh |
| ----------------------------------- | ---------------------- | ----: |
| 全容量参考能量 / Reference rating   | 360 V × 300 Ah ÷ 1,000 | 108.0 |
| 10%–90% 窗口理想能量 / Ideal window | 360 V × 240 Ah ÷ 1,000 |  86.4 |
| 放电端口输出 / DC energy delivered  | 86.4 − 3.6             |  82.8 |

参考电压按每节 3.6 V 定义。这里的开路电压 `U = 3.1 + SOC`（V，SOC 用小数），在这个对称窗口内均值恰好为 3.6 V，所以窗口理想能量也可用 `108 × 0.8` 算得。任意窗口或其他电压曲线要重新积分。

看第 24 分钟，SOC 为 50%。前后两段各持续 0.4 h，各转移 120 Ah。端电压随时间线性下降，所以可直接用平均端电压乘以转移的安时数。

| SOC 段 / Interval | 端电压 / V | 平均端电压 / V | 直流输出 / kWh | 欧姆损耗 / kWh |
| ----------------- | ---------: | -------------: | -------------: | -------------: |
| 90% → 50%         |  385 → 345 |            365 |           43.8 |            1.8 |
| 50% → 10%         |  345 → 305 |            325 |           39.0 |            1.8 |

前半段的端口输出占 `43.8 / 82.8 ≈ 52.90%`。若看理想能量，分子和分母都要加回对应损耗，得到 `45.6 / 86.4 ≈ 52.78%`。两段 Ah 相同，前半段平均电压更高，每安时带出的能量更多。

## 实验三　直流往返效率能直接填进微网吗

切换到充电，仍用 1C，从 10% 回到 90%。输入 90.0 kWh，其中 86.4 kWh 转为理想储能，3.6 kWh 变为热。再放回 10%，端口输出 82.8 kWh。

- 充电单程效率为 `86.4 / 90 = 96.00%`，放电单程效率为 `82.8 / 86.4 ≈ 95.83%`。
- **直流往返效率**为 `82.8 / 90 = 92.00%`。两次共损耗 `90 − 82.8 = 7.2 kWh`。

交流侧的计量边界可能包括变流器和辅助用电，比较时先确认测量位置。[Sandia 国家实验室报告 §2.2–2.3](https://www.sandia.gov/app/uploads/sites/163/2021/09/SAND2014-2883.pdf#page=20)

在电池包页点击 **带入微网 · 108 kWh**，应用会将 **108 kWh 参考容量**和 **10%–90% SOC 边界**作为调度假设，可点击 **恢复原容量与范围** 撤回。直接切换到[微网调度](https://7iinny.github.io/EnergyStorageLab/#lab)会保留微网原来的设置。交流功率上限、往返效率和放电折旧独立设置。115.5 kW 是一次恒流放电的起点功率，无法据此确定交流功率上限。

**复算交流侧的一次完整循环**　设交流往返效率为 90%。[调度引擎](engine.md)把充、放两端的效率都设为 `√0.90`，并按 SOC 线性计算储能量。若有足够的充放电时间和负荷，充满这个窗口需要交流输入 `86.4 / √0.90 ≈ 91.07 kWh`，放完可得 `86.4 × √0.90 ≈ 81.97 kWh`。这里的 90% 已描述整个交流往返过程，再乘一次 92% 会重复计入电池损耗。

**边界**　这是恒流、固定内阻、合成开路电压下的教学推演。未考虑温差、失配、均衡、布线、截止电压及保护系统，不能用作实物配置或额定功率依据。

## 在 PackReplay 检查串联组差异

在“容量与效率”中点 **发送到 PackReplay**。离线时点 **导出 CSV**，在 [PackReplay](https://7iinny.github.io/PackReplay/) 的“接入数据”选择 `EnergyStorageLab-pack.csv`。两种方式提供相同的串数、并数、参考容量、安时容量和直流往返效率。后者只作参考。逐时指令及交流效率来自 WattShift。

实验室假定电芯一致，因此新载入的电池包各组相同。要复算默认弱组示例，在 PackReplay 选择 **设置各组差异 → 单弱组**，选 G17，容量降幅设为 10%。100S100P、3 Ah 电芯对应 300 Ah 一组，G17 此时为 270 Ah。若调度计划采用不同的额定容量，先按提示在 WattShift 重排。[三站复算步骤](https://github.com/7iinny/PackReplay/blob/main/docs/interop.md)

## English quick run

1. In the [pack lab](https://7iinny.github.io/EnergyStorageLab/?lang=en#pack), discharge identical 3 Ah cells at 1C with 50 mΩ per cell. Compare **100S100P** with **200S50P**. Both use 10,000 cells. At the same cell current, pack voltage doubles, pack current halves and resistance quadruples. The two packs have identical DC power curves and each dissipates 4.5 kW.
2. Use **100S100P**. The full reference rating is 108 kWh. The 90% to 10% window contains 86.4 ideal kWh and delivers 82.8 kWh at the DC terminals. The two 24-minute halves each transfer 120 Ah. The first delivers **43.8 kWh**, or 52.90% of the output, because its mean terminal voltage is higher.
3. Reverse the current at the same rate. Charging requires 90 kWh, so DC round-trip efficiency is **82.8 / 90 = 92%**. Choose **Use in grid · 108 kWh** to apply only the rating and SOC limits. **Undo transfer** restores them. Navigating directly to the [microgrid](https://7iinny.github.io/EnergyStorageLab/?lang=en#lab) leaves the original settings in place. AC power, efficiency and wear remain separate inputs. A 90% AC round trip here gives 91.07 kWh in and 81.97 kWh out for a full window.

The synthetic cell model assumes identical temperatures and equal sharing. It excludes mismatch, protection limits and converter dynamics. These results do not specify physical equipment ratings.
