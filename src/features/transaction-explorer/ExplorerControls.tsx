import { transactionStatuses, transactionTypes } from '../../domain/transactions/transaction.ts'
import type { TransactionSelections } from '../../domain/transactions/processTransactions.ts'

interface Props {
  selections: TransactionSelections
  onChange: (value: Partial<TransactionSelections>) => void
  onReset: () => void
}
function toggle<T>(values: readonly T[], value: T): T[] {
  return values.includes(value) ? values.filter(item => item !== value) : [...values, value]
}
export default function ExplorerControls({ selections, onChange, onReset }: Props) {
  return (
    <div className="space-y-4">
      <div className="control-grid grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <label className="sm:col-span-2">Search merchant or transaction ID
          <input type="search" value={selections.query} onChange={e => onChange({ query: e.target.value })}
            aria-describedby="search-hint" className="explorer-input" />
          <span id="search-hint" className="text-sm text-muted">Case-insensitive substring; surrounding spaces are ignored.</span>
        </label>
        <label>Sort by<select className="explorer-input" value={selections.sortField}
          onChange={e => onChange({ sortField: e.target.value as TransactionSelections['sortField'] })}>
          <option value="date">Date</option><option value="amount">Amount</option>
        </select></label>
        <label>Sort direction<select className="explorer-input" value={selections.sortDirection}
          onChange={e => onChange({ sortDirection: e.target.value as TransactionSelections['sortDirection'] })}>
          <option value="desc">Descending</option><option value="asc">Ascending</option>
        </select></label>
      </div>
      <div className="flex flex-col items-start gap-x-6 gap-y-3 sm:flex-row sm:flex-wrap sm:items-end">
        <fieldset className="min-w-0"><legend className="text-sm font-medium">Status</legend><div className="flex flex-wrap gap-x-3">
          {transactionStatuses.map(status => <label className="filter-option" key={status}>
            <input type="checkbox" checked={selections.statuses.includes(status)} onChange={() => onChange({ statuses: toggle(selections.statuses, status) })} />
            <span className="capitalize">{status}</span>
          </label>)}
        </div></fieldset>
        <fieldset className="min-w-0"><legend className="text-sm font-medium">Type</legend><div className="flex flex-wrap gap-x-3">
          {transactionTypes.map(type => <label className="filter-option" key={type}>
            <input type="checkbox" checked={selections.types.includes(type)} onChange={() => onChange({ types: toggle(selections.types, type) })} />
            {type === 'credit' ? 'Credit · Incoming' : 'Debit · Outgoing'}
          </label>)}
        </div></fieldset>
        <button className="explorer-button" onClick={onReset}>Reset explorer</button>
      </div>
      <p className="text-sm text-muted">No selected checkboxes means all values. Selected values within a filter match any; search, status and type combine.</p>
    </div>
  )
}
