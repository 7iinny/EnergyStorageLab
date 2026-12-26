// A thin JSON bridge. All optimization and validation logic lives in verify.py.
import { readFileSync } from 'node:fs'
import { compare } from '../src/core/engine.ts'
import { effective, preset } from '../src/lab.ts'

const requests = JSON.parse(readFileSync(0, 'utf8'))
const responses = requests.map((request) => {
  try {
    const scenario = typeof request === 'number' ? effective(preset(request)) : request
    return { scenario, simulations: compare(structuredClone(scenario)) }
  } catch (error) {
    return { error: error.message }
  }
})
process.stdout.write(JSON.stringify(responses))
