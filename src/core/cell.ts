/** Classroom cell model. Parameter ranges describe this example only. */
export interface CellInput {
  direction: 'charge' | 'discharge'
  capacityAh: number
  cRate: number
  resistanceMohm: number
}

export interface CellPoint {
  minutes: number
  soc: number
  ocvV: number
  terminalV: number
  lossW: number
  /** Positive for power delivered by the cell, negative for power absorbed. */
  terminalW: number
  movedAh: number
  terminalWh: number
  lossWh: number
}

export interface CellRun {
  /** Discharge is positive. Cumulative charge and energy are magnitudes. */
  currentA: number
  durationMin: number
  movedAh: number
  idealWh: number
  terminalWh: number
  lossWh: number
  /** One-way energy efficiency in the selected direction. */
  efficiency: number
  points: CellPoint[]
}

export const defaultCell: CellInput = {
  direction: 'discharge',
  capacityAh: 3,
  cRate: 1,
  resistanceMohm: 50,
}

function validateCell(input: CellInput): void {
  if (input?.direction !== 'charge' && input?.direction !== 'discharge') {
    throw new RangeError('direction must be charge or discharge')
  }
  for (const [key, min, max] of [
    ['capacityAh', 1, 5],
    ['cRate', 0.1, 2],
    ['resistanceMohm', 0, 80],
  ] as const) {
    const value = input[key]
    if (!Number.isFinite(value) || value < min || value > max) {
      throw new RangeError(`${key} must be between ${min} and ${max}`)
    }
  }
}

// Synthetic affine open-circuit curve on 10–90% SOC. No measured cell data.
function ocv(soc: number): number {
  return 3.1 + soc
}

/**
 * One constant-current pass with unity coulombic efficiency and fixed resistance.
 * Each point evaluates a closed-form integral. The sampling grid only sets
 * display resolution. Endpoints describe the cell under the applied current.
 */
export function runCell(input: CellInput): CellRun {
  validateCell(input)
  const { direction, capacityAh, cRate, resistanceMohm } = input
  const discharge = direction === 'discharge'
  const sign = discharge ? 1 : -1
  const startSoc = discharge ? 0.9 : 0.1
  const endSoc = discharge ? 0.1 : 0.9
  const span = Math.abs(endSoc - startSoc)
  const currentA = sign * cRate * capacityAh
  const resistanceOhm = resistanceMohm / 1000
  const lossW = currentA ** 2 * resistanceOhm
  const durationMin = (60 * span) / cRate
  const movedAh = capacityAh * span
  const idealWh = (movedAh * (ocv(startSoc) + ocv(endSoc))) / 2

  const points = Array.from({ length: 101 }, (_, index): CellPoint => {
    const fraction = index / 100
    const minutes = durationMin * fraction
    const soc = index === 100 ? endSoc : startSoc - sign * span * fraction
    const ocvV = ocv(soc)
    const terminalV = ocvV - currentA * resistanceOhm
    const chargeAh = movedAh * fraction
    // OCV is linear in time, so its endpoint mean is the exact interval mean.
    const idealToHereWh = (chargeAh * (ocv(startSoc) + ocvV)) / 2
    const lossWh = (lossW * minutes) / 60
    return {
      minutes,
      soc,
      ocvV,
      terminalV,
      lossW,
      terminalW: currentA * terminalV,
      movedAh: chargeAh,
      terminalWh: idealToHereWh - sign * lossWh,
      lossWh,
    }
  })
  const { terminalWh, lossWh } = points[100]
  const efficiency = discharge ? terminalWh / idealWh : idealWh / terminalWh
  return { currentA, durationMin, movedAh, idealWh, terminalWh, lossWh, efficiency, points }
}
