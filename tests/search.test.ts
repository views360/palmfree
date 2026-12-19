import { describe, expect, it } from 'vitest'
import { buildIndex, EMPTY_FILTERS, facetCounts, runSearch } from '../src/lib/search'
import type { Product } from '../src/types'

// Fixed sample data, so these tests don't change as real products are added.
const products: Product[] = [
  { id: 'a', brand: 'Fin Carré', ownBrandOf: 'Lidl', name: 'Fruit & Nut Milk Chocolate', type: 'Chocolate', subtype: 'Milk', seasonal: false, listings: [{ shop: 'Lidl', section: 'Confectionery & Sweets' }] },
  { id: 'b', brand: 'Rivercote', ownBrandOf: 'Lidl', name: 'Savoury Crackers', type: 'Savoury Crackers & Rice Cakes', subtype: 'Lightly Salted', seasonal: false, listings: [{ shop: 'Lidl', section: 'Crisps, Nuts & Savoury Snacks' }] },
  { id: 'c', brand: 'Divine Chocolate', name: 'Deliciously Rich Dark Chocolate', type: 'Chocolate', subtype: 'Dark', seasonal: false, listings: [{ shop: 'Asda', section: 'Confectionery & Sweets' }] },
  { id: 'd', brand: "Tony's Chocolonely", name: 'Milk Chocolate', type: 'Chocolate', subtype: 'Milk', seasonal: true, season: 'Christmas', listings: [{ shop: 'Asda', section: 'Confectionery & Sweets' }] },
]
const index = buildIndex(products)

describe('search', () => {
  it('finds by brand with a typo', () => {
    const r = runSearch(products, index, { ...EMPTY_FILTERS, q: 'chocolonly' })
    expect(r[0]?.brand).toBe("Tony's Chocolonely")
  })
  it('filters by shop', () => {
    expect(runSearch(products, index, { ...EMPTY_FILTERS, shop: 'Lidl' })).toHaveLength(2)
  })
  it('filters seasonal items', () => {
    expect(runSearch(products, index, { ...EMPTY_FILTERS, seasonal: 'only' }).map((p) => p.id)).toEqual(['d'])
  })
  it('finds own-brand products by the shop name', () => {
    const r = runSearch(products, index, { ...EMPTY_FILTERS, q: 'lidl crackers' })
    expect(r.map((p) => p.name)).toEqual(['Savoury Crackers'])
  })
  it('counts facets', () => {
    const c = facetCounts(products, index, { ...EMPTY_FILTERS, type: 'Chocolate' }, 'shop')
    expect(c.get('Asda')).toBe(2)
    expect(c.get('Lidl')).toBe(1)
  })
})

// Checks that the real product list (whatever it holds) is well formed.
describe('products.json', async () => {
  const data = (await import('../public/data/products.json')).default as { products: Product[] }
  it('has unique ids and at least one shop per product', () => {
    const ids = data.products.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const p of data.products) expect(p.listings.length).toBeGreaterThan(0)
  })
})
