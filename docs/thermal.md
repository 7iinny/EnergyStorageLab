# 相同欧姆热，散热会改变什么？ · Same heat, different cooling

[打开温升实验](https://7iinny.github.io/EnergyStorageLab/#thermal) · [Open heat lab](https://7iinny.github.io/EnergyStorageLab/?lang=en#thermal)

先点 **重置**，确认是 3 Ah、1C、50 mΩ 恒流放电。保持[单电芯](../src/core/cell.ts)参数不变，只改热导 G。默认过程持续 48 分钟，内阻始终以 0.45 W 发热。G 越大，传给环境的热量越多，留在电芯内的能量越少。

Choose **Reset** and check for 3 Ah, 1C, 50 mΩ and discharge. Vary thermal conductance G while holding the electrical run fixed. The default cell generates 0.45 W for 48 minutes. Higher conductance transfers more heat to the surroundings and leaves less energy in the cell.

| 热导 G / Conductance (W/K) | 末端温升 / Final rise (K) | 储热 / Stored (J) | 散热 / Released (J) |
| -------------------------: | ------------------------: | ----------------: | ------------------: |
|                          0 |                    25.920 |           1296.00 |                0.00 |
|                       0.05 |                     8.495 |            424.74 |              871.26 |
|                       0.10 |                     4.486 |            224.29 |             1071.71 |

## 从功率到温升 · From watts to kelvins

把电芯看作温度均匀的热容，初温等于恒定的环境温度。令 θ 为相对环境的温升，t 以秒计。热容 C = 50 J/K，G 在 0–0.1 W/K 内取值，均为教学假设。[集总热模型，式 (9.9)](https://pangea.stanford.edu/ERE/pdf/OnoriPDF/Books/2.pdf#page=11)

The cell is one thermal mass initially at ambient temperature. θ is the rise above that fixed ambient, with t in seconds. The heat capacity C and conductance range are synthetic examples.

```text
P = I²R                  θ(0) = 0
C dθ/dt = P − Gθ
G > 0    θ(t) = (P/G) [1 − exp(−Gt/C)]
G = 0    θ(t) = Pt/C

Pt = Cθ(t) + ∫₀ᵗ Gθ(s) ds
0.45 W × 2880 s = 424.74 J + 871.26 J = 1296 J    (G = 0.05 W/K)
```

最后两行核对的是累计能量。散热功率 Gθ 随时间变化，不能把末值乘以总时长。[单元测试](../tests/thermal.test.mjs)另用辛普森积分核对散热量。

The last two lines check the energy balance. Heat flow Gθ varies over time. The tests independently integrate it using Simpson’s rule.

## 解析解和显式欧拉 · Exact solution and forward Euler

[模型](../src/core/thermal.ts)用 100 个等长时间步，含起点共 101 个采样点。每步用步初温升计算散热功率。[显式欧拉法，式 (6)](https://web.mit.edu/10.001/Web/Course_Notes/Differential_Equations_Notes/node3.html)

```text
h = durationMin × 60 / 100
θₙ₊₁ = θₙ + h (P − Gθₙ) / C
errorK = |θₙ − θ(nh)|
```

默认 G = 0.05 W/K，步长 28.8 s。末端解析值 8.4948 K，欧拉值 8.5157 K，绝对误差 0.0209 K。绝热时斜率恒定，欧拉法恰好给出解析值。

With 100 equal steps of 28.8 s, forward Euler uses the heat flow at the start of each step. At the default G, its final rise of 8.5157 K exceeds the exact 8.4948 K by 0.0209 K. With no heat transfer, the slope is constant and Euler is exact.

**适用范围**　仅计欧姆热，温升不反馈到电阻、容量或电压。参数固定，忽略内部温差、其他热源和相变。特别是大温升结果，只用于观察方程趋势，不能据此预测真实温度或判断安全性。

**Limits**　Only ohmic heat is included. Temperature does not affect resistance, capacity or voltage. The constant-parameter model omits spatial gradients, other heat sources and phase changes. Large rises illustrate the equation’s behavior. The model cannot predict real cell temperatures or establish safety.
