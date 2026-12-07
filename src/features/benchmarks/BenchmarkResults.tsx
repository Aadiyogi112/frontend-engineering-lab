import { lazy, Suspense } from 'react'
import type { Measurements, RunResult } from './types.ts'
import { compatibility, reduction, successfulSamples, summarize } from './summarizeResults.ts'

const ComparisonCharts = lazy(() => import('./ComparisonCharts.tsx'))
const metrics = [
  ['processingMs', 'Shared processing', 'ms'], ['reactRenderMs', 'React rendering', 'ms'],
  ['commitObservationMs', 'Request/action to commit observation', 'ms'], ['settlingMs', 'Observed settling', 'ms'],
  ['tableElements', 'Table DOM elements', 'elements'], ['mountedRows', 'Mounted data rows', 'rows'],
] as const
function metricValue(sample: Measurements, key: typeof metrics[number][0]) {
  const value = sample[key]
  return value === null ? null : typeof value === 'number' ? value : value.status === 'measured' ? value.value : null
}
export default function BenchmarkResults({ runs }: { runs: RunResult[] }) {
  return <div className="space-y-6">
    <div className="space-y-1">
      <h3 className="text-base font-semibold">Recorded results</h3>
      <p className="text-sm text-muted">Results are cleared on reload.</p>
    </div>
    {!runs.length && <p className="content-panel text-sm text-muted"><strong className="text-foreground">Not Measured.</strong> Run a workload to collect observations.</p>}
    {runs.map(run => {
      const problem = compatibility(run, run)
      const normal = successfulSamples(run, 'normal'), optimized = successfulSamples(run, 'optimized')
      const summaries = metrics.map(([key, label, unit]) => ({ key, label, unit,
        normal: summarize(normal.map(sample => metricValue(sample, key)).filter((value): value is number => value !== null)),
        optimized: summarize(optimized.map(sample => metricValue(sample, key)).filter((value): value is number => value !== null)),
      }))
      return <article key={run.id} className="content-panel space-y-4">
        <div className="space-y-1">
          <h4 className="text-base font-semibold">{run.config.size.toLocaleString('en-IN')} · {run.config.workload} · {run.status}</h4>
          <p className="text-sm text-muted">{run.createdAt} · {run.environment.build} · {run.config.warmups} warm-up(s), {run.config.repetitions} measured repetitions per implementation.</p>
        </div>
        <p>{run.reason} {run.attempts.filter(attempt => !attempt.warmup && attempt.status === 'success').length} successful measured attempts / {run.attempts.filter(attempt => !attempt.warmup).length} measured attempts started. {run.plannedAttempts - run.attempts.length} planned attempts not attempted.</p>
        <p>Preparation: {run.preparation ? `${run.preparation.preparationMs.toFixed(2)} ms (${run.preparationSource})` : 'Unavailable'}. Initial shared processing, outside table timings: {run.setupProcessingMs === undefined ? 'Unavailable' : `${run.setupProcessingMs.toFixed(2)} ms`}.</p>
        {problem && <p className="performance-caution">{problem}</p>}
        <p>Median with min–max; all successful measured samples retained. Warm-ups and unsuccessful attempts are excluded. One sample is a single observation with variability unestablished.</p>
        <div role="region" aria-label={`Run summary for ${run.createdAt}`} tabIndex={0} className="scroll-region"><table className="result-table"><caption className="sr-only">Run summaries with sample counts and compatible reductions</caption>
          <thead><tr><th scope="col">Metric</th><th scope="col">Normal median [min–max]; n</th><th scope="col">Optimized median [min–max]; n</th><th scope="col">Reduction</th></tr></thead>
          <tbody>{summaries.map(item => {
            const difference = !problem && item.normal?.count === run.config.repetitions && item.optimized?.count === run.config.repetitions ? reduction(item.normal.median, item.optimized.median) : null
            const format = (summary: ReturnType<typeof summarize>) => summary ? `${summary.median.toFixed(2)} [${summary.min.toFixed(2)}–${summary.max.toFixed(2)}]; n=${summary.count}` : 'Unavailable / excluded / not measured'
            return <tr key={item.key}><th scope="row">{item.label} ({item.unit})</th><td>{format(item.normal)}</td><td>{format(item.optimized)}</td><td>{difference === null ? 'Unavailable' : `${difference.toFixed(1)}%${difference < 0 ? ' (regression)' : ''}`}</td></tr>
          })}</tbody>
        </table></div>
        {!problem && summaries.filter(item => ['reactRenderMs', 'settlingMs', 'tableElements'].includes(item.key) && item.normal?.count === run.config.repetitions && item.optimized?.count === run.config.repetitions).map(item => <Suspense key={item.key} fallback={<p role="status" className="text-sm text-muted">Loading comparison chart…</p>}><ComparisonCharts label={item.label} unit={item.unit} values={[{ implementation: 'Normal', value: item.normal!.median }, { implementation: 'Optimized', value: item.optimized!.median }]} /></Suspense>)}
        <details className="space-y-3 border-t border-subtle pt-2"><summary className="cursor-pointer rounded py-3 text-sm font-semibold">Individual attempts, exact configuration and measurement metadata</summary>
          <p className="text-sm text-muted">Hardware model/CPU load/thermal state: Unknown. Browser and concurrency are browser-reported hints, not hardware verification. Geometry is recorded per attempt; the two renderers use different column layout strategies.</p>
          <pre role="region" aria-label="Exact run metadata" tabIndex={0} className="scroll-region max-h-96 p-3 text-xs whitespace-pre-wrap break-all">{JSON.stringify(run, null, 2)}</pre>
        </details>
      </article>
    })}
    <p className="text-sm text-muted">Confirmed paint, isolated commit duration, INP, per-component re-render counts and attributable memory: Unavailable / excluded / not measured. Network: not applicable to local transaction workloads. Bundle size and Core Web Vitals require separate application-level measurement.</p>
  </div>
}
