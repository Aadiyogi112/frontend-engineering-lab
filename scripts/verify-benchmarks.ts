import assert from 'node:assert/strict'
import { attemptPlan, validateConfig, workloadSelections } from '../src/features/benchmarks/workloads.ts'
import { compatibility, reduction, summarize } from '../src/features/benchmarks/summarizeResults.ts'
import { IncompleteError, nextFrame, observeAttempt } from '../src/features/benchmarks/measurement.ts'
import type { RunConfig, RunResult } from '../src/features/benchmarks/types.ts'
import { explorerReducer, initialExplorerState } from '../src/features/transaction-explorer/explorerReducer.ts'

// Synthetic fixtures are test inputs only; never displayed as benchmark results.
const config: RunConfig = { size: 10000, workload: 'mount', query: 'Demo', sortField: 'amount', sortDirection: 'asc', repetitions: 2, warmups: 1 }
for (const size of [10000, 50000, 100000] as const) {
  const plan = attemptPlan({ ...config, size })
  assert.equal(plan.length, 6)
  assert.deepEqual(plan.map(item => item.implementation), ['normal', 'optimized', 'optimized', 'normal', 'normal', 'optimized'])
  assert.equal(plan.filter(item => item.warmup).length, 2)
}
for (const repetitions of [0, -1, 11, 1.5, NaN]) assert.throws(() => validateConfig({ ...config, repetitions }))
assert.throws(() => validateConfig({ ...config, workload: 'search', query: '  ' }))
assert.equal(workloadSelections({ ...config, workload: 'search', query: 'TXN-000001' }).target.query, 'TXN-000001')
assert.equal(workloadSelections({ ...config, workload: 'sort', sortField: 'date', sortDirection: 'asc' }).target.sortField, 'date')
assert.deepEqual(workloadSelections({ ...config, workload: 'filter' }).target.statuses, ['success'])
assert.deepEqual(summarize([9, 1, 3, 5]), { count: 4, median: 4, min: 1, max: 9 })
assert.equal(summarize([]), null)
assert.equal(summarize([NaN]), null)
assert.equal(reduction(0, 1), null)
assert.equal(reduction(10, 20), -100)
const fixture: RunResult = { id: 'fixture', createdAt: 'test', config, dataset: { version: 1, seed: 42, size: 10000 }, ...workloadSelections(config),
  environment: { build: 'production', revision: 'fixture-revision', browser: 'fixture', platform: 'fixture', concurrency: null, viewport: '1000x800@1', theme: 'light', strictMode: false },
  method: 'fixture', status: 'completed', attempts: attemptPlan(config).map(item => ({ ...item, status: 'success' })), plannedAttempts: 6 }
assert.equal(compatibility(fixture, fixture), null)
for (const status of ['cancelled', 'incomplete', 'failed'] as const) assert.ok(compatibility(fixture, { ...fixture, status }))
assert.ok(compatibility(fixture, { ...fixture, attempts: fixture.attempts.slice(1) }))
assert.ok(compatibility(fixture, { ...fixture, environment: { ...fixture.environment, build: 'production-profile' } }))
assert.ok(compatibility(fixture, { ...fixture, environment: { ...fixture.environment, revision: 'unknown:hash' } }))
assert.ok(compatibility(fixture, { ...fixture, target: { ...fixture.target, query: 'changed' } }))
let state = explorerReducer(initialExplorerState, { type: 'select', selections: { query: 'retained', types: ['credit'] } })
const selection = state.selections
state = explorerReducer(state, { type: 'request-mode', mode: 'compare' })
assert.strictEqual(state.selections, selection)
state = explorerReducer(state, { type: 'request-dataset', size: 50000 })
// Compare should not warn because it does not render Normal.
assert.equal(state.pendingSize, null)
state = explorerReducer(state, { type: 'request-mode', mode: 'normal' })
assert.equal(state.mode, 'compare')
assert.equal(state.pendingMode, 'normal')
console.log('PASS configuration, workload snapshots, alternating order, statistics, incompatibility and Compare continuity')

// Controlled observer/clock adapter verifies completion and cleanup, not browser paint/layout.
let now = 100
let nextId = 0
let mutationCallback: (() => void) | undefined
let disconnected = 0
const frames = new Map<number, FrameRequestCallback>()
const originals = Object.fromEntries(['performance', 'window', 'requestAnimationFrame', 'cancelAnimationFrame', 'MutationObserver', 'ResizeObserver'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
const install = (key: string, value: unknown) => Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
install('performance', { now: () => now })
install('window', { setTimeout })
install('requestAnimationFrame', (callback: FrameRequestCallback) => { const id = ++nextId; frames.set(id, callback); return id })
install('cancelAnimationFrame', (id: number) => frames.delete(id))
install('MutationObserver', class { constructor(callback: () => void) { mutationCallback = callback } observe() {} disconnect() { disconnected++ } })
install('ResizeObserver', class { observe() {} disconnect() { disconnected++ } })
const table = { querySelectorAll: (selector: string) => ({ length: selector === '*' ? 90 : 10 }) }
const host = { querySelector: (selector: string) => selector === 'table' ? table : { getBoundingClientRect: () => ({ width: 1150, height: 576 }), scrollHeight: 480000 } } as unknown as HTMLElement
function frame() { now += 16; const callbacks = [...frames.values()]; frames.clear(); for (const callback of callbacks) callback(now) }
try {
  const ordinary = observeAttempt(host, new AbortController().signal, false)
  ordinary.acknowledge()
  frame(); frame(); frame()
  const result = await ordinary.promise
  assert.equal(result.reactRenderMs.status, 'unavailable')
  assert.equal(result.tableElements, 91)
  assert.equal(result.mountedRows, 10)
  assert.equal(result.processingMs, null)
  assert.equal(frames.size, 0)
  assert.equal(disconnected, 2)

  const profile = observeAttempt(host, new AbortController().signal, true)
  profile.acknowledge()
  profile.commit({ phase: 'mount', actualDuration: 3, startTime: 1, commitTime: 5 })
  frame(); frame()
  mutationCallback?.()
  profile.commit({ phase: 'nested-update', actualDuration: 2, startTime: 6, commitTime: 9 })
  frame(); frame(); frame()
  const profiled = await profile.promise
  assert.deepEqual(profiled.reactRenderMs, { status: 'measured', value: 5 })
  assert.equal(profiled.commits.length, 2)
  profile.commit({ phase: 'update', actualDuration: 99, startTime: 0, commitTime: 0 })
  assert.equal(profiled.commits.length, 2)

  const missing = observeAttempt(host, new AbortController().signal, true)
  missing.acknowledge(); frame(); frame(); frame()
  assert.equal((await missing.promise).reactRenderMs.status, 'unavailable')

  const controller = new AbortController()
  const cancelled = observeAttempt(host, controller.signal, false)
  controller.abort('test cancellation')
  await assert.rejects(cancelled.promise, { name: 'AbortError' })
  assert.equal(frames.size, 0)

  const expired = observeAttempt(host, new AbortController().signal, false)
  now += 30001; frame()
  await assert.rejects(expired.promise, IncompleteError)
  assert.equal(frames.size, 0)

  const failure = observeAttempt(host, new AbortController().signal, false)
  failure.fail(new Error('table failed'))
  await assert.rejects(failure.promise, /table failed/)
  assert.equal(frames.size, 0)

  const frameController = new AbortController()
  const waiting = nextFrame(frameController.signal)
  frameController.abort()
  await assert.rejects(waiting, { name: 'AbortError' })
  assert.equal(frames.size, 0)
  console.log('PASS ordinary completion without Profiler, profile aggregation, missing callbacks, observer activity, cancellation, deadline, failure and cleanup')
} finally {
  for (const [key, descriptor] of Object.entries(originals)) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else Reflect.deleteProperty(globalThis, key)
  }
}
