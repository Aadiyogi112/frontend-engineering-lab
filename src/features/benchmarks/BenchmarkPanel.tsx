import { useEffect, useRef, useState } from 'react'
import { useTheme } from '../../theme/useTheme.ts'
import BenchmarkControls from './BenchmarkControls.tsx'
import BenchmarkResults from './BenchmarkResults.tsx'
import BenchmarkSurface from './BenchmarkSurface.tsx'
import type { SurfaceHandle } from './BenchmarkSurface.tsx'
import type { RunConfig, RunResult } from './types.ts'
import { validateConfig } from './workloads.ts'
import { captureEnvironment, executeRun } from './runner.ts'
import { nextFrame } from './measurement.ts'

export default function BenchmarkPanel({ onBusyChange }: { onBusyChange: (busy: boolean) => void }) {
  const [config, setConfig] = useState<RunConfig>({ size: 10000, workload: 'mount', query: 'Demo', sortField: 'amount', sortDirection: 'asc', repetitions: 5, warmups: 1 })
  const [pending, setPending] = useState<RunConfig | null>(null)
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState('Ready')
  const [error, setError] = useState('')
  const [runs, setRuns] = useState<RunResult[]>([])
  const surface = useRef<SurfaceHandle>(null)
  const abort = useRef<AbortController | null>(null)
  const live = useRef(true)
  const dialog = useRef<HTMLDialogElement>(null)
  const { resolvedTheme, holdTheme, releaseTheme } = useTheme()
  useEffect(() => {
    live.current = true
    return () => { live.current = false; abort.current?.abort('Benchmark owner unmounted') }
  }, [])
  useEffect(() => {
    if (!pending) return
    const trigger = document.activeElement
    const element = dialog.current!
    element.showModal()
    return () => { element.close(); if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus() }
  }, [pending])
  function review() {
    try { validateConfig(config); setError(''); setPending({ ...config }) }
    catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)) }
  }
  async function start(snapshot: RunConfig) {
    if (abort.current) return
    const controller = new AbortController()
    abort.current = controller
    setPending(null)
    setBusy(true)
    onBusyChange(true)
    holdTheme()
    setStage('Restoring a controlled surface; settings are held constant.')
    try {
      // Let the ordinary explorer unmount and theme hold commit before preparation.
      await nextFrame(controller.signal)
      await nextFrame(controller.signal)
      const result = await executeRun(snapshot, captureEnvironment(resolvedTheme), surface.current!, controller, message => { if (live.current) setStage(message) })
      if (live.current) { setRuns(previous => [result, ...previous]); setStage(`Run ${result.status}. Table cleanup completed.`) }
    } catch (cause) {
      if (live.current) setStage(controller.signal.aborted ? 'Cancelled before dataset preparation; no measurements.' : `Run could not start: ${String(cause)}`)
    } finally {
      abort.current = null
      releaseTheme()
      if (live.current) { setBusy(false); onBusyChange(false) }
    }
  }
  return <section aria-labelledby="benchmarks" className="space-y-4">
    <h2 id="benchmarks" tabIndex={-1} className="section-heading">Benchmarks</h2>
    <div className="content-panel space-y-4">
      <BenchmarkControls config={config} setConfig={setConfig} busy={busy} start={review} cancel={() => { setStage('Cancellation requested; waiting for the browser task to return.'); abort.current?.abort('Cancelled by user') }} error={error} />
      <p role="status" className="border-t border-subtle pt-4 text-sm font-medium">{stage}</p>
      <p className="text-sm text-muted">Observed settling is a two-frame quiet heuristic, not confirmed paint. Scripted action-to-commit excludes physical input delay. React render duration is unavailable in ordinary production builds; use the separate profiling build for that metric.</p>
      <BenchmarkSurface ref={surface} />
    </div>
    {!busy && <BenchmarkResults runs={runs} />}
    {pending && <dialog ref={dialog} className="workload-dialog" aria-labelledby="benchmark-confirm-title" aria-describedby="benchmark-confirm-description" onCancel={event => { event.preventDefault(); setPending(null) }}>
      <h3 id="benchmark-confirm-title" className="text-xl font-semibold">Run Normal and Optimized at {pending.size.toLocaleString('en-IN')}?</h3>
      <p id="benchmark-confirm-description" className="my-4">{pending.workload} workload{pending.workload === 'search' ? ` (query: ${pending.query})` : pending.workload === 'sort' ? ` (${pending.sortField} ${pending.sortDirection})` : pending.workload === 'filter' ? ' (success AND debit)' : ''}: {pending.repetitions} measured repetitions and {pending.warmups} warm-ups per implementation ({2 * (pending.repetitions + pending.warmups)} total attempts). Normal renders every match and may freeze the browser, especially at 50K/100K. Cancellation cannot interrupt a blocked main thread. This approval covers only this sequence.</p>
      <div className="flex flex-wrap justify-end gap-3"><button autoFocus className="explorer-button" onClick={() => setPending(null)}>Cancel</button><button className="explorer-button" onClick={() => { void start(pending) }}>Continue</button></div>
    </dialog>}
  </section>
}
