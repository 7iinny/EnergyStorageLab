import { runCell } from './cell.ts'
import type { CellInput } from './cell.ts'

export interface PackPoint {
  minutes: number
  soc: number
  ocvV: number
  terminalV: number
  /** Signed DC power, positive on discharge. All energies are magnitudes. */
  terminalKW: number
  lossKW: number
  terminalKWh: number
  lossKWh: number
}

export interface PackRun {
  series: number
  parallel: number
  cells: number
  referenceV: number
  capacityAh: number
  /** Full reference rating at 3.6 V per cell, before applying the SOC window. */
  capacityKWh: number
  currentA: number
  resistanceOhm: number
  durationMin: number
  idealKWh: number
  terminalKWh: number
  lossKWh: number
  /** One-way efficiency for the selected direction. */
  efficiency: number
  /** DC energy in and out over matched 10–90% SOC passes at the same C-rate. */
  chargeKWh: number
  dischargeKWh: number
  roundTripEfficiency: number
  points: PackPoint[]
}

/**
 * Identical balanced cells with equal branch currents and ideal interconnects.
 * Pack quantities stop at the DC terminals. The grid model's AC power limit,
 * conversion efficiency and wear assumptions are specified independently.
 */
export function runPack(input: CellInput, series = 100, parallel = 100): PackRun {
  if (!Number.isInteger(series) || series < 1 || series > 400) {
    throw new RangeError('series must be an integer from 1 to 400')
  }
  if (!Number.isInteger(parallel) || parallel < 1 || parallel > 2000) {
    throw new RangeError('parallel must be an integer from 1 to 2000')
  }
  const cell = runCell(input)
  const cells = series * parallel
  const referenceV = 3.6 * series
  const capacityAh = input.capacityAh * parallel
  const scale = cells / 1000 // W to kW, Wh to kWh across all cells.

  // At fixed |I| and R both passes dissipate the same I²R energy.
  const chargeKWh = (cell.idealWh + cell.lossWh) * scale
  const dischargeKWh = (cell.idealWh - cell.lossWh) * scale
  return {
    series,
    parallel,
    cells,
    referenceV,
    capacityAh,
    capacityKWh: (referenceV * capacityAh) / 1000,
    currentA: cell.currentA * parallel,
    resistanceOhm: (input.resistanceMohm * series) / (1000 * parallel),
    durationMin: cell.durationMin,
    idealKWh: cell.idealWh * scale,
    terminalKWh: cell.terminalWh * scale,
    lossKWh: cell.lossWh * scale,
    efficiency: cell.efficiency,
    chargeKWh,
    dischargeKWh,
    roundTripEfficiency: dischargeKWh / chargeKWh,
    points: cell.points.map((point) => ({
      minutes: point.minutes,
      soc: point.soc,
      ocvV: point.ocvV * series,
      terminalV: point.terminalV * series,
      terminalKW: point.terminalW * scale,
      lossKW: point.lossW * scale,
      terminalKWh: point.terminalWh * scale,
      lossKWh: point.lossWh * scale,
    })),
  }
}
