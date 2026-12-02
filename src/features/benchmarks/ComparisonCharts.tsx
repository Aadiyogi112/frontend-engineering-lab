import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
export default function ComparisonCharts({ values, label, unit }: { values: { implementation: string; value: number }[]; label: string; unit: string }) {
  return <figure aria-label={`${label}, ${unit}`} className="space-y-2">
    <figcaption className="font-semibold">{label} ({unit})</figcaption>
    <div className="h-64 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={values} layout="vertical" margin={{ left: 20, right: 24 }} accessibilityLayer>
          <CartesianGrid stroke="var(--border-subtle)" />
          <XAxis type="number" domain={[0, 'auto']} stroke="var(--foreground-muted)" />
          <YAxis type="category" dataKey="implementation" width={85} stroke="var(--foreground-muted)" />
          <Tooltip contentStyle={{ background: 'var(--surface)', color: 'var(--foreground)', borderColor: 'var(--border-control)' }} />
          <Legend />
          <Bar dataKey="value" name={`${label} (${unit})`} fill="var(--accent)" isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
    <p className="text-sm text-muted">Exact values and sample ranges are in the adjacent summary table. Lower values are not proof of a causal improvement.</p>
  </figure>
}
