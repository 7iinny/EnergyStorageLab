# EnergyStorageLab

**Follow a kilowatt-hour from the solar array to a battery or a load.** Compare four dispatch policies for the same day, then schedule a flexible compute job in WattShift.

[Open simulator](https://7iinny.github.io/EnergyStorageLab/?lang=en) · [Offline HTML](https://github.com/7iinny/EnergyStorageLab/releases/latest/download/EnergyStorageLab.html) · [Lab exercises](docs/experiments.md#english-quick-run) · [简体中文](README.md)

![One industrial park at five hours of the day](docs/images/flow.webp)

## A first experiment

The default industrial park has a 240 kWh, 80 kW battery. Would an extra 80 kWh of capacity help more than an extra 28 kW of power?

Open **Compare → Sizing sensitivity → Grid scan**. On this synthetic day, more capacity saves another **¥56.29**. More power alone saves **¥0.00**. Select a cell and choose **Inspect** to see where the charge and discharge schedules differ. You can export all 49 configurations as CSV.

![The English simulator and energy flow view](docs/images/simulator-en.png)

## Reproduce the example

Run the included [industrial park profile](examples/park.json) with 90% round-trip efficiency, 10%–90% SOC limits and ¥0.12 per kWh of AC discharge wear. Each policy starts and ends at the same reserve.

| Policy      |  Daily cost | Peak grid import | PV use |
| ----------- | ----------: | ---------------: | -----: |
| No storage  |   ¥1,034.43 |           150 kW |  81.1% |
| Solar first |     ¥885.86 |           150 kW |  97.8% |
| Time of use |     ¥889.93 |           116 kW |  81.1% |
| Least cost  | **¥805.17** |           116 kW |  97.8% |

At 12:00 the park generates 184 kWh and consumes 102 kWh. The power limit allows 80 kWh to enter the battery on the AC side, leaving 2 kWh curtailed. Select **Trace energy & cost** to reconcile the ledger. A higher solar-use fraction can include larger battery losses.

Switch to **Compute cluster** to see why optimizing energy cost can increase peak demand. The optimized bill including wear falls by ¥182.90, but the maximum import rises from 185 to 221 kW.

## WattShift

Add a 65 kW rendering job that runs for four consecutive hours between 08:00 and 22:00. WattShift enumerates all 11 start times and solves dispatch afresh for each one.

| Option                | Runtime     | Daily cost including base load |
| --------------------- | ----------- | -----------------------------: |
| Immediate, no storage | 08:00–12:00 |                      ¥1,224.31 |
| Shift only            | 11:00–15:00 |                      ¥1,090.07 |
| Battery only          | 08:00–12:00 |                        ¥946.09 |
| Joint optimum         | 11:00–15:00 |                    **¥918.51** |

The combined saving is **¥305.80**. Both approaches can use the same midday solar surplus, so adding the standalone savings would double-count part of the benefit. Try moving the deadline to 14:00.

## Bring your own data

Use **Edit data** to import a [24-row CSV](examples/park.csv), paste spreadsheet rows or restore a complete JSON profile. CSV columns are hour, average load in kW, average available solar in kW and import price in CNY/kWh. Files are processed locally. When browser storage is available, the latest inputs persist on this device.

- [Input and output formats](docs/data.md)
- [TypeScript interfaces](src/core/types.ts) and [engine derivation in Chinese](docs/engine.md)
- [CLI and Python examples](docs/cli.md)
- [Independent SciPy verification](verification/README.md)

## Run locally

Download `EnergyStorageLab.html` from the [release](https://github.com/7iinny/EnergyStorageLab/releases/latest) and open it in a modern browser. No server, external scripts or sign-in required.

To verify the download, save the HTML and `SHA256SUMS.txt` from the same release to one folder. Run `sha256sum -c SHA256SUMS.txt` on Linux or `shasum -a 256 -c SHA256SUMS.txt` on macOS. This PowerShell check returns `True` for a matching file.

```powershell
(Get-FileHash -Algorithm SHA256 ./EnergyStorageLab.html).Hash -eq ((Get-Content ./SHA256SUMS.txt) -split '\s+')[0]
```

For headless dispatch, use Node.js 24+ directly from a checkout. The CLI needs no npm packages. The optional Python example uses the standard library to invoke the same engine.

```sh
node scripts/run.mjs examples/park.csv --csv
node scripts/run.mjs examples/park.json --wattshift
node examples/wattshift.mjs
python examples/analyze.py --wattshift
```

For the React / TypeScript UI, use Node.js 24 and pnpm 11.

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

The build produces `dist/` for static hosting and `release/EnergyStorageLab.html` for offline use. Browser tests use Microsoft Edge by default on Windows. On other platforms run `pnpm exec playwright install chromium` first. See [Contributing](CONTRIBUTING.md).

## Model and verification

The solver represents a convex piecewise-linear value function over continuous deliverable energy. It merges marginal segments chronologically, retaining hour tags to recover a feasible schedule. There is no fixed SOC grid. The tests include tiny exhaustive cases, conservation checks, input validation, command-line round trips and browser interactions. A separate SciPy/HiGHS linear program cross-checks the optimal cost and verifies hourly accounting.

The model covers one day with 24 hourly intervals, known loads and generation, nonnegative import prices, no grid export, a single battery with constant efficiency and linear wear, and at most one uninterrupted job. It excludes capital costs, demand charges, forecast errors, thermal constraints and long-term degradation. It has no hardware control capability. All bundled scenarios are synthetic.

[MIT License](LICENSE)
