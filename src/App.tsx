import { useState } from 'react'
import BenchmarkPanel from './features/benchmarks/BenchmarkPanel'
import AppShell from './components/layout/AppShell'
import TransactionExplorer from './features/transaction-explorer/TransactionExplorer'

function App() {
  const [benchmarkBusy, setBenchmarkBusy] = useState(false)
  return (
    <AppShell>
      <TransactionExplorer benchmarkBusy={benchmarkBusy} />
      <BenchmarkPanel onBusyChange={setBenchmarkBusy} />
    </AppShell>
  )
}

export default App
