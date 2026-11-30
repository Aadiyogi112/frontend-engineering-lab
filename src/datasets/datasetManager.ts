import { createDatasetCache } from './datasetCache.ts'
import { datasetKey, isDatasetConfig, isRecord } from './types.ts'
import type { Dataset, DatasetConfig, DatasetLoadResult, GenerateRequest } from './types.ts'
import type { Transaction } from '../domain/transactions/transaction.ts'

export interface DatasetManager {
  load(config: DatasetConfig): Promise<DatasetLoadResult>
  cancel(): void
  dispose(): void
}

/** One owner, one current request. The optional factory supports controlled lifecycle verification. */
export function createDatasetManager(
  createWorker: () => Worker = () => new Worker(new URL('./dataset.worker.ts', import.meta.url), { type: 'module' }),
): DatasetManager {
  const cache = createDatasetCache()
  let disposed = false
  let nextRequestId = 0
  let pending: { cancel: (reason: 'superseded' | 'cancelled' | 'disposed') => void } | undefined

  function cancel(reason: 'superseded' | 'cancelled' | 'disposed') {
    pending?.cancel(reason)
  }

  return {
    load(config) {
      const started = performance.now()
      if (disposed) return Promise.resolve({ status: 'error', message: 'Dataset manager is disposed' })
      cancel('superseded')
      if (!isDatasetConfig(config)) return Promise.resolve({ status: 'error', message: 'Unsupported dataset version, seed, or size' })
      // Snapshot the small identity so caller mutation cannot relabel an in-flight request.
      const identity: DatasetConfig = { version: config.version, seed: config.seed, size: config.size }
      const cached = cache.get(identity)
      if (cached) return Promise.resolve({ status: 'ready', dataset: cached, source: 'cache', timing: { preparationMs: performance.now() - started, generationMs: null } })
      const requestId = ++nextRequestId
      return new Promise<DatasetLoadResult>((resolve) => {
        let worker: Worker | undefined
        let settled = false
        const current = { cancel: (reason: 'superseded' | 'cancelled' | 'disposed') => finish({ status: 'cancelled', reason }) }

        function finish(result: DatasetLoadResult) {
          if (settled) return
          settled = true
          worker?.removeEventListener('message', onMessage)
          worker?.removeEventListener('error', onError)
          worker?.removeEventListener('messageerror', onMessageError)
          worker?.terminate()
          if (pending === current) pending = undefined
          resolve(result)
        }

        function onMessage(event: MessageEvent<unknown>) {
          if (settled || disposed || pending !== current) return
          const data = event.data
          if (!isRecord(data)) return finish({ status: 'error', message: 'Invalid worker response' })
          // A mismatched response can never become active or enter the cache.
          if (data.requestId !== requestId) return
          if (!isDatasetConfig(data.identity) || datasetKey(data.identity) !== datasetKey(identity)) {
            return finish({ status: 'error', message: 'Worker dataset identity mismatch' })
          }
          if (data.type === 'error' && typeof data.message === 'string') {
            return finish({ status: 'error', message: data.message })
          }
          if (data.type !== 'success' || !Array.isArray(data.records) || data.records.length !== identity.size ||
              typeof data.generationMs !== 'number' || !Number.isFinite(data.generationMs) || data.generationMs < 0) {
            return finish({ status: 'error', message: 'Invalid worker result' })
          }
          // This worker is bundled application code, not an external data source. Validate
          // its envelope here; avoid rewalking/freezing 100K records on the main thread.
          const dataset: Dataset = { identity, records: data.records as readonly Transaction[] }
          cache.set(dataset)
          finish({ status: 'ready', dataset, source: 'worker', timing: { preparationMs: performance.now() - started, generationMs: data.generationMs } })
        }

        function onError() { finish({ status: 'error', message: 'Dataset worker failed to start or execute' }) }
        function onMessageError() { finish({ status: 'error', message: 'Unable to deserialize dataset worker response' }) }

        pending = current
        try {
          worker = createWorker()
          worker.addEventListener('message', onMessage)
          worker.addEventListener('error', onError)
          worker.addEventListener('messageerror', onMessageError)
          const request: GenerateRequest = { type: 'generate', requestId, identity }
          worker.postMessage(request)
        } catch (error) {
          finish({ status: 'error', message: error instanceof Error ? error.message : 'Unable to prepare dataset' })
        }
      })
    },
    cancel() { cancel('cancelled') },
    dispose() {
      disposed = true
      cancel('disposed')
      cache.clear()
    },
  }
}
