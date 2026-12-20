import { href } from '../lib/router'

export function Wordmark() {
  return (
    <a href={href('/')} className="inline-flex items-baseline gap-1.5 font-display text-2xl font-bold tracking-[-0.03em]">
      <span aria-hidden="true" className="inline-block h-3.5 w-3.5 translate-y-[1px] rounded-[2px] bg-ticket ring-1 ring-ink/20" />
      palmfree
    </a>
  )
}

export function Layout({ path, children }: { path: string; children: React.ReactNode }) {
  const nav = [
    { to: '/', label: 'Search' },
    { to: '/about', label: 'About' },
  ]
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:m-2 focus:rounded focus:bg-card focus:p-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Wordmark />
          <nav className="flex items-center gap-1 sm:gap-3">
            {nav.map((n) => (
              <a
                key={n.to}
                href={href(n.to)}
                aria-current={path === n.to ? 'page' : undefined}
                className="hidden rounded px-2 py-1 text-ink-soft hover:text-ink aria-[current=page]:text-ink aria-[current=page]:underline sm:inline"
              >
                {n.label}
              </a>
            ))}
            <a href={href('/submit')} className="btn-primary py-2 text-[0.95rem]">
              Add a product
            </a>
          </nav>
        </div>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-4 py-6 text-sm text-ink-soft">
          <p>Every entry is checked against a photo of its ingredients before it appears here.</p>
          <p className="flex gap-4">
            <a className="underline" href={href('/about')}>
              About and privacy
            </a>
            <a className="underline" href={href('/contact')}>
              Contact
            </a>
            <a className="underline" href={href('/submit')}>
              Add a product
            </a>
          </p>
        </div>
      </footer>
    </div>
  )
}
