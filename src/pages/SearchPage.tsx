import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import type { Product } from '../types'
import { ProductCard } from '../components/ProductCard'
import { CanopyScene } from '../components/CanopyScene'
import {
  EMPTY_FILTERS,
  buildIndex,
  facetCounts,
  filtersFromParams,
  filtersToParams,
  byNewest,
  runSearch,
  type Filters,
} from '../lib/search'
import { href, replaceRoute } from '../lib/router'
import { useLists } from '../lib/lists'

type Props = { products: Product[]; params: URLSearchParams }

/** How many cards to show before "Show more". */
const PAGE = 24
/** How many products the home page shows under "Recently added". */
const RECENT = 8

// Remembers how far down the list you were, so "Back" from a product
// returns to the same place instead of the top of a shorter list.
const memory = new Map<string, { limit: number; y: number }>()

export function SearchPage({ products, params }: Props) {
  const index = useMemo(() => buildIndex(products), [products])
  const lists = useLists()
  const filters = filtersFromParams(params)
  const [q, setQ] = useState(filters.q)
  const sort = params.get('sort') === 'az' ? 'az' : 'default'
  const showAll = params.get('all') === '1'
  const paramKey = params.toString()
  const [limit, setLimit] = useState(() => memory.get(paramKey)?.limit ?? PAGE)

  // New search or filter: start from the top of the list again.
  const [lastKey, setLastKey] = useState(paramKey)
  if (lastKey !== paramKey) {
    setLastKey(paramKey)
    setLimit(PAGE)
  }

  // Restore the scroll position when coming back from a product page.
  useLayoutEffect(() => {
    const saved = memory.get(paramKey)
    if (saved) window.scrollTo({ top: saved.y })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // Saved in a layout effect so the position is read before the page changes
  // (a shorter page would otherwise clamp the scroll position first).
  useLayoutEffect(() => {
    const save = () => memory.set(paramKey, { limit, y: window.scrollY })
    window.addEventListener('scroll', save, { passive: true })
    return () => {
      window.removeEventListener('scroll', save)
      save()
    }
  }, [paramKey, limit])

  // Keep the typed words in the address (debounced) so searches can be shared.
  useEffect(() => {
    const t = setTimeout(() => update({ q }), 200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  function update(change: Partial<Filters>, nextSort = sort) {
    const p = filtersToParams({ ...filters, ...change })
    if (nextSort === 'az') p.set('sort', 'az')
    if (showAll) p.set('all', '1')
    replaceRoute('/', p)
  }

  const results = useMemo(() => {
    const r = runSearch(products, index, filters)
    return sort === 'az' ? [...r].sort((a, b) => a.name.localeCompare(b.name)) : r
  }, [products, index, paramKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const counts = {
    shop: facetCounts(products, index, filters, 'shop'),
    section: facetCounts(products, index, filters, 'section'),
    type: facetCounts(products, index, filters, 'type'),
    brand: facetCounts(products, index, filters, 'brand'),
  }
  const brands = [...new Set(products.map((p) => p.brand))].sort((a, b) => a.localeCompare(b))
  const active =
    filters.shop || filters.section || filters.type || filters.brand || filters.seasonal || filters.hideCaution
  const shopsWithProducts = lists.shops.filter((s) => products.some((p) => p.listings.some((l) => l.shop === s)))
  // Home view: no search words and no filters. Shows recent products and sections
  // instead of the whole list, which gets unwieldy once there are hundreds.
  const listMode = Boolean(filters.q.trim()) || Boolean(active) || showAll
  const recent = useMemo(() => [...products].sort(byNewest).slice(0, RECENT), [products])
  const sectionTiles = lists.sections.map((name) => ({ name, count: counts.section.get(name) ?? 0 })).filter((t) => t.count > 0)
  const shown = results.slice(0, limit)
  const remaining = results.length - shown.length

  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <CanopyScene className="pointer-events-none absolute right-0 bottom-0 w-[360px] opacity-30 [mask-image:linear-gradient(to_right,transparent,black_35%)] sm:w-[460px] sm:opacity-40 lg:right-[max(0px,calc(50%-36rem))] lg:w-[520px] lg:opacity-100 lg:[mask-image:linear-gradient(to_right,transparent,black_30%,black_88%,transparent)]" />
        <div className="relative mx-auto max-w-6xl px-4 pt-10 pb-8 sm:pt-14">
          <h1 className="max-w-3xl font-display text-[2.4rem] leading-[1.02] font-bold tracking-[-0.035em] sm:text-6xl">
            Is there palm oil in it? Not in anything listed here.
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-ink-soft">
            UK supermarket products made without palm oil, each checked against a photo of its ingredients label.
            Search by shop, aisle, brand or product.
          </p>
          <form
            role="search"
            className="mt-7 max-w-3xl"
            onSubmit={(e) => {
              e.preventDefault()
              update({ q })
            }}
          >
            <label htmlFor="q" className="sr-only">
              Search products
            </label>
            <div className="flex overflow-hidden rounded-md border-2 border-ink bg-card focus-within:ring-4 focus-within:ring-ticket">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-3 h-6 w-6 flex-none self-center text-ink-soft">
                <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="M15.5 15.5L21 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                id="q"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Try “dark chocolate” or “Lidl”"
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent px-3 py-3.5 text-lg outline-none placeholder:text-ink-soft/70"
              />
              {q && (
                <button type="button" onClick={() => setQ('')} className="px-4 text-ink-soft hover:text-ink">
                  Clear
                </button>
              )}
            </div>
          </form>
          {shopsWithProducts.length > 0 && !filters.q && !active && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-ink-soft">Browse a shop:</span>
              {shopsWithProducts.map((s) => (
                <button key={s} onClick={() => update({ shop: s })} className="rounded-full border border-line bg-card px-3 py-1 hover:border-ink">
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-6">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <FacetSelect label="Shop" value={filters.shop} options={lists.shops} counts={counts.shop} onChange={(v) => update({ shop: v })} />
          <FacetSelect label="Section" value={filters.section} options={lists.sections} counts={counts.section} onChange={(v) => update({ section: v })} />
          <FacetSelect label="Product type" value={filters.type} options={lists.typeNames} counts={counts.type} onChange={(v) => update({ type: v })} />
          <FacetSelect label="Brand" value={filters.brand} options={brands} counts={counts.brand} onChange={(v) => update({ brand: v })} />
          <label className="block">
            <span className="mb-1 block text-sm text-ink-soft">Seasonal</span>
            <select
              className="field py-2"
              value={filters.seasonal}
              onChange={(e) => update({ seasonal: e.target.value as Filters['seasonal'] })}
            >
              <option value="">All products</option>
              <option value="only">Seasonal only</option>
              <option value="exclude">Not seasonal</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-ink-soft">Sort</span>
            <select className="field py-2" value={sort} onChange={(e) => update({}, e.target.value)}>
              <option value="default">{filters.q ? 'Best match' : 'Newest first'}</option>
              <option value="az">A to Z</option>
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              className="h-5 w-5 accent-leaf"
              checked={filters.hideCaution}
              onChange={(e) => update({ hideCaution: e.target.checked })}
            />
            Hide products with a caution note
          </label>
          <div className="flex items-center gap-4">
            <p className="text-ink-soft" aria-live="polite">
              {results.length === 1 ? '1 product' : `${results.length} products`}
            </p>
            {(active || showAll) && (
              <button
                className="underline hover:text-ink"
                onClick={() => {
                  setQ('')
                  replaceRoute('/', filtersToParams(EMPTY_FILTERS))
                }}
              >
                {active ? 'Clear filters' : 'Back to start'}
              </button>
            )}
          </div>
        </div>

        {!listMode ? (
          <>
            <div className="mt-8 flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="font-display text-2xl font-semibold tracking-[-0.02em]">Recently added</h2>
              <button className="underline hover:text-ink" onClick={() => replaceRoute('/', new URLSearchParams({ all: '1' }))}>
                See all {products.length} products
              </button>
            </div>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {recent.map((p, i) => (
                <li key={p.id} className={i < 4 ? 'flex' : 'hidden sm:flex'}>
                  <div className="flex w-full flex-col [&>a]:flex-1">
                    <ProductCard product={p} />
                  </div>
                </li>
              ))}
            </ul>

            {sectionTiles.length > 0 && (
              <>
                <h2 className="mt-12 font-display text-2xl font-semibold tracking-[-0.02em]">Browse by section</h2>
                <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {sectionTiles.map((t) => (
                    <li key={t.name}>
                      <button
                        onClick={() => update({ section: t.name })}
                        className="flex w-full items-baseline justify-between gap-3 rounded-[3px] border border-line bg-card px-4 py-3 text-left hover:border-ink"
                      >
                        <span className="font-bold">{t.name}</span>
                        <span className="text-ink-soft">{t.count}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        ) : results.length > 0 ? (
          <>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((p) => (
                <li key={p.id} className="flex">
                  <div className="flex w-full flex-col [&>a]:flex-1">
                    <ProductCard product={p} />
                  </div>
                </li>
              ))}
            </ul>
            {remaining > 0 && (
              <div className="mt-8 flex flex-col items-center gap-2">
                <p className="text-ink-soft">
                  Showing {shown.length} of {results.length}
                </p>
                <button className="btn-quiet px-6" onClick={() => setLimit((n) => n + PAGE)}>
                  Show {Math.min(PAGE, remaining)} more
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="mt-8 max-w-xl rounded-md border border-dashed border-ink-soft/40 p-6">
            <h2 className="font-display text-2xl font-semibold">Nothing matches yet</h2>
            <p className="mt-2 text-ink-soft">
              Try fewer words or remove a filter. If you’ve found a palm-oil-free product that isn’t listed, add it with a
              photo of its ingredients.
            </p>
            <a href={href('/submit')} className="btn-primary mt-4">
              Add a product
            </a>
          </div>
        )}
      </section>
    </>
  )
}

function FacetSelect({
  label,
  value,
  options,
  counts,
  onChange,
}: {
  label: string
  value: string
  options: readonly string[]
  counts: Map<string, number>
  onChange: (v: string) => void
}) {
  // Values still on products but since removed from a list stay filterable.
  const extra = [...counts.keys()].filter((k) => !options.includes(k)).sort((a, b) => a.localeCompare(b))
  const available = [...options, ...extra].filter((o) => (counts.get(o) ?? 0) > 0 || o === value)
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-ink-soft">{label}</span>
      <select className="field py-2" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{`Any ${label.toLowerCase()}`}</option>
        {available.map((o) => (
          <option key={o} value={o}>
            {`${o} (${counts.get(o) ?? 0})`}
          </option>
        ))}
      </select>
    </label>
  )
}
