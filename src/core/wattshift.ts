import { simulate, validateScenario } from './engine.ts'
import type { Scenario, ShiftResult, Strategy, Task } from './types.ts'

/**
 * Schedule one non-interruptible load against the total cost of the full day.
 * The end of the time window is exclusive. Equal costs keep the earliest start.
 */
export function schedule(s: Scenario, task: Task, strategy: Strategy = 'optimal'): ShiftResult {
  validateScenario(s)
  if (
    !Number.isInteger(task?.earliest) ||
    !Number.isInteger(task.deadline) ||
    !Number.isInteger(task.duration) ||
    task.earliest < 0 ||
    task.deadline > 24 ||
    task.duration < 1 ||
    task.earliest + task.duration > task.deadline
  ) {
    throw new RangeError(
      'Task requires integer hours with 0 <= earliest < earliest + duration <= deadline <= 24',
    )
  }
  if (!Number.isFinite(task.power) || task.power <= 0) {
    throw new RangeError('Task power must be finite and positive')
  }

  function candidate(start: number): ShiftResult {
    const hours = s.hours.map((hour, t) =>
      t >= start && t < start + task.duration ? { ...hour, load: hour.load + task.power } : hour,
    )
    return {
      start,
      task: { ...task },
      simulation: simulate({ hours, battery: s.battery }, strategy),
    }
  }

  let best = candidate(task.earliest)
  for (let start = task.earliest + 1; start + task.duration <= task.deadline; start++) {
    const next = candidate(start)
    const cost = best.simulation.summary.cost
    // Ignore round-off from different summation orders on equal-cost days.
    if (cost - next.simulation.summary.cost > 32 * Number.EPSILON * cost) best = next
  }
  return best
}
