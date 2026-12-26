# Contributing · 参与开发

For a surprising result, start with the smallest **synthetic** day that reproduces it. Include the app version, strategy, task window if relevant, expected behavior and actual numbers. Remove private meter records and identifying details before sharing a file.

报告计算异常时，请优先用可复现问题的合成数据，附上版本、策略、任务窗口、预期与实际读数。提交前检查文件中是否含真实场站或个人信息。

## Local checks

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm test:e2e
```

Node 24 and pnpm 11 are required for the full build. Browser tests default to Microsoft Edge on Windows and Playwright Chromium elsewhere. Use `pnpm exec playwright install chromium` when needed. Set `BROWSER_CHANNEL=chromium` to choose the bundled Chromium channel explicitly.

- Keep physics and optimization in **src/core** with no DOM or package dependencies. Add analytical cases for boundary behavior. Check energy balance hour by hour and ensure identical initial and terminal reserves.
- Run the [independent SciPy comparison](verification/README.md) for changes to dispatch or battery accounting. Include the random seed for any failure.
- For cell, pack or heat changes, run `python verification/verify_cells.py` and include an example with units. State whether the comparison fixes elapsed time, SOC or total charge.
- Keep English and Chinese strings together. Check 320 px and desktop widths. Include keyboard and reduced-motion behavior for new interactions.
- Use the existing Prettier configuration. Refresh static screenshots with `pnpm screenshots` after a production build if the relevant UI changes.

核心算法保持无界面依赖。改变调度逻辑时请同时增加手算用例，核对逐时平衡和首尾电量，并运行独立线性规划验算。界面改动请兼顾中英文、键盘、移动端和减少动态效果设置。
