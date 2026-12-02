import { createDatasetManager } from '../../datasets/datasetManager.ts'
import { defaultSeed, generationVersion } from '../../datasets/types.ts'
import { processTransactions } from '../../domain/transactions/processTransactions.ts'
import type { TransactionSelections } from '../../domain/transactions/processTransactions.ts'
import type { SurfaceHandle } from './BenchmarkSurface.tsx'
import type { Environment, RunConfig, RunResult } from './types.ts'
import { methodVersion } from './types.ts'
import { attemptPlan, workloadSelections } from './workloads.ts'
import { checkAbort, IncompleteError, nextFrame, observeAttempt } from './measurement.ts'

export function viewportSignature() { return `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}:${window.visualViewport?.scale ?? 1}` }
export function captureEnvironment(theme: string): Environment {
  return { build: import.meta.env.DEV ? 'development' : import.meta.env.MODE === 'profile' ? 'production-profile' : 'production',
    revision: import.meta.env.VITE_BUILD_REVISION || 'unknown', browser: navigator.userAgent,
    platform: navigator.platform || 'unknown', concurrency: navigator.hardwareConcurrency || null,
    viewport: viewportSignature(), theme, strictMode: import.meta.env.DEV }
}
export async function executeRun(config: RunConfig, environment: Environment, surface: SurfaceHandle, controller: AbortController, stage: (message: string) => void): Promise<RunResult> {
  const plan = attemptPlan(config)
  const { initial, target } = workloadSelections(config)
  const run: RunResult = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), config: { ...config }, environment,
    dataset: { version: generationVersion, seed: defaultSeed, size: config.size }, initial, target, method: methodVersion,
    attempts: [], plannedAttempts: plan.length, status: 'completed' }
  const signal = controller.signal
  const manager = createDatasetManager()
  let invalid = ''
  function conditionsChanged() {
    if (document.hidden || viewportSignature() !== environment.viewport || document.documentElement.dataset.theme !== environment.theme) {
      invalid = 'Visibility, viewport or held theme changed during the run.'
      controller.abort(invalid)
    }
  }
  const themeObserver = new MutationObserver(conditionsChanged)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  window.addEventListener('resize', conditionsChanged)
  window.visualViewport?.addEventListener('resize', conditionsChanged)
  document.addEventListener('visibilitychange', conditionsChanged)
  const cancelPreparation = () => manager.cancel()
  signal.addEventListener('abort', cancelPreparation, { once: true })
  let tableMounted = false
  let sequence = 0
  try {
    checkAbort(signal)
    conditionsChanged()
    checkAbort(signal)
    stage('Preparing dataset; excluded from table timings.')
    let preparationDeadline: ReturnType<typeof setTimeout> | undefined
    const load = await Promise.race([
      manager.load(run.dataset),
      new Promise<never>((_, reject) => {
        preparationDeadline = setTimeout(() => reject(new IncompleteError('Dataset preparation exceeded its separate 30-second deadline.')), 30000)
      }),
    ]).finally(() => clearTimeout(preparationDeadline))
    checkAbort(signal)
    if (load.status !== 'ready') throw new Error(load.status === 'error' ? load.message : 'Preparation cancelled')
    run.preparation = load.timing
    run.preparationSource = load.source
    const records = load.dataset.records
    const setupProcessingStart = performance.now()
    const base = processTransactions(records, initial)
    run.setupProcessingMs = performance.now() - setupProcessingStart
    for (const planned of plan) {
      checkAbort(signal)
      const attempt = { ...planned, status: 'incomplete' as const }
      run.attempts.push(attempt)
      stage(`${planned.warmup ? 'Warm-up' : 'Measured attempt'} ${planned.iteration}: ${planned.implementation}. Cancellation may wait for the main thread.`)
      await nextFrame(signal)
      await nextFrame(signal)
      const key = ++sequence
      async function display(selections: TransactionSelections, interaction: boolean) {
        const observer = observeAttempt(surface.element(), signal, environment.build !== 'production')
        try {
          const processingStart = performance.now()
          const processed = interaction ? processTransactions(records, selections) : base
          const processingMs = interaction ? performance.now() - processingStart : null
          checkAbort(signal)
          surface.show({ key, implementation: planned.implementation, records: processed.records, size: config.size, selections,
            acknowledge: observer.acknowledge, commit: observer.commit, fail: observer.fail })
          tableMounted = true
          const measurements = await observer.promise
          measurements.processingMs = processingMs
          return measurements
        } catch (error) { observer.fail(error); throw error }
      }
      try {
        let measurements = await display(initial, false)
        if (config.workload !== 'mount') {
          // Initial mount/settling is setup for an interaction. Both start at scroll 0.
          const scroll = surface.element().querySelector<HTMLElement>('.transaction-scroll')
          scroll?.scrollTo({ top: 0, left: 0, behavior: 'instant' })
          await nextFrame(signal)
          measurements = await display(target, true)
        }
        conditionsChanged()
        checkAbort(signal)
        run.attempts[run.attempts.length - 1] = { ...planned, status: 'success', measurements }
      } catch (error) {
        const status = invalid || error instanceof IncompleteError ? 'incomplete' : signal.aborted ? 'cancelled' : 'failed'
        const reason = invalid || (error instanceof Error ? error.message : String(error))
        run.attempts[run.attempts.length - 1] = { ...planned, status, reason }
        throw error
      } finally {
        if (tableMounted) { await surface.clear(); tableMounted = false }
      }
    }
    checkAbort(signal)
  } catch (error) {
    run.status = invalid || error instanceof IncompleteError ? 'incomplete' : signal.aborted ? 'cancelled' : 'failed'
    run.reason = invalid || (error instanceof Error ? error.message : String(error))
    const last = run.attempts.at(-1)
    if (last?.status === 'incomplete' && !last.reason) { last.status = run.status; last.reason = run.reason }
  } finally {
    if (tableMounted) await surface.clear()
    signal.removeEventListener('abort', cancelPreparation)
    manager.dispose()
    window.removeEventListener('resize', conditionsChanged)
    window.visualViewport?.removeEventListener('resize', conditionsChanged)
    document.removeEventListener('visibilitychange', conditionsChanged)
    themeObserver.disconnect()
  }
  return run
}
