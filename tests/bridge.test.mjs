import test from 'node:test'
import assert from 'node:assert/strict'
import { receiveProfile, sendProfile } from '../src/bridge.ts'
import { preset, task, validProfile, transferMode } from '../src/lab.ts'

const lab = 'https://7iinny.github.io/EnergyStorageLab/#wattshift'
const ws = 'https://7iinny.github.io/WattShift/'
const origin = new URL(lab).origin
const profile = () => ({ version: 1, lab: preset(), task: { ...task }, strategy: 'optimal' })
const en = (_, s) => s

test('the v1 profile whitelist drops private fields at every level without scaling twice', () => {
  const a = profile()
  a.lab.loadScale = 1.25
  const b = structuredClone(a)
  b.wattshift = { jobs: [{}, {}], private: 'discard' }
  b.lab.name = 'discard'
  b.lab.hours[8].id = 'discard'
  b.lab.battery.notes = 'discard'
  b.task.name = 'discard'
  assert.deepEqual(validProfile(b, en), a)
  assert.equal(transferMode(b), 'single')
  assert.equal(transferMode({ wattshift: { transfer: 'single', jobCount: 2 } }), 'single')
  assert.equal(transferMode({ wattshift: { transfer: 'replay', jobCount: 3 } }), 'replay')
  assert.equal(transferMode({ wattshift: { transfer: 'unknown' } }), null)
  assert.equal(transferMode(a), null)
  b.lab.hours[8].price += 0.2
  assert.equal(validProfile(b, en).lab.preset, 4)
})

test('invalid messages never produce an applicable profile, including sparse arrays', () => {
  for (const damage of [
    (p) => (p.version = '1'),
    (p) => (p.strategy = 'other'),
    (p) => (p.lab.pvScale = Infinity),
    (p) => (p.task.duration = 15),
    (p) => (p.task.power = -1),
    (p) => (p.lab.battery.wear = NaN),
    (p) => p.lab.hours.pop(),
    (p) => delete p.lab.hours[0],
    (p) => (p.lab.hours[4].load = -0.1),
  ]) {
    const p = profile()
    damage(p)
    assert.throws(() => validProfile(p, en))
  }
})

function tab(t, href = lab) {
  const previous = globalThis.window
  t.after(() => {
    if (previous) globalThis.window = previous
    else delete globalThis.window
  })
  const listeners = new Set()
  const sent = []
  const peer = { location: new URL(ws), postMessage: (msg, target) => sent.push({ msg, target }) }
  const timers = new Map()
  const schedule = (f, ms) => {
    timers.set(ms, f)
    return ms
  }
  globalThis.window = {
    location: new URL(href),
    opener: peer,
    open: () => peer,
    postMessage() {},
    addEventListener: (type, fn) => listeners.add(fn),
    removeEventListener: (type, fn) => listeners.delete(fn),
    setTimeout: schedule,
    setInterval: schedule,
    clearTimeout: (n) => timers.delete(n),
    clearInterval: (n) => timers.delete(n),
  }
  function emit(type, overrides = {}) {
    for (const listen of [...listeners])
      listen({
        source: peer,
        origin,
        data: {
          channel: 'EnergyStorageLab.WattShift/v1',
          from: 'wattshift',
          type,
          profile: profile(),
        },
        ...overrides,
      })
  }
  return { peer, emit, sent, timers, listeners }
}

test('sender binds a single READY and acknowledgment to the intended origin, window and project', async (t) => {
  const { peer, emit, sent, listeners, timers } = tab(t)
  const ready = sendProfile('wattshift', profile())
  emit('RECEIVED')
  emit('READY', { source: {} })
  emit('READY', { origin: 'https://example.org' })
  emit('READY', { data: { type: 'READY' } })
  peer.location = new URL('/some-other-project/', ws)
  emit('READY')
  assert.equal(sent.length, 0)
  peer.location = new URL(ws)
  emit('READY')
  emit('READY')
  assert.equal(sent.length, 1)
  assert.equal(sent[0].target, origin)
  assert.deepEqual(sent[0].msg.profile, profile())
  emit('RECEIVED')
  await ready
  assert.equal(listeners.size + timers.size, 0)
})

test('receiver survives an effect cleanup and delivers exactly once only from its opener', (t) => {
  const { peer, emit, sent, listeners, timers } = tab(t)
  const seen = []
  const listen = () => receiveProfile('lab', (p) => seen.push(p))
  listen()()
  assert.equal(listeners.size + timers.size, 0)
  const stop = listen()
  emit('PROFILE', { source: window })
  emit('PROFILE', { origin: 'null' })
  assert.equal(seen.length, 0)
  emit('PROFILE')
  emit('PROFILE')
  assert.deepEqual(seen, [profile()])
  assert.equal(sent.at(-1).msg.type, 'RECEIVED')
  assert.ok(sent.every((x) => x.target === origin))
  assert.equal(listeners.size + timers.size, 0)
  stop()
  peer.location = new URL('/unrelated/', ws)
  listen()
  assert.equal(listeners.size + timers.size, 0)
})

test('offline, unsupported, blocked, closed and expired transfers provide actionable errors', async (t) => {
  const { timers, peer, listeners } = tab(t, 'file:///offline.html')
  await assert.rejects(sendProfile('wattshift', {}), { message: 'offline' })
  window.location = new URL('http://localhost:5173/')
  await assert.rejects(sendProfile('wattshift', {}), { message: 'unsupported' })
  window.location = new URL(lab)
  const expired = sendProfile('wattshift', {})
  timers.get(25000)()
  await assert.rejects(expired, { message: 'timeout' })
  const closed = sendProfile('wattshift', {})
  peer.closed = true
  timers.get(500)()
  await assert.rejects(closed, { message: 'closed' })
  window.open = () => null
  await assert.rejects(sendProfile('wattshift', {}), { message: 'blocked' })
  assert.equal(listeners.size + timers.size, 0)
})
