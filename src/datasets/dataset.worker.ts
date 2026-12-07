import { generateTransactions } from '../domain/transactions/generateTransactions.ts'
import { isDatasetConfig, isRecord } from './types.ts'
import type { WorkerResponse } from './types.ts'

globalThis.addEventListener('message', (event: MessageEvent<unknown>) => {
  const request = event.data
  if (!isRecord(request) || request.type !== 'generate' ||
      !Number.isSafeInteger(request.requestId) || typeof request.requestId !== 'number' ||
      !isDatasetConfig(request.identity)) return
  const { requestId, identity } = request
  let response: WorkerResponse
  try {
    const started = performance.now()
    const records = generateTransactions(identity)
    response = { type: 'success', requestId, identity, records, generationMs: performance.now() - started }
  } catch (error) {
    response = { type: 'error', requestId, identity, message: error instanceof Error ? error.message : 'Dataset generation failed' }
  }
  // A serialization failure surfaces through the worker error event on the manager.
  globalThis.postMessage(response)
})
