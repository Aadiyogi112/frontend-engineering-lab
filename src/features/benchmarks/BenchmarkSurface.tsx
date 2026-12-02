import { Component, Profiler, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode, Ref } from 'react'
import NormalTransactionTable from '../transaction-explorer/NormalTransactionTable.tsx'
import OptimizedTransactionTable from '../transaction-explorer/OptimizedTransactionTable.tsx'
import type { Transaction } from '../../domain/transactions/transaction.ts'
import type { TransactionSelections } from '../../domain/transactions/processTransactions.ts'
import type { CommitSample, Implementation } from './types.ts'

export interface SurfaceRequest {
  key: number
  implementation: Implementation
  records: readonly Transaction[]
  selections: TransactionSelections
  size: number
  acknowledge: () => void
  commit: (sample: CommitSample) => void
  fail: (error: unknown) => void
}
export interface SurfaceHandle {
  element: () => HTMLDivElement
  show: (request: SurfaceRequest) => void
  clear: () => Promise<void>
}
class TableBoundary extends Component<{ children: ReactNode; fail: (error: unknown) => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error) { this.props.fail(error) }
  render() { return this.state.failed ? <p>Measured table failed.</p> : this.props.children }
}
function CommitAcknowledgement({ request }: { request: SurfaceRequest }) {
  useLayoutEffect(() => { request.acknowledge() }, [request])
  const Table = request.implementation === 'normal' ? NormalTransactionTable : OptimizedTransactionTable
  return <Profiler id="measured-table" onRender={(_, phase, actualDuration, __, startTime, commitTime) => request.commit({ phase, actualDuration, startTime, commitTime })}>
    {request.records.length ? <Table records={request.records} size={request.size} selections={request.selections} onSort={() => {}} /> : <p>No transactions match the benchmark selections.</p>}
  </Profiler>
}
export default function BenchmarkSurface({ ref }: { ref: Ref<SurfaceHandle> }) {
  const host = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<{ request: SurfaceRequest | null }>({ request: null })
  const { request } = state
  const live = useRef(true)
  const clearing = useRef<(() => void) | null>(null)
  useImperativeHandle(ref, () => ({
    element: () => host.current!,
    show: next => { if (!live.current) throw new Error('Benchmark surface unmounted'); setState({ request: next }) },
    clear: () => new Promise<void>(resolve => { if (!live.current) { resolve(); return }; clearing.current = resolve; setState({ request: null }) }),
  }), [])
  useLayoutEffect(() => {
    if (!request) { clearing.current?.(); clearing.current = null }
  }, [state, request])
  useLayoutEffect(() => {
    live.current = true
    return () => { live.current = false; clearing.current?.(); clearing.current = null }
  }, [])
  return <div ref={host} aria-label="Benchmark table surface" inert={request !== null}>
    {request && <TableBoundary key={request.key} fail={request.fail}><CommitAcknowledgement request={request} /></TableBoundary>}
  </div>
}
