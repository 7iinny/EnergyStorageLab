# EnergyStorageLab · 电芯课堂实验包 / Cell study pack

**电流加倍，发热功率和累计损耗各变成几倍？** 先写下预测，再比较两次恒流放电。
**Double the current. What happens to heating power and total energy loss?** Predict both ratios before comparing the runs.

## 1. 打开实验 / Open the lab

解压整个 ZIP，在 `EnergyStorageLab` 文件夹中双击 `EnergyStorageLab.html`。点 **重置 → 记录为 A → 试试 2C**。两次都用 3 Ah、50 mΩ，从 SOC 90% 放到 10%。点 **导出记录**，写下你的解释。

Extract the whole ZIP. In the `EnergyStorageLab` folder, open `EnergyStorageLab.html` in a browser. Select **Reset → Save as A → Try 2C**. Both runs use 3 Ah and 50 mΩ over 90% to 10% SOC. Choose **Export record** and explain the result.

## 2. 核对数据 / Check the data

用表格打开两个 CSV，比较末行的 `loss_w` 和 `loss_wh`。再找两表中 `minutes = 24` 的行。换成相同时长，累计损耗的倍数变了吗？

Open both CSV files in a spreadsheet. Compare `loss_w` and `loss_wh` in the final rows, then at `minutes = 24` in both files. Does equal time give the same energy-loss ratio?

| 文件 / File   | 电流 / Current | 时长 / Time | 发热 / Heating | 损耗 / Loss | 输出 / Delivered |
| ------------- | -------------: | ----------: | -------------: | ----------: | ---------------: |
| `cell-1C.csv` |            3 A |      48 min |         0.45 W |     0.36 Wh |          8.28 Wh |
| `cell-2C.csv` |            6 A |      24 min |         1.80 W |     0.72 Wh |          7.92 Wh |

## 3. 可选复算 / Optional checks

在解压后的 `EnergyStorageLab` 文件夹打开终端，用 Python 3.9+ 标准库核对每个文件的 101 个采样点。
Open a terminal in the extracted `EnergyStorageLab` folder. Python 3.9+ checks all 101 samples in each file using only the standard library.

```sh
python cell_lab.py cell-1C.csv
python cell_lab.py cell-2C.csv
```

已有 Jupyter 时，从同一文件夹打开 `cell_experiment.ipynb`，填入预测 `guess`，选择 **Run All**。留空 `csv_name` 会使用内置 1C 样例。改成 `csv_name = "cell-2C.csv"` 可读入第二组数据。也可把网页导出的电芯 CSV 放在笔记本旁并填入实际文件名。

With Jupyter available, open `cell_experiment.ipynb` in the same folder, set `guess` and choose **Run All**. An empty `csv_name` uses the built-in 1C example. Set `csv_name = "cell-2C.csv"` for the second run, or put your own cell CSV beside the notebook and use its filename.

[电芯原理与手算](cell.md)可离线阅读，文献原文需联网。 / Read the [cell model and worked examples](cell.md) offline. External references require internet access.

合成教学模型，仅供计算比较。 / Synthetic teaching model for numerical comparisons only.
