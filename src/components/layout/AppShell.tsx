import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import Header from './Header'
import Sidebar from './Sidebar'
import type { SectionId } from './Sidebar'

function getSectionId(hash: string): SectionId | undefined {
  const id = hash.slice(1)
  if (id === 'overview' || id === 'transaction-explorer' || id === 'benchmarks') return id
}

interface AppShellProps {
  children: ReactNode
}

function AppShell({ children }: AppShellProps) {
  const [activeSection, setActiveSection] = useState<SectionId>(() => getSectionId(window.location.hash) ?? 'overview')
  const drawerRef = useRef<HTMLDialogElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const desktopNavRef = useRef<HTMLDivElement>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)')
    function closeOnDesktop() {
      const drawer = drawerRef.current
      if (!desktop.matches || !drawer?.open) return
      drawer.close()
      desktopNavRef.current?.querySelector<HTMLElement>('[aria-current="location"]')?.focus({ preventScroll: true })
    }
    desktop.addEventListener('change', closeOnDesktop)
    return () => desktop.removeEventListener('change', closeOnDesktop)
  }, [])

  useEffect(() => {
    function focusDestination() {
      const id = window.location.hash.slice(1)
      document.getElementById(id)?.focus({ preventScroll: true })
    }

    function handleHashChange() {
      const section = getSectionId(window.location.hash)
      if (section) setActiveSection(section)
      else if (!window.location.hash) setActiveSection('overview')
      focusDestination()
    }

    // Support direct section links and browser Back/Forward as well as clicks.
    focusDestination()
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  return (
    <>
      <a
        href="#main-content"
        onClick={(event) => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          document.getElementById('main-content')?.focus({ preventScroll: true })
        }}
        className="sr-only z-10 rounded-lg bg-surface px-4 py-3 font-semibold focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        Skip to main content
      </a>
      <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] lg:grid-cols-[224px_minmax(0,1fr)]">
        <div className="min-w-0 lg:col-start-2">
          <Header navigation={<button ref={triggerRef} type="button" className="explorer-button lg:hidden"
            aria-haspopup="dialog" aria-controls="section-navigation" aria-expanded={drawerOpen}
            onClick={() => { drawerRef.current?.showModal(); setDrawerOpen(true) }}>Menu</button>} />
        </div>
        <div ref={desktopNavRef} className="hidden min-w-0 border-r border-subtle bg-surface lg:col-start-1 lg:row-start-1 lg:row-span-2 lg:block">
          <Sidebar activeSection={activeSection} />
        </div>
        <main id="main-content" tabIndex={-1} className="min-w-0 px-4 py-6 sm:px-6 lg:col-start-2 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-[1600px] space-y-8">{children}</div>
        </main>
      </div>
      <dialog ref={drawerRef} id="section-navigation" aria-labelledby="section-navigation-title"
        className="navigation-drawer" onClose={() => setDrawerOpen(false)}
        onCancel={event => { event.preventDefault(); drawerRef.current?.close(); triggerRef.current?.focus() }}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="section-navigation-title" className="text-xl font-semibold">Navigation</h2>
          <button type="button" autoFocus className="explorer-button"
            onClick={() => { drawerRef.current?.close(); triggerRef.current?.focus() }}>Close</button>
        </div>
        <Sidebar activeSection={activeSection} onNavigate={id => {
          drawerRef.current?.close()
          document.getElementById(id)?.focus({ preventScroll: true })
        }} />
      </dialog>
    </>
  )
}

export default AppShell
