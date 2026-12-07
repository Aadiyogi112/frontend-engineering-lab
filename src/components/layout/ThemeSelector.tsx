import { useId } from 'react'
import { useTheme } from '../../theme/useTheme'

const choices = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const

export default function ThemeSelector() {
  const descriptionId = useId()
  const { preference, resolvedTheme, setPreference, persistenceAvailable, held } = useTheme()

  return (
    <div className="min-w-0 self-start sm:self-auto">
      <div role="group" aria-label="Theme" aria-describedby={descriptionId}
        className="flex w-fit max-w-full flex-wrap gap-1 rounded-xl border border-control bg-background p-1">
        {choices.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            disabled={held}
            aria-pressed={preference === value}
            onClick={() => setPreference(value)}
            className={`min-h-11 rounded-lg border px-3 py-2 text-sm ${
              preference === value
                ? 'border-accent bg-selection font-semibold text-foreground'
                : 'border-transparent text-muted enabled:hover:bg-hover enabled:hover:text-foreground'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <p id={descriptionId} aria-live="polite" className="mt-1 text-xs text-muted">
        {preference === 'system' && `Device appearance: ${resolvedTheme === 'dark' ? 'Dark' : 'Light'}. `}
        {held && 'Theme is held constant during the benchmark. '}
        {!persistenceAvailable && 'Preference applies to this session only.'}
      </p>
    </div>
  )
}
