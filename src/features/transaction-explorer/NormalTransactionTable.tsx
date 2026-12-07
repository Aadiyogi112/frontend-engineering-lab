import type { Transaction } from '../../domain/transactions/transaction.ts'
import type { TransactionSelections } from '../../domain/transactions/processTransactions.ts'
import { formatAmount, formatDate } from '../../domain/transactions/formatTransaction.ts'

interface Props {
  records: readonly Transaction[]
  size: number
  selections: TransactionSelections
  onSort: (field: 'date' | 'amount') => void
}

/** Intentionally naive baseline: every matching record is mounted. */
export default function NormalTransactionTable({ records, size, selections, onSort }: Props) {
  function sortableHeader(field: 'date' | 'amount', label: string) {
    const active = selections.sortField === field
    const next = active && selections.sortDirection === 'asc' ? 'descending' : 'ascending'
    return <th scope="col" aria-sort={active ? (selections.sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}>
      <button className="table-sort" onClick={() => onSort(field)} aria-label={`${label}: sort ${next}`}>
        {label}{active ? selections.sortDirection === 'asc' ? ' ↑' : ' ↓' : ' ↕'}
      </button>
    </th>
  }
  return (
    <>
      <p id="table-scroll-hint" className="text-sm text-muted">Scroll horizontally for all eight fields and vertically for every matching transaction. Focus the table region to scroll with the keyboard.</p>
      <div role="region" aria-label="Normal transaction table" aria-describedby="table-scroll-hint" tabIndex={0} className="scroll-region transaction-scroll">
        <table className="transaction-table">
          <caption className="sr-only">Normal mode · {size.toLocaleString('en-IN')} transaction dataset · {records.length.toLocaleString('en-IN')} matching transactions</caption>
          <thead><tr><th scope="col">ID</th>{sortableHeader('date', 'Date')}<th scope="col">Merchant</th><th scope="col">Category</th><th scope="col">Type</th>{sortableHeader('amount', 'Amount')}<th scope="col">Status</th><th scope="col">Payment method</th></tr></thead>
          <tbody>{records.map(row => <tr key={row.id}>
            <td className="font-mono">{row.id}</td><td><time dateTime={row.date}>{formatDate(row.date)}</time></td>
            <td>{row.merchant}</td><td className="capitalize">{row.category}</td>
            <td>{row.type === 'credit' ? 'Credit · Incoming' : 'Debit · Outgoing'}</td>
            <td className="amount-cell">{formatAmount(row.amount)}</td><td><span className="status-badge" data-status={row.status}>{row.status}</span></td>
            <td>{row.paymentMethod === 'card' ? 'Card' : row.paymentMethod === 'bank-transfer' ? 'Bank transfer' : 'UPI'}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </>
  )
}
