import assert from 'node:assert/strict'
import { Virtualizer } from '@tanstack/react-virtual'
import { generateTransactions } from '../src/domain/transactions/generateTransactions.ts'
import { defaultSelections, processTransactions } from '../src/domain/transactions/processTransactions.ts'
import { formatAmount, formatDate } from '../src/domain/transactions/formatTransaction.ts'
import { explorerReducer, initialExplorerState } from '../src/features/transaction-explorer/explorerReducer.ts'
import { datasetSizes } from '../src/datasets/types.ts'
import type { Transaction } from '../src/domain/transactions/transaction.ts'

const fixture: readonly Transaction[] = Object.freeze([
  { id: 'TXN-000003', merchant: 'Demo Cafe', date: '2025-02-01', amount: 100, type: 'credit', status: 'success', category: 'dining', paymentMethod: 'UPI' },
  { id: 'TXN-000002', merchant: 'Demo Shop', date: '2025-01-01', amount: 100, type: 'debit', status: 'pending', category: 'shopping', paymentMethod: 'card' },
  { id: 'TXN-000001', merchant: 'Demo Cafe', date: '2025-02-01', amount: 0, type: 'debit', status: 'failed', category: 'dining', paymentMethod: 'bank-transfer' },
].map(row => Object.freeze(row as Transaction)))
const ids = (rows: readonly Transaction[]) => rows.map(row => row.id)
const run = (selections = {}) => processTransactions(fixture, { ...defaultSelections, ...selections })
assert.deepEqual(ids(run().records), ['TXN-000001', 'TXN-000003', 'TXN-000002'])
assert.deepEqual(ids(run({ sortDirection: 'asc' }).records), ['TXN-000002', 'TXN-000001', 'TXN-000003'])
assert.deepEqual(ids(run({ sortField: 'amount', sortDirection: 'asc' }).records), ['TXN-000001', 'TXN-000002', 'TXN-000003'])
assert.deepEqual(ids(run({ sortField: 'amount' }).records), ['TXN-000002', 'TXN-000003', 'TXN-000001'])
assert.equal(run({ query: '  dEmO cAfE  ' }).matchingCount, 2)
assert.equal(run({ query: 'txn-000002' }).matchingCount, 1)
assert.equal(run({ query: 'dining' }).matchingCount, 0)
assert.equal(run({ query: 'Demo  Cafe' }).matchingCount, 0)
assert.equal(run({ query: '   ' }).matchingCount, 3)
assert.equal(run({ statuses: ['success', 'failed'], types: ['debit'], query: 'cafe' }).matchingCount, 1)
assert.equal(run({ statuses: ['pending'], types: ['credit'] }).matchingCount, 0)
assert.deepEqual(ids(fixture), ['TXN-000003', 'TXN-000002', 'TXN-000001'])
assert.equal(formatAmount(12345), '₹123.45')
assert.equal(formatAmount(0), '₹0.00')
assert.equal(formatAmount(10000000), '₹1,00,000.00')
assert.equal(formatDate('2025-01-01'), '01 Jan 2025')
assert.equal(formatDate('2025-12-31'), '31 Dec 2025')

for (const size of datasetSizes) {
  const records = generateTransactions({ version: 1, seed: 42, size })
  for (const sortField of ['date', 'amount'] as const) for (const sortDirection of ['asc', 'desc'] as const) {
    const processed = processTransactions(records, { ...defaultSelections, sortField, sortDirection })
    assert.equal(processed.matchingCount, size)
    assert.equal(new Set(ids(processed.records)).size, size)
    for (let i = 1; i < size; i++) {
      const a = processed.records[i - 1], b = processed.records[i]
      if (a[sortField] === b[sortField]) assert.ok(a.id < b.id)
      else assert.ok(sortDirection === 'asc' ? a[sortField] < b[sortField] : a[sortField] > b[sortField])
    }
    assert.strictEqual(processed.records[0], records[Number(processed.records[0].id.slice(4)) - 1])
  }
  // Headless range/identity checks only: these do not prove mounted DOM or accessibility.
  const ordered = processTransactions(records, defaultSelections).records
  for (const target of [0, Math.floor(size / 2), size - 1]) {
    const virtualizer = new Virtualizer({
      count: size, getScrollElement: () => null, getItemKey: index => ordered[index].id,
      estimateSize: () => 48, overscan: 5, initialRect: { height: 576, width: 1150 },
      initialOffset: Math.min(target * 48, size * 48 - 576),
      observeElementRect: () => undefined, observeElementOffset: () => undefined, scrollToFn: () => undefined,
    })
    const items = virtualizer.getVirtualItems()
    assert.ok(items.length <= 23)
    assert.ok(items.some(item => item.index === target))
    for (const item of items) assert.equal(item.key, ordered[item.index].id)
    virtualizer.resizeItem(target, 96)
    assert.equal(virtualizer.getTotalSize(), size * 48 + 48)
    assert.equal(virtualizer.getVirtualItems().find(item => item.index === target)?.size, 96)
  }
  console.log(`PASS ${size}: headless first/middle/last virtual ranges, bounded range size, stable IDs and dynamic sizing`)
  const selections = { ...defaultSelections, query: '  DEMO  ', statuses: ['success', 'pending'] as const, types: ['debit'] as const }
  const expected = records.filter(row => row.merchant.toLowerCase().includes('demo') && row.status !== 'failed' && row.type === 'debit')
  assert.deepEqual(new Set(ids(processTransactions(records, selections).records)), new Set(ids(expected)))
  assert.equal(processTransactions(records, { ...defaultSelections, query: 'does-not-exist' }).matchingCount, 0)
  assert.equal(records[0].id, 'TXN-000001')
  console.log(`PASS ${size}: search/filter composition, both sort fields/directions, ties, count, reference reuse, empty results`)
}
let state = explorerReducer(initialExplorerState, { type: 'select', selections: { query: 'cafe', types: ['debit'], sortField: 'amount' } })
const previous = state
state = explorerReducer(state, { type: 'request-dataset', size: 50000 })
assert.equal(state.size, 10000)
assert.equal(state.datasetRevision, 0)
assert.equal(state.pendingSize, 50000)
assert.deepEqual(explorerReducer(state, { type: 'cancel-dataset' }), previous)
state = explorerReducer(state, { type: 'confirm-dataset' })
assert.equal(state.size, 50000)
assert.strictEqual(state.selections, previous.selections)
assert.equal(state.datasetRevision, 1)
state = explorerReducer(state, { type: 'select', selections: { query: 'shop' } })
assert.equal(state.pendingSize, null)
state = explorerReducer(state, { type: 'reset' })
assert.deepEqual(state.selections, defaultSelections)
assert.equal(state.size, 50000)
assert.equal(state.pendingSize, null)
state = explorerReducer(state, { type: 'request-dataset', size: 100000 })
assert.equal(state.size, 50000)
assert.equal(state.pendingSize, 100000)
state = explorerReducer(state, { type: 'cancel-dataset' })
state = explorerReducer(state, { type: 'request-dataset', size: 10000 })
assert.equal(state.datasetRevision, 2)
state = explorerReducer(state, { type: 'request-dataset', size: 50000 })
assert.equal(state.pendingSize, 50000)
state = explorerReducer(state, { type: 'confirm-dataset' })
assert.equal(state.datasetRevision, 3)
assert.equal(state.mode, 'normal')
console.log('PASS fixture semantics, calendar/INR formatting, immutable source, reducer confirmation/cancel/reset/continuity and activation revisions')

for (const size of datasetSizes) {
  let modeState = explorerReducer(initialExplorerState, { type: 'request-mode', mode: 'optimized' })
  modeState = explorerReducer(modeState, { type: 'request-dataset', size })
  modeState = explorerReducer(modeState, { type: 'select', selections: { query: 'shop', statuses: ['pending'], types: ['debit'], sortField: 'amount', sortDirection: 'asc' } })
  assert.equal(modeState.size, size)
  assert.equal(modeState.pendingSize, null)
  const optimized = modeState
  modeState = explorerReducer(modeState, { type: 'request-mode', mode: 'normal' })
  if (size !== 10000) {
    assert.equal(modeState.mode, 'optimized')
    assert.equal(modeState.pendingMode, 'normal')
    assert.deepEqual(explorerReducer(modeState, { type: 'cancel-dataset' }), optimized)
    modeState = explorerReducer(modeState, { type: 'confirm-dataset' })
  }
  assert.equal(modeState.mode, 'normal')
  assert.strictEqual(modeState.selections, optimized.selections)
  assert.equal(modeState.datasetRevision, optimized.datasetRevision)
  modeState = explorerReducer(modeState, { type: 'request-mode', mode: 'optimized' })
  assert.deepEqual(modeState, optimized)
  const reset = explorerReducer(modeState, { type: 'reset' })
  assert.equal(reset.mode, 'optimized')
  assert.equal(reset.size, size)
  assert.deepEqual(reset.selections, defaultSelections)
}
console.log('PASS mode round-trips at all sizes, pending Normal activation/cancellation, unchanged dataset revision, and reset continuity')
