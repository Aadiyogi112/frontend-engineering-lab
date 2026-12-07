import { lazy, Suspense, useState } from 'react'
import AppShell from './components/layout/AppShell'
import TransactionExplorer from './features/transaction-explorer/TransactionExplorer'

const BenchmarkPanel = lazy(() => import('./features/benchmarks/BenchmarkPanel.tsx'))

function App() {
  const [benchmarkBusy, setBenchmarkBusy] = useState(false)
  return (
    <AppShell>
      <TransactionExplorer benchmarkBusy={benchmarkBusy} />
      <Suspense fallback={<section id="benchmarks" aria-label="Benchmarks" aria-busy="true" className="content-panel text-sm text-muted">Loading benchmark tools…</section>}>
        <BenchmarkPanel onBusyChange={setBenchmarkBusy} />
      </Suspense>
    </AppShell>
  )
}

export default App
