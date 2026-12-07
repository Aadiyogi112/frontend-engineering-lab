import { useId } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
export default function ComparisonCharts({ values, label, unit }: { values: { implementation: string; value: number }[]; label: string; unit: string }) {
  const captionId = useId()
  const patternId = useId()
  return <figure aria-labelledby={captionId} className="min-w-0 space-y-2 rounded-lg border border-subtle p-3 sm:p-4">
    <figcaption id={captionId} className="text-sm font-semibold">{label} ({unit})</figcaption>
    <div className="h-44 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={values} layout="vertical" margin={{ left: 0, right: 16 }} accessibilityLayer>
          <defs>
            <pattern id={patternId} width="6" height="6" patternUnits="userSpaceOnUse">
              <path d="M-1 1l2-2M0 6l6-6M5 7l2-2" stroke="var(--chart-normal)" strokeWidth="1.5" />
            </pattern>
          </defs>
          <CartesianGrid stroke="var(--chart-grid)" />
          <XAxis type="number" domain={[0, 'auto']} tickCount={4} tick={{ fill: 'var(--foreground-muted)', fontSize: 12 }} stroke="var(--foreground-muted)" />
          <YAxis type="category" dataKey="implementation" width={76} tick={{ fill: 'var(--foreground-muted)', fontSize: 12 }} stroke="var(--foreground-muted)" />
          <Tooltip cursor={{ fill: 'var(--hover-background)' }}
            contentStyle={{ background: 'var(--surface-raised)', color: 'var(--foreground)', borderColor: 'var(--border-control)', whiteSpace: 'normal', maxWidth: '12rem' }}
            labelStyle={{ color: 'var(--foreground)' }} itemStyle={{ color: 'var(--foreground)' }} isAnimationActive={false} />
          <Bar dataKey="value" name={`${label} (${unit})`} maxBarSize={32} isAnimationActive={false}>
            {values.map(({ implementation }) => <Cell key={implementation}
              fill={implementation === 'Normal' ? `url(#${patternId})` : 'var(--chart-optimized)'}
              stroke={implementation === 'Normal' ? 'var(--chart-normal)' : undefined} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
    <p className="text-sm text-muted">Exact values and sample ranges are in the adjacent summary table. Lower values are not proof of a causal improvement.</p>
  </figure>
}
