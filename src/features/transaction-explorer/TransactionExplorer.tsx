import { useEffect, useReducer, useState } from 'react'
import { datasetSizes } from '../../datasets/types.ts'
import { processTransactions } from '../../domain/transactions/processTransactions.ts'
import { explorerReducer, initialExplorerState } from './explorerReducer.ts'
import { useDataset } from './useDataset.ts'
import ExplorerControls from './ExplorerControls.tsx'
import LargeDatasetDialog from './LargeDatasetDialog.tsx'
import OptimizedTransactionTable from './OptimizedTransactionTable.tsx'
import NormalTransactionTable from './NormalTransactionTable.tsx'

function ResultAnnouncement({ message }: { message: string }) {
  const [announcement, setAnnouncement] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => setAnnouncement(message), 350)
    return () => window.clearTimeout(timer)
  }, [message])
  return <p role="status" className="sr-only">{announcement}</p>
}

export default function TransactionExplorer({ benchmarkBusy = false }: { benchmarkBusy?: boolean }) {
  const [state, dispatch] = useReducer(explorerReducer, initialExplorerState)
  const { result, retry } = useDataset(state.size, state.datasetRevision, !benchmarkBusy)
  const processed = !benchmarkBusy && state.mode !== 'compare' && result?.status === 'ready' ? processTransactions(result.dataset.records, state.selections) : null
  const countMessage = processed
    ? `Matching ${processed.matchingCount.toLocaleString('en-IN')} of ${state.size.toLocaleString('en-IN')} transactions`
    : result?.status === 'error' ? '' : `Preparing ${state.size.toLocaleString('en-IN')} transactions`

  const ActiveTable = state.mode === 'normal' ? NormalTransactionTable : OptimizedTransactionTable

  return (
    <>
      <section aria-labelledby="overview" className="space-y-4">
        <h2 id="overview" tabIndex={-1} className="section-heading">Overview</h2>
        <div className="content-panel space-y-5">
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted">Synthetic data · Engineering lab</p>
            <h3 className="text-xl font-semibold tracking-tight">Explore the cost of rendering at scale</h3>
            <p className="max-w-3xl text-sm text-muted sm:text-base">Explore deterministic financial transactions with the all-row Normal baseline or virtualized Optimized table. Dataset preparation runs in a Web Worker; transaction processing and rendering run on the main thread.</p>
          </div>
          <fieldset disabled={benchmarkBusy} className="grid min-w-0 gap-4 border-t border-subtle pt-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"><legend className="sr-only">Dataset and viewing mode</legend>
            <label className="min-w-0 text-sm font-medium">Dataset<select className="explorer-input" value={state.size} onChange={e => {
              const size = datasetSizes.find(value => value === Number(e.target.value))
              if (size) dispatch({ type: 'request-dataset', size })
            }}>{datasetSizes.map(size => <option key={size} value={size}>{size.toLocaleString('en-IN')} transactions</option>)}</select></label>
            <fieldset className="min-w-0"><legend className="mb-1 text-sm font-medium">Viewing mode</legend>
              <div className="grid grid-cols-3 gap-1.5">
                {(['normal', 'optimized', 'compare'] as const).map(mode => (
                  <label key={mode} className="mode-option">
                    <input type="radio" name="mode" checked={state.mode === mode} className="sr-only"
                      onChange={() => dispatch({ type: 'request-mode', mode })} />
                    <span className="capitalize">{mode}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </fieldset>
          <p className="performance-caution">Normal renders every matching row. Large datasets may make the browser unresponsive; even 10K can be slow. Optimized renders visible rows plus overscan; both modes expose every match.</p>
          <p className="text-sm text-muted">Benchmarks retain their recorded configuration. Use Compare to inspect results below without an explorer table.</p>
        </div>
      </section>

      <section aria-labelledby="transaction-explorer" className="space-y-4">
        <h2 id="transaction-explorer" tabIndex={-1} className="section-heading">Transaction Explorer</h2>
        <div className="content-panel space-y-5">
          <fieldset disabled={benchmarkBusy} className="min-w-0"><legend className="sr-only">Explorer selections</legend><ExplorerControls selections={state.selections}
            onChange={selections => dispatch({ type: 'select', selections })} onReset={() => dispatch({ type: 'reset' })} /></fieldset>
          {!benchmarkBusy && <ResultAnnouncement message={state.mode === 'compare' ? 'Compare mode; explorer selections retained.' : countMessage} />}
          <div aria-busy={!result && !benchmarkBusy} className="min-w-0 space-y-3 border-t border-subtle pt-4">
            {benchmarkBusy && <p>Explorer paused; settings are held constant during the benchmark.</p>}
            {!benchmarkBusy && state.mode === 'compare' && <p>Selections are retained above. Recorded comparisons appear in Benchmarks; choose Normal or Optimized to resume exploration.</p>}
            {!benchmarkBusy && state.mode !== 'compare' && !result && <p>{countMessage}. Dataset preparation is separate from table rendering.</p>}
            {!benchmarkBusy && result?.status === 'error' && <div className="error-panel">
              <p role="alert">Unable to prepare {state.size.toLocaleString('en-IN')} transactions: {result.message}</p>
              <button className="explorer-button mt-3" onClick={retry}>Retry preparation</button>
            </div>}
            {processed && <>
              <p className="font-semibold tabular-nums">{countMessage}</p>
              {processed.matchingCount === 0 ? <div className="py-6">
                <h3 className="font-semibold">No transactions match these selections</h3>
                <p className="mt-2 text-muted">Adjust the search or filters above, or reset the explorer.</p>
                <button className="explorer-button mt-3" onClick={() => dispatch({ type: 'reset' })}>Reset explorer</button>
              </div> : <ActiveTable records={processed.records} size={state.size} selections={state.selections}
                onSort={sortField => dispatch({ type: 'select', selections: {
                  sortField, sortDirection: state.selections.sortField === sortField && state.selections.sortDirection === 'asc' ? 'desc' : 'asc',
                } })} />}
            </>}
          </div>
        </div>
      </section>
      {state.pendingSize !== null && <LargeDatasetDialog size={state.pendingSize}
        onContinue={() => dispatch({ type: 'confirm-dataset' })} onCancel={() => dispatch({ type: 'cancel-dataset' })} />}
    </>
  )
}
