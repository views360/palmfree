import { describe, expect, it } from 'vitest'
import { buildIndex, EMPTY_FILTERS, facetCounts, runSearch } from '../src/lib/search'
import data from '../public/data/products.json'
import type { Product } from '../src/types'

const products = data.products as Product[]
const index = buildIndex(products)

describe('search', () => {
  it('finds by brand with a typo', () => {
    const r = runSearch(products, index, { ...EMPTY_FILTERS, q: 'chocolonly' })
    expect(r[0]?.brand).toBe("Tony's Chocolonely")
  })
  it('filters by shop', () => {
    const r = runSearch(products, index, { ...EMPTY_FILTERS, shop: 'Lidl' })
    expect(r).toHaveLength(2)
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
