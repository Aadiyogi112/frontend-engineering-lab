import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import type { Transaction } from '../../domain/transactions/transaction.ts'
import type { TransactionSelections } from '../../domain/transactions/processTransactions.ts'
import { formatAmount, formatDate } from '../../domain/transactions/formatTransaction.ts'

interface Props {
  records: readonly Transaction[]
  size: number
  selections: TransactionSelections
  onSort: (field: 'date' | 'amount') => void
}

/** Rendering-only experiment: the controller supplies the same processed records as Normal. */
export default function OptimizedTransactionTable({ records, size, selections, onSort }: Props) {
  'use no memo'

  const scrollRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLTableSectionElement>(null)
  const [headerHeight, setHeaderHeight] = useState(0)
  const getItemKey = useCallback((index: number) => records[index].id, [records])
  // TanStack Virtual is intentionally mutable; this component is opted out of compiler memoization above.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLTableRowElement>({
    count: records.length,
    getScrollElement: () => scrollRef.current,
    getItemKey,
    estimateSize: () => 48,
    overscan: 5,
    scrollMargin: headerHeight,
    scrollPaddingStart: headerHeight,
    // CSS grid rows have no native table border sizing ambiguity (including Firefox).
    measureElement: element => element.getBoundingClientRect().height,
  })

  useLayoutEffect(() => {
    const header = headerRef.current!
    let dimensions = ''
    const observer = new ResizeObserver(() => {
      setHeaderHeight(header.getBoundingClientRect().height)
      const rect = header.getBoundingClientRect()
      const nextDimensions = `${rect.width}:${rect.height}`
      if (nextDimensions !== dimensions) {
        dimensions = nextDimensions
        virtualizer.measure()
      }
    })
    observer.observe(header)
    return () => observer.disconnect()
  }, [virtualizer])

  const { query, sortField, sortDirection, statuses, types } = selections
  useLayoutEffect(() => {
    // A new array from shared processing alone must not reset scrolling.
    scrollRef.current?.scrollTo({ top: 0, behavior: 'instant' })
  }, [size, query, sortField, sortDirection, statuses, types])

  function sortableHeader(field: 'date' | 'amount', label: string) {
    const active = selections.sortField === field
    const next = active && selections.sortDirection === 'asc' ? 'descending' : 'ascending'
    return <th role="columnheader" scope="col" aria-sort={active ? (selections.sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}>
      <button className="table-sort" onClick={() => onSort(field)} aria-label={`${label}: sort ${next}`}>
        {label}{active ? selections.sortDirection === 'asc' ? ' ↑' : ' ↓' : ' ↕'}
      </button>
    </th>
  }

  return (
    <>
      <p id="optimized-scroll-hint" className="text-sm text-muted">Scroll horizontally for all eight fields. Focus the table region and use arrow keys or Page Up/Down to explore all matching transactions; Home/End reaches the first/last record. Only nearby rows are mounted.</p>
      <div ref={scrollRef} role="region" aria-label="Optimized transaction table" aria-describedby="optimized-scroll-hint"
        tabIndex={0} className="scroll-region transaction-scroll" onKeyDown={event => {
          if (event.target !== event.currentTarget || event.altKey || event.metaKey) return
          if (event.key === 'Home' || event.key === 'End') {
            event.preventDefault()
            virtualizer.scrollToIndex(event.key === 'Home' ? 0 : records.length - 1, { align: event.key === 'Home' ? 'start' : 'end' })
          }
        }}>
        <table role="table" aria-rowcount={records.length + 1} aria-colcount={8} className="transaction-table virtual-transaction-table">
          <caption className="sr-only">Optimized mode · {size.toLocaleString('en-IN')} transaction dataset · {records.length.toLocaleString('en-IN')} matching transactions</caption>
          <thead ref={headerRef} role="rowgroup"><tr role="row" aria-rowindex={1}>
            <th role="columnheader" scope="col">ID</th>{sortableHeader('date', 'Date')}<th role="columnheader" scope="col">Merchant</th><th role="columnheader" scope="col">Category</th><th role="columnheader" scope="col">Type</th>{sortableHeader('amount', 'Amount')}<th role="columnheader" scope="col">Status</th><th role="columnheader" scope="col">Payment method</th>
          </tr></thead>
          <tbody role="rowgroup" style={{ height: virtualizer.getTotalSize() }}>
            {virtualizer.getVirtualItems().map(item => {
              const row = records[item.index]
              return <tr role="row" aria-rowindex={item.index + 2} key={item.key} data-index={item.index}
                ref={virtualizer.measureElement} style={{ transform: `translateY(${item.start - headerHeight}px)` }}>
                <td role="cell" className="font-mono">{row.id}</td><td role="cell"><time dateTime={row.date}>{formatDate(row.date)}</time></td>
                <td role="cell">{row.merchant}</td><td role="cell" className="capitalize">{row.category}</td>
                <td role="cell">{row.type === 'credit' ? 'Credit · Incoming' : 'Debit · Outgoing'}</td>
                <td role="cell" className="amount-cell">{formatAmount(row.amount)}</td><td role="cell"><span className="status-badge" data-status={row.status}>{row.status}</span></td>
                <td role="cell">{row.paymentMethod === 'card' ? 'Card' : row.paymentMethod === 'bank-transfer' ? 'Bank transfer' : 'UPI'}</td>
              </tr>
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
