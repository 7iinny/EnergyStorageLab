import type { Scenario } from './types.ts'
import { simulate } from './engine.ts'

/** All cells use identical inputs except the two nameplate ratings. */
export function scanSizes(scenario: Scenario, capacities: number[], powers: number[]) {
  const base = simulate(scenario, 'baseline').summary.cost
  if (!capacities.length || !powers.length) throw new RangeError('Both axes must contain ratings')
  const grid = powers.map((power) =>
    capacities.map((capacity) => {
      const { cost, peak, cycles, curtailed } = simulate(
        { ...scenario, battery: { ...scenario.battery, capacity, power } },
        'optimal',
      ).summary
      return { power, capacity, cost, savings: base - cost, peak, cycles, curtailed }
    }),
  )
  return { base, grid }
}

/** Include zero and the exact current rating. Fall back to useful axes for a zero-size site. */
export function ratings(current: number, max: number, fallback: number) {
  const step = Math.max(1, Math.min(Math.floor(max / 6), Math.ceil((current || fallback) / 3)))
  const axis = new Set(Array.from({ length: 7 }, (_, i) => i * step))
  if (current > 0 && !axis.has(current)) {
    axis.delete(Math.max(1, Math.min(6, Math.round(current / step))) * step)
    axis.add(current)
  }
  return [...axis].sort((a, b) => a - b)
}
