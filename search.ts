import MiniSearch from 'minisearch'
import type { Product } from '../types'

export type Filters = {
  q: string
  shop: string
  section: string
  type: string
  brand: string
  seasonal: '' | 'only' | 'exclude'
  hideCaution: boolean
}

export const EMPTY_FILTERS: Filters = {
  q: '',
  shop: '',
  section: '',
  type: '',
  brand: '',
  seasonal: '',
  hideCaution: false,
}

type Doc = {
  id: string
  name: string
  brand: string
  type: string
  subtype: string
  shops: string
  sections: string
  season: string
}

export function buildIndex(products: Product[]): MiniSearch<Doc> {
  const index = new MiniSearch<Doc>({
    fields: ['name', 'brand', 'type', 'subtype', 'shops', 'sections', 'season'],
    storeFields: ['id'],
    searchOptions: {
      boost: { name: 3, brand: 2, subtype: 1.5 },
      fuzzy: 0.2,
      prefix: true,
      combineWith: 'AND',
    },
  })
  index.addAll(
    products.map((p) => ({
      id: p.id,
      name: p.name,
      brand: [p.brand, p.ownBrandOf].filter(Boolean).join(' '),
      type: p.type,
      subtype: p.subtype ?? '',
      shops: p.listings.map((l) => l.shop).join(' '),
      sections: p.listings.map((l) => [l.section, l.aisleSign].filter(Boolean).join(' ')).join(' '),
      season: p.seasonal ? `seasonal ${p.season ?? ''}` : '',
    })),
  )
  return index
}

function matchesFilters(p: Product, f: Filters, ignore?: keyof Filters): boolean {
  if (ignore !== 'shop' && f.shop && !p.listings.some((l) => l.shop === f.shop)) return false
  if (ignore !== 'section' && f.section && !p.listings.some((l) => l.section === f.section)) return false
  if (ignore !== 'type' && f.type && p.type !== f.type) return false
  if (ignore !== 'brand' && f.brand && p.brand !== f.brand) return false
  if (ignore !== 'seasonal' && f.seasonal === 'only' && !p.seasonal) return false
  if (ignore !== 'seasonal' && f.seasonal === 'exclude' && p.seasonal) return false
  if (ignore !== 'hideCaution' && f.hideCaution && (p.caution?.length ?? 0) > 0) return false
  return true
}

/** Products matching the search words, before filters, in relevance order. */
function textMatches(products: Product[], index: MiniSearch<Doc>, q: string): Product[] {
  const query = q.trim()
  if (!query) return [...products].sort(byNewest)
  const byId = new Map(products.map((p) => [p.id, p]))
  return index
    .search(query)
    .map((r) => byId.get(r.id as string))
    .filter((p): p is Product => Boolean(p))
}

export function byNewest(a: Product, b: Product): number {
  return (b.addedAt ?? '').localeCompare(a.addedAt ?? '') || a.name.localeCompare(b.name)
}

export function runSearch(products: Product[], index: MiniSearch<Doc>, f: Filters): Product[] {
  return textMatches(products, index, f.q).filter((p) => matchesFilters(p, f))
}

/**
 * Counts for each option of a filter, given every other filter, so the
 * dropdowns can show "Lidl (12)" and hide options that would return nothing.
 */
export function facetCounts(
  products: Product[],
  index: MiniSearch<Doc>,
  f: Filters,
  key: 'shop' | 'section' | 'type' | 'brand',
): Map<string, number> {
  const counts = new Map<string, number>()
  for (const p of textMatches(products, index, f.q)) {
    if (!matchesFilters(p, f, key)) continue
    const values =
      key === 'shop'
        ? new Set(p.listings.map((l) => l.shop))
        : key === 'section'
          ? new Set(p.listings.map((l) => l.section))
          : new Set([key === 'type' ? p.type : p.brand])
    for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  }
  return counts
}

export function filtersFromParams(params: URLSearchParams): Filters {
  const seasonal = params.get('seasonal')
  return {
    q: params.get('q') ?? '',
    shop: params.get('shop') ?? '',
    section: params.get('section') ?? '',
    type: params.get('type') ?? '',
    brand: params.get('brand') ?? '',
    seasonal: seasonal === 'only' || seasonal === 'exclude' ? seasonal : '',
    hideCaution: params.get('caution') === 'hide',
  }
}

export function filtersToParams(f: Filters): URLSearchParams {
  const p = new URLSearchParams()
  if (f.q) p.set('q', f.q)
  if (f.shop) p.set('shop', f.shop)
  if (f.section) p.set('section', f.section)
  if (f.type) p.set('type', f.type)
  if (f.brand) p.set('brand', f.brand)
  if (f.seasonal) p.set('seasonal', f.seasonal)
  if (f.hideCaution) p.set('caution', 'hide')
  return p
}
