import type { RunConfig } from './types.ts'
export default function BenchmarkControls({ config, setConfig, busy, start, cancel, error }: {
  config: RunConfig; setConfig: (config: RunConfig) => void; busy: boolean; start: () => void; cancel: () => void; error: string
}) {
  return <div className="space-y-4">
    <fieldset disabled={busy} className="flex flex-wrap gap-4"><legend className="font-semibold">Benchmark configuration</legend>
      <label>Dataset<select className="explorer-input" value={config.size} onChange={e => setConfig({ ...config, size: Number(e.target.value) as RunConfig['size'] })}>{[10000, 50000, 100000].map(size => <option key={size} value={size}>{size.toLocaleString('en-IN')}</option>)}</select></label>
      <label>Workload<select className="explorer-input" value={config.workload} onChange={e => setConfig({ ...config, workload: e.target.value as RunConfig['workload'] })}>
        <option value="mount">Initial display (prepared records)</option><option value="search">Search merchant or ID</option><option value="sort">Sort date or amount</option><option value="filter">Filter success AND debit</option>
      </select></label>
      {config.workload === 'sort' && <><label>Sort field<select className="explorer-input" value={config.sortField} onChange={e => setConfig({ ...config, sortField: e.target.value as RunConfig['sortField'] })}><option value="date">Date</option><option value="amount">Amount</option></select></label><label>Direction<select className="explorer-input" value={config.sortDirection} onChange={e => setConfig({ ...config, sortDirection: e.target.value as RunConfig['sortDirection'] })}><option value="asc">Ascending</option><option value="desc">Descending</option></select></label></>}
      {config.workload === 'search' && <label>Exact query<input className="explorer-input" value={config.query} onChange={e => setConfig({ ...config, query: e.target.value })} /></label>}
      <label>Measured repetitions (1–10)<input className="explorer-input" type="number" min={1} max={10} value={config.repetitions} onChange={e => setConfig({ ...config, repetitions: Number(e.target.value) })} /></label>
      <label>Warm-ups per implementation (0–3)<input className="explorer-input" type="number" min={0} max={3} value={config.warmups} onChange={e => setConfig({ ...config, warmups: Number(e.target.value) })} /></label>
    </fieldset>
    <p>Both implementations run sequentially; order alternates. Start: unrestricted, date descending, scroll top/left. Each interaction first mounts this starting table outside its measured interval.</p>
    <p id="benchmark-error" role={error ? 'alert' : undefined}>{error}</p>
    {busy ? <button className="explorer-button" onClick={cancel}>Cancel benchmark</button> : <button className="explorer-button" aria-describedby="benchmark-error" onClick={start}>Review and run</button>}
  </div>
}
