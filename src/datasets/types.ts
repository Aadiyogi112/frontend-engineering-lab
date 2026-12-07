import type { Transaction } from '../domain/transactions/transaction.ts'

export const generationVersion = 1
export const defaultSeed = 42
export const datasetSizes = [10_000, 50_000, 100_000] as const

export interface DatasetConfig {
  readonly version: typeof generationVersion
  readonly seed: number
  readonly size: (typeof datasetSizes)[number]
}

export interface Dataset {
  readonly identity: DatasetConfig
  readonly records: readonly Transaction[]
}

export interface PreparationTiming {
  /** load() entry to accepted records/cache hit; includes main-thread handling. */
  readonly preparationMs: number
  /** Worker generator only; null on cache hits because no generation occurred. */
  readonly generationMs: number | null
}

export type DatasetLoadResult =
  | { readonly status: 'ready'; readonly dataset: Dataset; readonly source: 'cache' | 'worker'; readonly timing: PreparationTiming }
  | { readonly status: 'cancelled'; readonly reason: 'superseded' | 'cancelled' | 'disposed' }
  | { readonly status: 'error'; readonly message: string }

export interface GenerateRequest {
  readonly type: 'generate'
  readonly requestId: number
  readonly identity: DatasetConfig
}

export type WorkerResponse =
  | { readonly type: 'success'; readonly requestId: number; readonly identity: DatasetConfig; readonly records: readonly Transaction[]; readonly generationMs: number }
  | { readonly type: 'error'; readonly requestId: number; readonly identity: DatasetConfig; readonly message: string }

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function isDatasetConfig(value: unknown): value is DatasetConfig {
  return isRecord(value) && value.version === generationVersion &&
    typeof value.seed === 'number' && Number.isInteger(value.seed) && value.seed >= 0 && value.seed <= 0xffff_ffff &&
    datasetSizes.some(size => size === value.size)
}

export function datasetKey(identity: DatasetConfig): string {
  return `${identity.version}:${identity.seed}:${identity.size}`
}
