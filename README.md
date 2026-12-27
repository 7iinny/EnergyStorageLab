# EnergyStorageLab

**把放电电流加倍，电池产生的热量会变成四倍吗？** 先做一次恒流实验，再追踪同一组电芯组成电池包、接入光储微网后，功率、能量和成本怎样变化。

[打开实验室](https://7iinny.github.io/EnergyStorageLab/#cell) · [下载离线版](https://github.com/7iinny/EnergyStorageLab/releases/latest/download/EnergyStorageLab.html) · [课堂实验包](https://github.com/7iinny/EnergyStorageLab/releases/latest/download/EnergyStorageLab-study.zip) · [Python 笔记本](examples/cell_experiment.ipynb) · [实验记录模板](docs/lab-notes.md) · [English](README.en.md)

[![锂离子电池充放电实验。电芯剖面、端电压曲线与全程能量收支](docs/images/cell.png)](https://7iinny.github.io/EnergyStorageLab/#cell)

## 从一个可以手算的实验开始

打开电芯实验，点 **重置**。保持 3 Ah、50 mΩ，从 90% 放到 10%。在曲线下方点 **记录为 A → 试试 2C**，对照全程结果。再选曲线右上角的 **功率**，拖动进度条观察阴影面积与端口能量的关系。

| 倍率 | 电流 | 放电时长 | 发热功率 | 累计损耗 | 端口输出 |
| ---- | ---: | -------: | -------: | -------: | -------: |
| 1C   |  3 A |  48 分钟 |   0.45 W |  0.36 Wh |  8.28 Wh |
| 2C   |  6 A |  24 分钟 |   1.80 W |  0.72 Wh |  7.92 Wh |

电流翻倍，发热功率按 **I²R** 变为四倍。转移同样的 2.4 Ah 只用一半时间，所以累计损耗为原来的**两倍**。若改为比较相同的前 24 分钟，结果又会变成四倍。[查看推导与反例](docs/cell.md)

**留下可复算的记录**　点 **导出记录**，在 Markdown 里补上预测、推导、误差与结论。电芯、温升和电池包可以各记一组 A，切换实验时保留，刷新后清除。

## 六个实验，逐步改变研究尺度

| 打开实验                                                          | 要回答的问题                                           | 方法与记录                                        |
| ----------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------- |
| [电芯充放电](https://7iinny.github.io/EnergyStorageLab/#cell)     | 电子和锂离子分别走哪条路？为什么充放电端压不同？       | [安时积分、压降与能量守恒](docs/cell.md)          |
| [电芯温升](https://7iinny.github.io/EnergyStorageLab/#thermal)    | 同样输入 1,296 J，绝热和向外散热时的温升差多少？       | [集总热平衡、解析解和欧拉法误差](docs/thermal.md) |
| [串并联电池包](https://7iinny.github.io/EnergyStorageLab/#pack)   | 相同的 10,000 节电芯，改成 200 串 50 并会改变哪些量？  | [对照两种接法，区分直流和交流效率](docs/pack.md)  |
| [微网调度](https://7iinny.github.io/EnergyStorageLab/#lab)        | 光伏、电网和电池每一小时分别供了多少电？               | [逐时核账与六个微网练习](docs/experiments.md)     |
| [策略对比](https://7iinny.github.io/EnergyStorageLab/#compare)    | 增加容量和提高功率哪个更值得？                         | [四种策略与 49 组配置](docs/engine.md)            |
| [WattShift](https://7iinny.github.io/EnergyStorageLab/#wattshift) | 在相同截止时间内，电池会改变渲染任务的最优开工时刻吗？ | [固定开工与重新排程](docs/cli.md)                 |

**电芯到微网的边界**　默认 100 串 100 并的整包参考容量是 108 kWh。10%–90% 窗口内，理想能量 86.4 kWh，1C 放电的直流输出 82.8 kWh。点 **带入微网** 只传参考容量与电量范围。交流侧效率、功率上限和折旧仍需单独设定。下文的园区示例用微网自己的默认值，若带入过电池包，请先在微网实验参数中重置。

<details>
<summary>查看温升和电池包界面</summary>

![相同的发热功率下对照绝热、散热和欧拉近似](docs/images/thermal.png)

![电池包串并联与容量、效率](docs/images/pack.png)

</details>

## 微网实验 · 容量还是功率

园区装了 240 kWh、80 kW 的电池。多买 80 kWh 容量和多配 28 kW 功率，哪一项能让这一天的运行成本降得更多？

打开 **策略对比 → 储能配置敏感性 → 联合扫描**。用默认数据，单独增加容量可再省 **56.29 元**，只增加功率则多省 **0.00 元**。挑选任意一格，点“在实验室查看”，回放它的充放电时间和电量变化。

![49 组容量与功率配置的日节省额](docs/images/sizing.png)

示例使用合成的单日曲线，金额为人民币，已计充放电损耗和放电折旧。未计投资、需量电费和预测误差，不能直接用来判断设备回收期。

## 从结果追到每一个小时

![储能调度实验室界面](docs/images/simulator.png)

- **微网调度**　切换工商业园区、校园微电网、算力中心和居民社区。拖动时间轴或点击曲线，查看光伏、电网、电池和负荷之间的能量流。点“查看本小时能量收支”可逐项复算。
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

在[单任务实验](https://7iinny.github.io/EnergyStorageLab/#wattshift)点 **发送到 WattShift**，到[独立工作台](https://7iinny.github.io/WattShift/)确认后，再添加任务、比较碳排。也可以把选定任务或整组排程送回实验室，先预览再决定是否应用。离线版可用 [v1 JSON 交接](docs/data.md#wattshift)。

在[电池包页](https://7iinny.github.io/EnergyStorageLab/#pack)的“容量与效率”里选 **发送到 PackReplay**，检查各串联组容量不同时，哪些小时的计划会被截断。离线可将本页 CSV 导入 [PackReplay](https://7iinny.github.io/PackReplay/)。[三站操作说明](https://github.com/7iinny/PackReplay/blob/main/docs/interop.md)

一项 65 kW 的渲染任务需要连续执行 4 小时，允许在 08:00 至 22:00 之间完成。WattShift 枚举 11 个可行的整点开工时间，每次都重新计算全天最优调度。

| 方案             | 执行时间    | 全天成本（含原负荷） |
| ---------------- | ----------- | -------------------: |
| 立即执行，无储能 | 08:00–12:00 |          1,224.31 元 |
| 仅任务移时       | 11:00–15:00 |          1,090.07 元 |
| 仅储能调度       | 08:00–12:00 |            946.09 元 |
| 联合优化         | 11:00–15:00 |        **918.51 元** |

两种手段都会利用午间余光，不能把单独节省额相加。这里的联合节省为 **305.80 元**。把截止时间提前到 14:00，再观察成本如何变化。

![WattShift 排程和逐时负荷](docs/images/wattshift.png)

把 **交付截止** 改回 **22:00**，保留 08:00 起、4 h、65 kW 的任务，再切换到 **居民社区** 查看开工扫描。无储能时最低成本在 11:00，加储能后提前到 10:00。固定 11:00 只比较有无电池，节省 176.89 元。允许重新选时，节省 183.36 元。差值用原始成本计算。开工扫描 CSV 最多保留 9 位小数，便于复核。

## 检查配电线路

在[微网调度](https://7iinny.github.io/EnergyStorageLab/#lab)选定策略，通过 **导出实验 → 发送到 FeederScope** 检查逐时电压、电流和损耗。单任务页发送的是当前方案的总负荷，已包含排入的任务。策略对比页发送成本优化结果。

离线时在微网或单任务页导出 **计算结果 CSV**，打开 [FeederScope](https://7iinny.github.io/FeederScope/) 的 **接入数据**，预览后载入。园区四列模板和可复现实验 JSON 只有输入，按基础负荷与光伏回放，储能保持空闲。场景倍率只应用一次。

## 使用自己的数据

**电芯实验**　导出 101 个采样点，在仓库根目录用 Python 3.9 以上版本的标准库复算。可把文件名换成下载文件的完整路径。

```sh
python examples/cell_lab.py EnergyStorageLab-cell.csv
python verification/check_examples.py
```

第一条检查你的文件，第二条用内置样例验证脚本和报错提示。使用 [Jupyter 笔记本](examples/cell_experiment.ipynb) 时，把 CSV 与 `cell_lab.py` 放在笔记本旁，按说明填入文件名。温升和电池包有各自的 CSV。

安装 Node.js 24+ 后，还可以用 `python verification/verify_cells.py` [独立验算三个模型](verification/README.md)的 120 组内置算例。

**微网、策略和 WattShift**

1. 打开 **微网调度 → 编辑数据 → 下载 CSV 模板**，或使用包含电池和任务的 [JSON 示例](examples/park.json)。
2. 在“编辑数据”里导入，或从表格中粘贴 24 行。CSV 各列依次为小时、平均负荷 kW、平均光伏出力 kW、购电价 元/kWh。
3. 选择 **导出**，保存结果 CSV、可回导的 JSON 或两页 HTML 实验报告。下载的报告可离线阅读，按 Ctrl+P 打印或保存 PDF。浏览器允许时，最近一次微网输入保留在本机。

[输入和输出格式](docs/data.md) · [调度算法与 API](docs/engine.md) · [命令行和 Python](docs/cli.md) · [独立数值验算](verification/README.md)

## 运行与开发

使用现代浏览器直接打开[网页版](https://7iinny.github.io/EnergyStorageLab/)，或下载 Release 里的 `EnergyStorageLab.html` 双击运行。单文件版无需启动服务。做完整练习可下载[课堂实验包](https://github.com/7iinny/EnergyStorageLab/releases/latest/download/EnergyStorageLab-study.zip)，解压后按[使用说明](docs/study-pack.md)复算两组 CSV。

如需核对下载，请把[同一发行版](https://github.com/7iinny/EnergyStorageLab/releases/latest)的 `SHA256SUMS.txt` 和要检查的文件放在一起。下面以 HTML 为例，检查实验包时将文件名改成 `EnergyStorageLab-study.zip`。在该文件夹打开 PowerShell，运行以下命令。结果为 `True` 表示文件与该版校验值一致。

```powershell
$file = 'EnergyStorageLab.html'
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash
(Get-Content -LiteralPath ./SHA256SUMS.txt) -contains "$hash  $file"
```

在 macOS 上运行 `grep -F EnergyStorageLab.html SHA256SUMS.txt | shasum -a 256 -c -`，在 Linux 上运行 `grep -F EnergyStorageLab.html SHA256SUMS.txt | sha256sum -c -`。

**命令行**只需要 Node.js 24+，无须安装前端依赖。

```sh
node scripts/run.mjs examples/park.csv --csv
node scripts/run.mjs examples/park.json --wattshift
node scripts/run.mjs examples/park.json --sweep --csv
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

构建会生成静态目录 `dist/` 和 `release/EnergyStorageLab.html`。接着运行 `python scripts/study_pack.py` 可生成课堂实验包和两项校验值。端到端测试在 Windows 默认使用 Edge；其他系统请先运行 `pnpm exec playwright install chromium`。完整步骤见[参与开发](CONTRIBUTING.md)。

## 如何判断结果可信

调度器以可放出的交流电量为状态，用凸分段线性动态规划求解连续功率。未把电量取整或划分成固定网格。无储能基准、两种启发式策略和成本最优策略都禁止上网、同时充放电和透支次日电量。

自动化测试包括小规模穷举、能量平衡、边界输入、CLI 与浏览器操作。[独立校验程序](verification/README.md)用 SciPy / HiGHS 另建线性规划，对比最优成本并逐时核对四种方案。可通过种子复现随机场景。

**微网调度的适用范围**为 24 个一小时时段，已知负荷、光伏及非负电价，单个电池、固定效率、线性放电折旧，最多一个连续定功率任务。微网未耦合温度、实时预测、设备控制或多日寿命仿真。电芯的开路电压与热参数为教学假设，不预测真实设备温度或安全边界。

## 界面与许可

界面用 [Radix Colors](https://github.com/radix-ui/colors) 设置明暗主题，[IBM Plex Sans](https://github.com/IBM/plex) 排印数字和拉丁文字，[D3 Shape](https://github.com/d3/d3-shape) 绘制交互曲线和电量表，[Lucide](https://github.com/lucide-icons/lucide) 提供图标。电芯、热流、电池包和微网是可编辑的 SVG 组件。字体、代码与许可随构建一起打包，可完全离线运行。

[MIT License](LICENSE) · [第三方许可](https://7iinny.github.io/EnergyStorageLab/NOTICE.txt)
