# EnergyStorageLab

**Does doubling the discharge current quadruple the energy lost to heat?** Trace charge through a Li-ion cell, compare cooling and pack layouts, then schedule storage and flexible loads in a solar microgrid.

[Open the lab](https://7iinny.github.io/EnergyStorageLab/?lang=en#cell) · [Offline HTML](https://github.com/7iinny/EnergyStorageLab/releases/latest/download/EnergyStorageLab.html) · [Study pack](https://github.com/7iinny/EnergyStorageLab/releases/latest/download/EnergyStorageLab-study.zip) · [Python notebook](examples/cell_experiment.ipynb) · [Lab record](docs/lab-notes.md) · [简体中文](README.md)

[![Interactive Li-ion cell section, terminal voltage and energy balance](docs/images/cell-en.png)](https://7iinny.github.io/EnergyStorageLab/?lang=en#cell)

## A first experiment

Start with a 3 Ah cell and 50 mΩ resistance. Discharge from 90% to 10% state of charge (SOC). Below the chart, choose **Save as A → Try 2C** to compare both runs. Then choose **Power** above the chart and drag the time slider to see energy accumulate under the curve.

| Rate | Current | Duration | Heat generation | Energy loss | Energy delivered |
| ---- | ------: | -------: | --------------: | ----------: | ---------------: |
| 1C   |     3 A |   48 min |          0.45 W |     0.36 Wh |          8.28 Wh |
| 2C   |     6 A |   24 min |          1.80 W |     0.72 Wh |          7.92 Wh |

Joule heating scales with **I²R**. Double the current and it quadruples, but the same 2.4 Ah takes half the time. This **doubles the energy loss**. Compare equal 24-minute spans and the loss quadruples. [Derivation and counterexample](docs/cell.md#english-quick-run)

Choose **Export record** and write your prediction, calculations, errors and conclusions in Markdown. Cell, heat and pack each hold one reference run until you reload the page.

## Explore six experiments

| Experiment                                                                | Question                                                     | Method                                                                     |
| ------------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------- |
| [Cell](https://7iinny.github.io/EnergyStorageLab/?lang=en#cell)           | Why does the terminal voltage change with current direction? | [Coulomb counting and resistance](docs/cell.md)                            |
| [Heat](https://7iinny.github.io/EnergyStorageLab/?lang=en#thermal)        | Where does 1,296 J of heat go?                               | [Lumped energy balance and Euler error](docs/thermal.md)                   |
| [Pack](https://7iinny.github.io/EnergyStorageLab/?lang=en#pack)           | What changes between 100S100P and 200S50P?                   | [Series and parallel scaling](docs/pack.md#english-quick-run)              |
| [Microgrid](https://7iinny.github.io/EnergyStorageLab/?lang=en#lab)       | Where does each kWh go?                                      | [Hourly balances and six exercises](docs/experiments.md#english-quick-run) |
| [Compare](https://7iinny.github.io/EnergyStorageLab/?lang=en#compare)     | Which constraint binds first?                                | Four policies and 49 battery sizes                                         |
| [WattShift](https://7iinny.github.io/EnergyStorageLab/?lang=en#wattshift) | Can storage change the cheapest start time?                  | Compare fixed and flexible starts                                          |

The default 100S100P pack has a 108 kWh reference rating. The 10–90% window contains 86.4 kWh ideally and delivers 82.8 kWh at the DC terminals at 1C. **Use in grid** transfers only the rating and SOC window. The AC power limit, efficiency and wear remain independent. Reset microgrid parameters before reproducing the original park example.

In [Pack](https://7iinny.github.io/EnergyStorageLab/?lang=en#pack), select **Send to PackReplay** to [check a schedule against unequal groups](https://7iinny.github.io/PackReplay/?lang=en). The design also travels as a pack CSV. DC efficiency is recorded separately from the AC assumptions used for dispatch. [Three-app walkthrough](https://github.com/7iinny/PackReplay/blob/main/docs/interop.md)

## Microgrid sizing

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

Choose **Send to WattShift** in the [single-job lab](https://7iinny.github.io/EnergyStorageLab/?lang=en#wattshift). Confirm in the [WattShift app](https://7iinny.github.io/WattShift/) to schedule multiple jobs or explore emissions. Send one job or a schedule replay back for review before applying. Offline users can [exchange v1 JSON files](docs/data.md#wattshift).

Add a 65 kW rendering job that runs for four consecutive hours between 08:00 and 22:00. WattShift enumerates all 11 start times and solves dispatch afresh for each one.

| Option                | Runtime     | Daily cost including base load |
| --------------------- | ----------- | -----------------------------: |
| Immediate, no storage | 08:00–12:00 |                      ¥1,224.31 |
| Shift only            | 11:00–15:00 |                      ¥1,090.07 |
| Battery only          | 08:00–12:00 |                        ¥946.09 |
| Joint optimum         | 11:00–15:00 |                    **¥918.51** |

The combined saving is **¥305.80**. Both approaches can use the same midday solar surplus, so adding the standalone savings would double-count part of the benefit. Try moving the deadline to 14:00.

Restore the deadline to **22:00**. Keep the 08:00 earliest start, 4 h duration and 65 kW power. In the **Residential** preset, the best start moves from 11:00 to 10:00 with storage. Holding the start at 11:00 gives ¥176.89 in savings. Re-optimizing both cases gives ¥183.36. The start-time CSV keeps up to nine decimal places.

## Check feeder loading

On the [Microgrid](https://7iinny.github.io/EnergyStorageLab/?lang=en#lab) page choose a policy, then **Export experiment → Send to FeederScope**. The single-job page sends the selected plan with its scheduled job included in total demand. Compare sends the cost-optimal dispatch.

For offline exchange, export **Results CSV** from Microgrid or the single-job page and preview it in [FeederScope](https://7iinny.github.io/FeederScope/?lang=en). The four-column site template and the profile JSON contain inputs only. They replay base load and PV with idle storage. Profile scales apply once.

## Bring your own data

For the cell, use **Export CSV** and check all 101 samples with the Python 3.9+ standard library. Run from the repository root and supply the actual download path.

```sh
python examples/cell_lab.py EnergyStorageLab-cell.csv
python verification/check_examples.py
```

The first command checks your download. The second runs built-in examples and checks error messages. To use the [notebook](examples/cell_experiment.ipynb), keep the CSV and `cell_lab.py` in the notebook folder and set the filename there. With Node.js 24+ installed, `python verification/verify_cells.py` runs [120 independent test cases](verification/README.md) for the cell, heat and pack models.

For dispatch, open **Microgrid**. **Export → Lab report** produces a stand-alone two-page HTML report. Print it to PDF from a browser. **Reproducible inputs** saves a JSON profile you can restore later.

Use **Edit data** to import a [24-row CSV](examples/park.csv), paste spreadsheet rows or restore a complete JSON profile. CSV columns are hour, average load in kW, average available solar in kW and import price in CNY/kWh. Files are processed locally. When browser storage is available, the latest microgrid inputs persist on this device. Cell settings reset on reload.

- [Input and output formats](docs/data.md)
- [TypeScript interfaces](src/core/types.ts) and [engine derivation in Chinese](docs/engine.md)
- [CLI and Python examples](docs/cli.md)
- [Independent SciPy verification](verification/README.md)

## Run locally

Download `EnergyStorageLab.html` from the [release](https://github.com/7iinny/EnergyStorageLab/releases/latest) and open it in a modern browser. No server, external scripts or sign-in required. The [study pack](https://github.com/7iinny/EnergyStorageLab/releases/latest/download/EnergyStorageLab-study.zip) adds two sample CSVs, a notebook and a [walkthrough](docs/study-pack.md). Extract it before opening the lab.

Save `SHA256SUMS.txt` beside your download. To check the HTML, run `grep -F EnergyStorageLab.html SHA256SUMS.txt | sha256sum -c -` on Linux or `grep -F EnergyStorageLab.html SHA256SUMS.txt | shasum -a 256 -c -` on macOS. To check the archive, substitute `EnergyStorageLab-study.zip` for the HTML filename. This PowerShell check returns `True` for a matching file.

```powershell
$file = 'EnergyStorageLab.html'
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash
(Get-Content -LiteralPath ./SHA256SUMS.txt) -contains "$hash  $file"
```

For headless dispatch, use Node.js 24+ directly from a checkout. The CLI needs no npm packages. The optional Python example uses the standard library to invoke the same engine.

```sh
node scripts/run.mjs examples/park.csv --csv
node scripts/run.mjs examples/park.json --wattshift
node scripts/run.mjs examples/park.json --sweep --csv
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

The build produces `dist/` for static hosting and `release/EnergyStorageLab.html` for offline use. Run `python scripts/study_pack.py` after the build for the study archive and both hashes. Browser tests use Microsoft Edge by default on Windows. On other platforms run `pnpm exec playwright install chromium` first. See [Contributing](CONTRIBUTING.md).

## Model and verification

The solver represents a convex piecewise-linear value function over continuous deliverable energy. It merges marginal segments chronologically, retaining hour tags to recover a feasible schedule. There is no fixed SOC grid. The tests include tiny exhaustive cases, conservation checks, input validation, command-line round trips and browser interactions. A separate SciPy/HiGHS linear program cross-checks the optimal cost and verifies hourly accounting.

The dispatch model covers one day with 24 hourly intervals, known loads and generation, nonnegative import prices, no grid export, a single battery with constant efficiency and linear wear, and at most one uninterrupted job. It excludes capital costs, demand charges, forecast errors, thermal constraints and long-term degradation. It has no hardware control capability. All bundled scenarios are synthetic.

Cell curves and thermal parameters are synthetic and demonstrate equations only. Cell and thermal effects are not fed back into dispatch. These experiments do not establish equipment ratings or safety limits.

## Interface and licensing

[Radix Colors](https://github.com/radix-ui/colors) powers the light and dark palettes. [IBM Plex Sans](https://github.com/IBM/plex) provides Latin text and tabular figures. [D3 Shape](https://github.com/d3/d3-shape) draws the experimental curves and SOC gauge. Icons come from [Lucide](https://github.com/lucide-icons/lucide). The cell, heat, pack and grid illustrations are editable SVG components. All scripts, fonts and notices ship with the offline file.

[MIT License](LICENSE) · [Third-party notices](https://7iinny.github.io/EnergyStorageLab/NOTICE.txt)
