import assert from 'node:assert/strict'
import { executeRun } from '../src/features/benchmarks/runner.ts'
import { generateTransactions } from '../src/domain/transactions/generateTransactions.ts'
import type { GenerateRequest } from '../src/datasets/types.ts'
import type { SurfaceHandle, SurfaceRequest } from '../src/features/benchmarks/BenchmarkSurface.tsx'
import type { Environment, RunConfig } from '../src/features/benchmarks/types.ts'

// Simulated browser/React adapter. This verifies orchestration, not live rendering or timings.
const keys = ['window', 'document', 'Worker', 'MutationObserver', 'ResizeObserver', 'requestAnimationFrame', 'cancelAnimationFrame']
const originals = Object.fromEntries(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
const install = (key: string, value: unknown) => Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
const events = new EventTarget()
const docEvents = new EventTarget()
const frameTimers = new Map<number, ReturnType<typeof setTimeout>>()
let frameId = 0
let terminated = 0
install('window', { innerWidth: 1200, innerHeight: 800, devicePixelRatio: 1, scrollX: 0, scrollY: 0,
  setTimeout, addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events) })
install('document', { hidden: false, documentElement: { dataset: { theme: 'light' } },
  addEventListener: docEvents.addEventListener.bind(docEvents), removeEventListener: docEvents.removeEventListener.bind(docEvents) })
install('requestAnimationFrame', (callback: FrameRequestCallback) => {
  const id = ++frameId
  frameTimers.set(id, setTimeout(() => { frameTimers.delete(id); callback(performance.now()) }, 1))
  return id
})
install('cancelAnimationFrame', (id: number) => { clearTimeout(frameTimers.get(id)); frameTimers.delete(id) })
install('MutationObserver', class { observe() {} disconnect() {} })
install('ResizeObserver', class { observe() {} disconnect() {} })
install('Worker', class extends EventTarget {
  postMessage(request: GenerateRequest) {
    queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data: {
      type: 'success', requestId: request.requestId, identity: request.identity,
      records: generateTransactions(request.identity), generationMs: 0,
    } })))
  }
  terminate() { terminated++ }
})
const config: RunConfig = { size: 10000, workload: 'mount', query: 'Demo', sortField: 'amount', sortDirection: 'asc', warmups: 0, repetitions: 1 }
const environment: Environment = { build: 'production', revision: 'test-fixture', browser: 'simulated', platform: 'simulated', concurrency: 1, viewport: '1200x800@1:1', theme: 'light', strictMode: false }
const host = { querySelector: (selector: string) => selector === 'table' ? { querySelectorAll: () => ({ length: 10 }) } : { getBoundingClientRect: () => ({ width: 1150, height: 576 }), scrollHeight: 480000, scrollTo: () => {} } } as unknown as HTMLDivElement
function surfaceFixture(onShow?: (request: SurfaceRequest) => void, onClear?: () => void) {
  let active: number | null = null
  let clears = 0
  const requests: SurfaceRequest[] = []
  const surface: SurfaceHandle = {
    element: () => host,
    show: request => {
      assert.ok(active === null || active === request.key, 'Different attempts must never overlap')
      active = request.key
      requests.push(request)
      request.acknowledge()
      onShow?.(request)
    },
    clear: async () => { active = null; clears++; onClear?.() },
  }
  return { surface, requests, isClean: () => active === null, clears: () => clears }
}
try {
  const ordinary = surfaceFixture()
  const run = await executeRun(config, environment, ordinary.surface, new AbortController(), () => {})
  assert.equal(run.status, 'completed')
  assert.equal(run.attempts.length, 2)
  assert.ok(run.attempts.every(attempt => attempt.measurements?.reactRenderMs.status === 'unavailable'))
  assert.ok(ordinary.isClean())
  assert.equal(ordinary.clears(), 2)
  assert.strictEqual(ordinary.requests[0].records, ordinary.requests[1].records)

  const profile = surfaceFixture(request => request.commit({ phase: 'mount', actualDuration: 2, startTime: 0, commitTime: 1 }))
  const profiled = await executeRun({ ...config, workload: 'search' }, { ...environment, build: 'production-profile' }, profile.surface, new AbortController(), () => {})
  assert.equal(profiled.status, 'completed')
  assert.equal(profile.requests.length, 4)
  assert.equal(profile.requests[0].key, profile.requests[1].key)
  assert.ok(profiled.attempts.every(attempt => attempt.measurements?.reactRenderMs.status === 'measured'))
  assert.ok(profile.isClean())

  const controller = new AbortController()
  const cancelledSurface = surfaceFixture(() => controller.abort('test'))
  const cancelled = await executeRun(config, environment, cancelledSurface.surface, controller, () => {})
  assert.equal(cancelled.status, 'cancelled')
  assert.equal(cancelled.attempts.length, 1)
  assert.equal(cancelled.attempts[0].status, 'cancelled')
  assert.equal(cancelled.attempts[0].measurements, undefined)
  assert.ok(cancelledSurface.isClean())

  const lateController = new AbortController()
  let cleanupCount = 0
  const lateSurface = surfaceFixture(undefined, () => { if (++cleanupCount === 2) lateController.abort('cancel during final cleanup') })
  const late = await executeRun(config, environment, lateSurface.surface, lateController, () => {})
  assert.equal(late.status, 'cancelled')
  assert.ok(lateSurface.isClean())

  const failedSurface = surfaceFixture(request => request.fail(new Error('simulated render failure')))
  const failed = await executeRun(config, environment, failedSurface.surface, new AbortController(), () => {})
  assert.equal(failed.status, 'failed')
  assert.equal(failed.attempts.length, 1)
  assert.ok(failedSurface.isClean())

  const changedSurface = surfaceFixture(() => { window.innerWidth = 1300; events.dispatchEvent(new Event('resize')) })
  const changed = await executeRun(config, environment, changedSurface.surface, new AbortController(), () => {})
  assert.equal(changed.status, 'incomplete')
  assert.ok(changedSurface.isClean())
  assert.equal(frameTimers.size, 0)
  assert.equal(terminated, 6)
  console.log('PASS simulated sequential orchestration in ordinary/profile modes, shared references, interaction update identity, cleanup before return, cancellation, render failure and invalidated viewport')
} finally {
  for (const [key, descriptor] of Object.entries(originals)) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else Reflect.deleteProperty(globalThis, key)
  }
  for (const timer of frameTimers.values()) clearTimeout(timer)
}
