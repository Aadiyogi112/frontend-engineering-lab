import type { DatasetConfig, PreparationTiming } from '../../datasets/types.ts'
import type { TransactionSelections } from '../../domain/transactions/processTransactions.ts'

export type Implementation = 'normal' | 'optimized'
export type Workload = 'mount' | 'search' | 'sort' | 'filter'
export interface RunConfig {
  size: DatasetConfig['size']
  workload: Workload
  query: string
  sortField: 'date' | 'amount'
  sortDirection: 'asc' | 'desc'
  repetitions: number
  warmups: number
}
export interface Environment {
  build: 'development' | 'production' | 'production-profile'
  revision: string
  browser: string
  platform: string
  concurrency: number | null
  viewport: string
  theme: string
  strictMode: boolean
}
export type Metric = { status: 'measured'; value: number } | { status: 'unavailable'; reason: string }
export interface CommitSample { phase: string; actualDuration: number; startTime: number; commitTime: number }
export interface Measurements {
  processingMs: number | null
  commitObservationMs: number
  settlingMs: number
  reactRenderMs: Metric
  tableElements: number
  mountedRows: number
  domCountingMs: number
  commits: CommitSample[]
  geometry: { width: number; height: number; scrollHeight: number }
}
export interface Attempt {
  implementation: Implementation
  iteration: number
  warmup: boolean
  order: number
  status: 'success' | 'failed' | 'incomplete' | 'cancelled'
  reason?: string
  measurements?: Measurements
}
export interface RunResult {
  id: string
  createdAt: string
  config: RunConfig
  dataset: DatasetConfig
  initial: TransactionSelections
  target: TransactionSelections
  environment: Environment
  method: string
  preparation?: PreparationTiming
  preparationSource?: string
  setupProcessingMs?: number
  status: 'completed' | 'failed' | 'incomplete' | 'cancelled'
  reason?: string
  attempts: Attempt[]
  plannedAttempts: number
}
export const methodVersion = 'fel15-v1:48px:overscan5:quiet2frames:deadline30s'
export const measured = (value: number): Metric => ({ status: 'measured', value })
