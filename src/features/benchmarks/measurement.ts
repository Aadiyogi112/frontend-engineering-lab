import type { CommitSample, Measurements } from './types.ts'
import { measured } from './types.ts'

export class IncompleteError extends Error {}
export function abortError(signal: AbortSignal) { return new DOMException(String(signal.reason ?? 'Cancelled'), 'AbortError') }
export function checkAbort(signal: AbortSignal) { if (signal.aborted) throw abortError(signal) }
export function nextFrame(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) { reject(abortError(signal)); return }
    const frame = requestAnimationFrame(() => { signal.removeEventListener('abort', cancel); resolve() })
    function cancel() { cancelAnimationFrame(frame); reject(abortError(signal)) }
    signal.addEventListener('abort', cancel, { once: true })
  })
}

/** Observes the instrumented DOM, never claims browser paint. Full traversal is deferred. */
export function observeAttempt(host: HTMLElement, signal: AbortSignal, profiling: boolean) {
  let started = 0
  let deadline = 0
  let acknowledged: number | undefined
  let changed = true
  let stableFrames = 0
  let previous = ''
  let stopped = false
  let frame = 0
  const commits: CommitSample[] = []
  let resolve!: (value: Measurements) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<Measurements>((yes, no) => { resolve = yes; reject = no })
  // Attach rejection handling immediately; processing may block before the caller awaits.
  void promise.catch(() => {})
  const mutations = new MutationObserver(() => { changed = true })
  mutations.observe(host, { childList: true, subtree: true, attributes: true, characterData: true })
  const sizes = new ResizeObserver(() => { changed = true })
  sizes.observe(host)
  function cleanup() {
    stopped = true
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    mutations.disconnect()
    sizes.disconnect()
    signal.removeEventListener('abort', cancel)
  }
  function fail(error: unknown) { if (!stopped) { cleanup(); reject(error) } }
  function cancel() { fail(abortError(signal)) }
  const timer = window.setTimeout(() => fail(new IncompleteError('30-second attempt deadline exceeded; timeout cannot preempt a blocked main thread.')), 30000)
  signal.addEventListener('abort', cancel, { once: true })
  function tick() {
    if (stopped) return
    if (signal.aborted) { cancel(); return }
    if (performance.now() >= deadline) { fail(new IncompleteError('Attempt exceeded the 30-second deadline.')); return }
    const scroller = host.querySelector<HTMLElement>('.transaction-scroll')
    const table = host.querySelector('table')
    const rect = scroller?.getBoundingClientRect()
    const geometry = { width: rect?.width ?? 0, height: rect?.height ?? 0, scrollHeight: scroller?.scrollHeight ?? 0 }
    const signature = JSON.stringify(geometry)
    if (acknowledged !== undefined && !changed && signature === previous) stableFrames++
    else stableFrames = 0
    changed = false
    previous = signature
    if (stableFrames >= 2) {
      const ended = performance.now()
      cleanup()
      const countingStarted = performance.now()
      const tableElements = table ? 1 + table.querySelectorAll('*').length : 0
      const mountedRows = table?.querySelectorAll('tbody tr').length ?? 0
      const domCountingMs = performance.now() - countingStarted
      resolve({ processingMs: null, commitObservationMs: acknowledged! - started, settlingMs: ended - started,
        reactRenderMs: profiling && commits.length ? measured(commits.reduce((sum, commit) => sum + commit.actualDuration, 0)) : { status: 'unavailable', reason: profiling ? 'No Profiler callback observed.' : 'React profiling is disabled in this build.' },
        tableElements, mountedRows, domCountingMs, commits, geometry })
    } else frame = requestAnimationFrame(tick)
  }
  started = performance.now()
  deadline = started + 30000
  frame = requestAnimationFrame(tick)
  return {
    promise,
    acknowledge: () => { acknowledged ??= performance.now(); changed = true },
    commit: (sample: CommitSample) => { if (!stopped) { commits.push(sample); changed = true } },
    fail,
  }
}
