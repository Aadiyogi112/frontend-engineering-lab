const destinations = [
  { id: 'overview', label: 'Overview' },
  { id: 'transaction-explorer', label: 'Transaction Explorer' },
  { id: 'benchmarks', label: 'Benchmarks' },
] as const

export type SectionId = (typeof destinations)[number]['id']

interface SidebarProps {
  activeSection: SectionId
  onNavigate?: (section: SectionId) => void
}

function Sidebar({ activeSection, onNavigate }: SidebarProps) {
  return (
    <nav aria-label="Main navigation" className={onNavigate ? '' : 'sticky top-0 px-4 py-8'}>
      <p className="mb-5 hidden px-3 text-sm font-semibold tracking-wide lg:block">FRONTEND ENGINEERING LAB</p>
      <ul className="space-y-2">
        {destinations.map(({ id, label }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={activeSection === id ? 'location' : undefined}
              onClick={(event) => {
                if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                if (onNavigate) onNavigate(id)
                else document.getElementById(id)?.focus({ preventScroll: true })
              }}
              className={`flex min-h-11 items-center rounded-lg border-l-4 px-3 py-2 text-sm ${
                activeSection === id
                  ? 'border-accent bg-selection font-semibold'
                  : 'border-transparent text-muted hover:bg-hover hover:text-foreground'
              }`}
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export default Sidebar
