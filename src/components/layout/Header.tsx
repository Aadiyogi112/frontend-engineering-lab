import ThemeSelector from './ThemeSelector'

function Header({ navigation }: { navigation: React.ReactNode }) {
  return (
    <header className="border-b border-subtle bg-surface px-4 py-5 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-6 gap-y-3">
        {navigation}
        <div className="min-w-0 flex-1 basis-40">
          <p className="mb-1 text-sm font-medium text-muted">Performance Command Center</p>
          <h1 className="text-2xl leading-8 font-semibold tracking-tight lg:text-[28px] lg:leading-9">
            Financial Transaction Performance Lab
          </h1>
        </div>
        <ThemeSelector />
      </div>
    </header>
  )
}

export default Header
