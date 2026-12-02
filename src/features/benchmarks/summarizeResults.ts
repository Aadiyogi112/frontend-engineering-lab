import type { Attempt, RunResult } from './types.ts'
export function summarize(values: number[]) {
  if (!values.length || values.some(value => !Number.isFinite(value) || value < 0)) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return { count: sorted.length, median: sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2, min: sorted[0], max: sorted[sorted.length - 1] }
}
export function compatibility(left: RunResult, right: RunResult) {
  if (left.status !== 'completed' || right.status !== 'completed') return 'Run did not complete; no comparative summary.'
  if ([left, right].some(run => run.attempts.length !== run.plannedAttempts || run.attempts.some(attempt => attempt.status !== 'success'))) return 'Missing or unsuccessful attempts; no comparative summary.'
  if (left.environment.revision.startsWith('unknown') || right.environment.revision.startsWith('unknown')) return 'Build revision is unknown; compatibility is unverified.'
  const signature = (run: RunResult) => JSON.stringify([run.dataset, run.config, run.initial, run.target, run.environment, run.method])
  return signature(left) === signature(right) ? null : 'Dataset, workload, environment or measurement protocol differs.'
}
export function reduction(normal: number, optimized: number) {
  return Number.isFinite(normal) && Number.isFinite(optimized) && normal > 0 && optimized >= 0 ? (normal - optimized) / normal * 100 : null
}
export function successfulSamples(run: RunResult, implementation: Attempt['implementation']) {
  return run.attempts.filter(attempt => !attempt.warmup && attempt.implementation === implementation && attempt.status === 'success' && attempt.measurements).map(attempt => attempt.measurements!)
}
