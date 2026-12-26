# EnergyStorageLab

**把一座光储微电网放进浏览器，逐小时追踪每一度电。** 调整电池、负荷和电价，比较四种调度策略，再让 WattShift 为可延后的算力任务选择开工时间。

[打开实验室](https://7iinny.github.io/EnergyStorageLab/) · [下载单文件离线版](https://github.com/7iinny/EnergyStorageLab/releases/latest/download/EnergyStorageLab.html) · [六个动手实验](docs/experiments.md) · [English](README.en.md)

![同一园区在五个时段的光伏、储能、电网与负荷流向](docs/images/flow.webp)

## 先试一个问题

园区装了 240 kWh、80 kW 的电池。多买 80 kWh 容量和多配 28 kW 功率，哪一项能让这一天的运行成本降得更多？

打开 **策略对比 → 储能配置敏感性 → 联合扫描**。用默认数据，单独增加容量可再省 **56.29 元**，只增加功率则多省 **0.00 元**。挑选任意一格，点“在实验室查看”，回放它的充放电时间和电量变化。

![49 组容量与功率配置的日节省额](docs/images/sizing.png)

示例使用合成的单日曲线，金额为人民币，已计充放电损耗和放电折旧。未计投资、需量电费和预测误差，不能直接用来判断设备回收期。

## 从结果追到每一个小时

![储能调度实验室界面](docs/images/simulator.png)

- **调度实验室**　切换工商业园区、校园微电网、算力中心和居民社区。拖动时间轴或点击曲线，查看光伏、电网、电池和负荷之间的能量流。点“查看本小时能量收支”可逐项复算。
- **策略对比**　四种策略共用输入和电池首尾电量。比较成本、峰值、光伏利用率与循环次数。点击图例可以隐藏曲线，联合扫描可导出 49 组结果。
- **WattShift**　在原负荷上加入一个需要连续运行的任务。对比立即执行、仅移时、仅用储能、联合优化四种方案。每种方案完成相同工作量。

默认园区的一天，240 kWh / 80 kW，往返效率 90%，SOC 10%–90%，每放出 1 kWh 计 0.12 元折旧。

| 策略     |      全天成本 | 购电峰值 | 光伏利用率 |
| -------- | ------------: | -------: | ---------: |
| 无储能   |   1,034.43 元 |   150 kW |      81.1% |
| 光伏自用 |     885.86 元 |   150 kW |      97.8% |
| 峰谷套利 |     889.93 元 |   116 kW |      81.1% |
| 成本最优 | **805.17 元** |   116 kW |      97.8% |

换成算力中心，成本最优策略反而让购电峰值从 185 上升到 221 kW。把时间轴移到 01:00，就能看到低价充电和原负荷叠加的效果。[实验教程](docs/experiments.md)还给出了高折旧、效率变化和交付期限等可复现案例。

## WattShift 能省多少

一项 65 kW 的渲染任务需要连续执行 4 小时，允许在 08:00 至 22:00 之间完成。WattShift 枚举 11 个可行的整点开工时间，每次都重新计算全天最优调度。

| 方案             | 执行时间    | 全天成本（含原负荷） |
| ---------------- | ----------- | -------------------: |
| 立即执行，无储能 | 08:00–12:00 |          1,224.31 元 |
| 仅任务移时       | 11:00–15:00 |          1,090.07 元 |
| 仅储能调度       | 08:00–12:00 |            946.09 元 |
| 联合优化         | 11:00–15:00 |        **918.51 元** |

两种手段都会利用午间余光，不能把单独节省额相加。这里的联合节省为 **305.80 元**。把截止时间提前到 14:00，再观察成本如何变化。

![WattShift 排程和逐时负荷](docs/images/wattshift.png)

## 使用自己的数据

1. 下载 [CSV 模板](examples/park.csv)，或使用包含电池和任务的 [JSON 示例](examples/park.json)。
2. 在“编辑数据”里导入，或从表格中粘贴 24 行。CSV 各列依次为小时、平均负荷 kW、平均光伏出力 kW、购电价 元/kWh。
3. 选择“导出”，保存结果 CSV 或可复现实验 JSON。文件在浏览器本地解析。浏览器允许时，最近一次输入会保留在本机。

[输入和输出格式](docs/data.md) · [调度算法与 API](docs/engine.md) · [命令行和 Python](docs/cli.md) · [独立数值验算](verification/README.md)

## 运行与开发

使用现代浏览器直接打开[网页版](https://7iinny.github.io/EnergyStorageLab/)，或下载 Release 里的 `EnergyStorageLab.html` 双击运行。单文件版无需启动服务。

如需核对离线文件，请把同一发行版的 `EnergyStorageLab.html` 和 `SHA256SUMS.txt` 下载到同一文件夹。在该文件夹打开 PowerShell，运行以下命令。结果为 `True` 表示文件与该版校验值一致。

```powershell
(Get-FileHash -Algorithm SHA256 ./EnergyStorageLab.html).Hash -eq ((Get-Content ./SHA256SUMS.txt) -split '\s+')[0]
```

在 macOS 上运行 `shasum -a 256 -c SHA256SUMS.txt`，在 Linux 上运行 `sha256sum -c SHA256SUMS.txt`。

**命令行**只需要 Node.js 24+，无须安装前端依赖。

```sh
node scripts/run.mjs examples/park.csv --csv
node scripts/run.mjs examples/park.json --wattshift
node examples/wattshift.mjs
```

使用 Python 3 标准库和 Node.js 进行批量参数扫描。

```sh
python examples/analyze.py --wattshift
```

**开发界面**使用 React、TypeScript 和 Vite。准备 Node.js 24 与 pnpm 11。

```sh
git clone https://github.com/7iinny/EnergyStorageLab.git
cd EnergyStorageLab
pnpm install --frozen-lockfile
pnpm dev
```

```sh
pnpm test
pnpm build
pnpm test:e2e
```

构建会生成静态目录 `dist/` 和 `release/EnergyStorageLab.html`。端到端测试在 Windows 默认使用 Edge；其他系统请先运行 `pnpm exec playwright install chromium`。完整步骤见[参与开发](CONTRIBUTING.md)。

## 如何判断结果可信

调度器以可放出的交流电量为状态，用凸分段线性动态规划求解连续功率。未把电量取整或划分成固定网格。无储能基准、两种启发式策略和成本最优策略都禁止上网、同时充放电和透支次日电量。

自动化测试包括小规模穷举、能量平衡、边界输入、CLI 与浏览器操作。[独立校验程序](verification/README.md)用 SciPy / HiGHS 另建线性规划，对比最优成本并逐时核对四种方案。可通过种子复现随机场景。

**适用范围**为 24 个一小时时段，已知负荷、光伏及非负电价，单个电池、固定效率、线性放电折旧，最多一个连续定功率任务。模型不包含实时预测、热管理、设备控制和多日寿命仿真。

[MIT License](LICENSE)
