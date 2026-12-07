import assert from 'node:assert/strict'
import { expectedDigests } from './dataset-fixtures.ts'
import { createHash } from 'node:crypto'
import process from 'node:process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { generateTransactions, merchantCatalog } from '../src/domain/transactions/generateTransactions.ts'
import { paymentMethods, transactionStatuses } from '../src/domain/transactions/transaction.ts'
import { createDatasetCache } from '../src/datasets/datasetCache.ts'
import { createDatasetManager } from '../src/datasets/datasetManager.ts'
import { datasetSizes, isDatasetConfig } from '../src/datasets/types.ts'
import type { Dataset, DatasetConfig, GenerateRequest } from '../src/datasets/types.ts'

const config = (size: DatasetConfig['size'] = 10_000, seed = 42): DatasetConfig => ({ version: 1, seed, size })
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
for (const size of datasetSizes) {
  const rows = generateTransactions(config(size))
  assert.equal(rows.length, size)
  assert.equal(new Set(rows.map(row => row.id)).size, size)
  for (const [index, row] of rows.entries()) {
    assert.deepEqual(Object.keys(row).sort(), ['id', 'date', 'merchant', 'category', 'type', 'amount', 'status', 'paymentMethod'].sort())
    assert.equal(row.id, `TXN-${String(index + 1).padStart(6, '0')}`)
    assert.ok(row.date >= '2025-01-01' && row.date <= '2025-12-31')
    assert.equal(new Date(`${row.date}T00:00:00Z`).toISOString().slice(0, 10), row.date)
    assert.ok(merchantCatalog.some(([merchant, category]) => merchant === row.merchant && category === row.category))
    assert.ok(row.type === 'credit' || row.type === 'debit')
    assert.ok(Number.isInteger(row.amount) && row.amount >= 0 && row.amount <= 10_000_000)
    assert.ok(transactionStatuses.includes(row.status))
    assert.ok(paymentMethods.includes(row.paymentMethod))
    if (index % 100 === 99) {
      assert.equal(row.amount, rows[index - 1].amount)
      assert.equal(row.date, rows[index - 1].date)
    }
  }
  assert.equal(digest(rows), expectedDigests[size])
  assert.equal(digest(rows), digest(generateTransactions(config(size))))
  assert.notEqual(digest(rows), digest(generateTransactions(config(size, 43))))
  assert.equal(new Set(rows.map(row => row.status)).size, 3)
  assert.equal(new Set(rows.map(row => row.paymentMethod)).size, 3)
  console.log(`PASS ${size}: schema, vocabulary, ranges, ties, IDs, repeatability and changed seed; SHA-256 ${digest(rows)}`)
}
for (const invalid of [null, {}, config(10_000, -1), config(10_000, 1.2), config(10_000, NaN), config(10_000, Infinity), config(10_000, 2 ** 32), { ...config(), size: 1 }, { ...config(), version: 2 }]) {
  assert.equal(isDatasetConfig(invalid), false)
  assert.throws(() => generateTransactions(invalid as DatasetConfig))
}
for (const seed of [0, 0xffff_ffff]) assert.equal(digest(generateTransactions(config(10_000, seed))), digest(generateTransactions(config(10_000, seed))))

const cache = createDatasetCache()
const a: Dataset = { identity: config(), records: [] }
const b: Dataset = { identity: config(50_000), records: [] }
const c: Dataset = { identity: config(100_000), records: [] }
cache.set(a); cache.set(b)
assert.equal(cache.get(a.identity), a)
cache.set(c)
assert.equal(cache.get(b.identity), undefined)
assert.equal(cache.get(a.identity), a)
const replacement = { ...a }
cache.set(replacement)
assert.equal(cache.get(a.identity), replacement)
assert.equal(cache.get(c.identity), c)
assert.equal(cache.get(config(10_000, 43)), undefined)
cache.clear()
assert.equal(cache.get(a.identity), undefined)

class ControlledWorker {
  listeners = new Map<string, Set<EventListener>>()
  request: GenerateRequest | undefined
  terminated = false
  throwOnPost = false
  addEventListener(type: string, callback: EventListener) {
    const callbacks = this.listeners.get(type) ?? new Set<EventListener>()
    callbacks.add(callback)
    this.listeners.set(type, callbacks)
  }
  removeEventListener(type: string, callback: EventListener) { this.listeners.get(type)?.delete(callback) }
  postMessage(request: GenerateRequest) {
    if (this.throwOnPost) throw new Error('post failure')
    this.request = request
  }
  terminate() { this.terminated = true }
  emit(type: string, data?: unknown) {
    for (const callback of this.listeners.get(type) ?? []) callback({ data } as MessageEvent)
  }
  success() {
    assert.ok(this.request)
    this.emit('message', { ...this.request, type: 'success', records: generateTransactions(this.request.identity), generationMs: 1 })
  }
  assertCleaned() {
    assert.equal(this.terminated, true)
    assert.equal([...this.listeners.values()].reduce((sum, values) => sum + values.size, 0), 0)
  }
}
const workers: ControlledWorker[] = []
const manager = createDatasetManager(() => {
  const worker = new ControlledWorker()
  workers.push(worker)
  return worker as unknown as Worker
})
const first = manager.load(config())
const staleCallback = [...workers[0].listeners.get('message')!][0]
const second = manager.load(config(50_000))
assert.deepEqual(await first, { status: 'cancelled', reason: 'superseded' })
workers[0].assertCleaned()
staleCallback({ data: { ...workers[0].request, type: 'success', records: generateTransactions(config()), generationMs: 1 } } as MessageEvent)
workers[1].emit('message', { ...workers[1].request, requestId: -1 })
workers[1].success()
const ready = await second
assert.equal(ready.status, 'ready')
if (ready.status !== 'ready') throw new Error('Expected ready')
workers[1].assertCleaned()
const cached = await manager.load(config(50_000))
assert.equal(cached.status, 'ready')
if (cached.status !== 'ready') throw new Error('Expected cache hit')
assert.equal(cached.source, 'cache')
assert.equal(cached.dataset, ready.dataset)
assert.equal(cached.timing.generationMs, null)
assert.ok(cached.timing.preparationMs >= 0)
const pendingCacheSwitch = manager.load(config())
assert.equal((await manager.load(config(50_000))).status, 'ready')
assert.equal((await pendingCacheSwitch).status, 'cancelled')
workers.at(-1)!.assertCleaned()

for (const event of ['error', 'messageerror']) {
  const load = manager.load(config())
  workers.at(-1)!.emit(event)
  assert.equal((await load).status, 'error')
  workers.at(-1)!.assertCleaned()
}
for (const response of ['generation-error', 'wrong-identity', 'bad-result', 'null']) {
  const load = manager.load(config())
  const worker = workers.at(-1)!
  const message = response === 'null' ? null : {
    ...worker.request,
    type: response === 'generation-error' ? 'error' : 'success',
    message: 'generation failed',
    identity: response === 'wrong-identity' ? config(100_000) : config(),
    records: [], generationMs: -1,
  }
  worker.emit('message', message)
  assert.equal((await load).status, 'error')
  worker.assertCleaned()
}
const retry = manager.load(config())
workers.at(-1)!.success()
assert.equal((await retry).status, 'ready')
const cancelLoad = manager.load(config(100_000))
manager.cancel()
assert.deepEqual(await cancelLoad, { status: 'cancelled', reason: 'cancelled' })
workers.at(-1)!.assertCleaned()
const disposeLoad = manager.load(config(100_000))
manager.dispose(); manager.dispose()
assert.deepEqual(await disposeLoad, { status: 'cancelled', reason: 'disposed' })
workers.at(-1)!.assertCleaned()
assert.equal((await manager.load(config())).status, 'error')
const constructorFailure = createDatasetManager(() => { throw new Error('constructor failed') })
assert.equal((await constructorFailure.load(config())).status, 'error')
constructorFailure.dispose()
const badPost = new ControlledWorker()
badPost.throwOnPost = true
const postFailure = createDatasetManager(() => badPost as unknown as Worker)
assert.equal((await postFailure.load(config())).status, 'error')
badPost.assertCleaned()
assert.equal((await postFailure.load({ ...config(), seed: -1 })).status, 'error')
postFailure.dispose()
console.log('PASS invalid inputs, boundary seeds, LRU, reference reuse, stale messages, failures/retry, cancellation and cleanup')

// Build and serve a real production worker harness, without modifying the app entry.
if (process.argv.includes('--browser')) {
  const { build, preview } = await import('vite')
  const output = await mkdtemp(join(tmpdir(), 'fel-12-worker-'))
  let server: Awaited<ReturnType<typeof preview>> | undefined
  try {
    await build({ configFile: false, build: { outDir: output, emptyOutDir: true, rollupOptions: { input: 'scripts/dataset-worker-check.html' } } })
    server = await preview({ configFile: false, build: { outDir: output }, preview: { host: '127.0.0.1', port: 4174, strictPort: true } })
    console.log('Open http://127.0.0.1:4174/scripts/dataset-worker-check.html for real Web Worker verification. Ctrl+C stops the server.')
    await new Promise<void>(resolve => {
      const stop = () => {
        process.removeListener('SIGINT', stop)
        process.removeListener('SIGTERM', stop)
        resolve()
      }
      process.once('SIGINT', stop)
      process.once('SIGTERM', stop)
    })
  } finally {
    await server?.close()
    await rm(output, { recursive: true, force: true })
  }
}
