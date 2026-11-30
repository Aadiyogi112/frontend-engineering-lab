import AppShell from './components/layout/AppShell'
import TransactionExplorer from './features/transaction-explorer/TransactionExplorer'

function App() {
  return (
    <AppShell>
      <TransactionExplorer />

      <section aria-labelledby="benchmarks" className="space-y-4">
        <h2 id="benchmarks" tabIndex={-1} className="section-heading">Benchmarks</h2>
        <div className="content-panel">
          <h3 className="font-semibold">Not Measured</h3>
          <p className="mt-2 max-w-3xl text-muted">
            Benchmark execution is not implemented yet. No performance measurements
            have been collected. Future results will include workload context,
            measurement methods, and limitations.
          </p>
        </div>
      </section>
    </AppShell>
  )
}

export default App
