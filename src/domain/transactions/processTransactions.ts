import type { Transaction } from './transaction.ts'

export interface TransactionSelections {
  readonly query: string
  readonly statuses: readonly Transaction['status'][]
  readonly types: readonly Transaction['type'][]
  readonly sortField: 'date' | 'amount'
  readonly sortDirection: 'asc' | 'desc'
}

export const defaultSelections: TransactionSelections = {
  query: '', statuses: [], types: [], sortField: 'date', sortDirection: 'desc',
}

/** Shared by rendering implementations. Never sorts the cached source in place. */
export function processTransactions(records: readonly Transaction[], selections: TransactionSelections) {
  const query = selections.query.trim().toLowerCase()
  const rows = records.filter(row =>
    (!query || row.merchant.toLowerCase().includes(query) || row.id.toLowerCase().includes(query)) &&
    (!selections.statuses.length || selections.statuses.includes(row.status)) &&
    (!selections.types.length || selections.types.includes(row.type)),
  )
  const direction = selections.sortDirection === 'asc' ? 1 : -1
  rows.sort((a, b) => {
    const left = a[selections.sortField]
    const right = b[selections.sortField]
    const primary = left < right ? -1 : left > right ? 1 : 0
    // Ascending code-unit ID order for ties, independent of primary direction.
    return primary * direction || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  })
  return { records: rows as readonly Transaction[], matchingCount: rows.length }
}
