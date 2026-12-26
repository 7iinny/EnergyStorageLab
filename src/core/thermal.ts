import { runCell } from './cell.ts'
import type { CellInput } from './cell.ts'

export interface ThermalPoint {
  minutes: number
  riseK: number
  adiabaticK: number
  eulerK: number
  /** Absolute error of forward Euler against the analytical temperature rise. */
  errorK: number
  inputJ: number
  storedJ: number
  releasedJ: number
}

export interface ThermalRun extends Omit<ThermalPoint, 'minutes'> {
  heatCapacityJK: number
  conductanceWK: number
  heatW: number
  durationMin: number
  points: ThermalPoint[]
}

/**
 * Single thermal mass, initially at constant ambient temperature.
 * The cell supplies constant Joule heat. Temperature never feeds back into
 * its electrical model. All thermal parameters are classroom assumptions.
 */
export function runThermal(input: CellInput, conductanceWK = 0.05): ThermalRun {
  if (!Number.isFinite(conductanceWK) || conductanceWK < 0 || conductanceWK > 0.1) {
    throw new RangeError('conductanceWK must be between 0 and 0.1 W/K')
  }
  const cell = runCell(input)
  const heatCapacityJK = 50
  const heatW = cell.points[0].lossW
  const steps = cell.points.length - 1
  const stepSeconds = (cell.durationMin * 60) / steps
  let eulerK = 0

  const points = cell.points.map(({ minutes }, index): ThermalPoint => {
    const seconds = minutes * 60
    const inputJ = heatW * seconds
    const adiabaticK = inputJ / heatCapacityJK
    const x = (conductanceWK * seconds) / heatCapacityJK
    // (1 - exp(-x)) / x tends to 1 as G or t tends to zero.
    const storedJ = x === 0 ? inputJ : inputJ * (-Math.expm1(-x) / x)
    const riseK = storedJ / heatCapacityJK
    // Avoid subtracting nearly equal energies for very weak cooling.
    const releasedJ = x < 1e-4 ? inputJ * x * (1 / 2 - x / 6 + x ** 2 / 24) : inputJ - storedJ

    if (conductanceWK === 0) {
      // Constant slope: Euler is exact in the adiabatic limit.
      eulerK = adiabaticK
    } else if (index > 0) {
      eulerK += (stepSeconds * (heatW - conductanceWK * eulerK)) / heatCapacityJK
    }
    const errorK = Math.abs(eulerK - riseK)
    return { minutes, riseK, adiabaticK, eulerK, errorK, inputJ, storedJ, releasedJ }
  })
  const { minutes: durationMin, ...end } = points[steps]
  return { heatCapacityJK, conductanceWK, heatW, durationMin, ...end, points }
}
