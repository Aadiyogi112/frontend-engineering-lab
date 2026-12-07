import { expectedDigests } from './dataset-fixtures.ts'
import { createDatasetManager } from '../src/datasets/datasetManager.ts'
import { datasetSizes } from '../src/datasets/types.ts'
import type { DatasetConfig, DatasetLoadResult } from '../src/datasets/types.ts'

function check(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
async function hash(records: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(records))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('')
}
function ready(result: DatasetLoadResult) {
  if (result.status !== 'ready') throw new Error(`Expected ready, got ${JSON.stringify(result)}`)
  return result
}
async function verify() {
  const manager = createDatasetManager()
  const secondManager = createDatasetManager()
  const timeout = window.setTimeout(() => { manager.dispose(); secondManager.dispose() }, 30_000)
  const report: string[] = []
  try {
    for (const size of datasetSizes) {
      const config: DatasetConfig = { version: 1, seed: 42, size }
      const first = ready(await manager.load(config))
      check(first.source === 'worker', 'Expected real worker generation')
      check(first.dataset.records.length === size, 'Incorrect count')
      check(first.dataset.records.every(row => ['success', 'pending', 'failed'].includes(row.status) && ['UPI', 'card', 'bank-transfer'].includes(row.paymentMethod)), 'Incorrect vocabulary')
      const cached = ready(await manager.load(config))
      check(cached.source === 'cache' && cached.dataset === first.dataset, 'Cache must reuse dataset reference')
      const repeated = ready(await secondManager.load(config))
      const digest = await hash(first.dataset.records)
      check(digest === expectedDigests[size], 'Version 1 digest mismatch')
      check(digest === await hash(repeated.dataset.records), 'Real workers must reproduce records')
      report.push(`PASS ${size}: real worker, vocabulary, cache identity, independent-worker repeatability; SHA-256 ${digest}`)
    }
    // The 10K entry was evicted after 50K and 100K became the two recent entries.
    const old = manager.load({ version: 1, seed: 42, size: 10_000 })
    const latest = manager.load({ version: 1, seed: 43, size: 100_000 })
    check((await old).status === 'cancelled', 'Superseded work must settle as cancelled')
    const accepted = ready(await latest)
    check(accepted.dataset.identity.seed === 43, 'Current dataset identity must win')
    const cancelled = manager.load({ version: 1, seed: 44, size: 100_000 })
    manager.cancel()
    check((await cancelled).status === 'cancelled', 'Explicit cancellation failed')
    const disposed = manager.load({ version: 1, seed: 45, size: 100_000 })
    manager.dispose()
    check((await disposed).status === 'cancelled', 'Disposal must settle pending work')
    check((await manager.load({ version: 1, seed: 42, size: 10_000 })).status === 'error', 'Disposed manager accepted work')
    report.push('PASS real-worker supersession, cancellation, disposal and disposed-owner rejection')
    return report.join('\n')
  } finally {
    window.clearTimeout(timeout)
    manager.dispose()
    secondManager.dispose()
  }
}
const output = document.getElementById('result')!
verify().then(report => { output.textContent = report }).catch((error: unknown) => {
  output.textContent = `FAIL: ${error instanceof Error ? error.message : String(error)}`
})
