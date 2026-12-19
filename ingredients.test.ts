import { describe, expect, it } from 'vitest'
import { findFlags, highlight } from '../src/lib/ingredients'

describe('findFlags', () => {
  it('rules out palm oil and its derivatives', () => {
    expect(findFlags('Sugar, palm oil, cocoa').palm.length).toBeGreaterThan(0)
    expect(findFlags('Sugar, Palm Kernel Oil').palm.length).toBeGreaterThan(0)
    expect(findFlags('ascorbyl palmitate').palm.length).toBeGreaterThan(0)
    expect(findFlags('RSPO certified sustainable palm').palm.length).toBeGreaterThan(0)
  })
  it('flags unspecified vegetable fat as caution only', () => {
    const f = findFlags('Wheat flour, vegetable fat, salt')
    expect(f.palm).toEqual([])
    expect(f.caution).toEqual(['Unspecified vegetable oil or fat'])
  })
  it('does not flag vegetable oil that names its source', () => {
    expect(findFlags('vegetable oil (sunflower, rapeseed)').caution).toEqual([])
  })
  it('flags E471 and mono- and diglycerides', () => {
    expect(findFlags('emulsifier (E471)').caution.length).toBe(1)
    expect(findFlags('mono- and diglycerides of fatty acids').caution.length).toBe(1)
  })
  it('passes a clean list', () => {
    expect(findFlags('Cocoa mass, sugar, cocoa butter, milk powder, vanilla')).toEqual({ palm: [], caution: [] })
  })
})

describe('highlight', () => {
  it('splits text into plain and flagged pieces', () => {
    const s = highlight('Flour, palm oil, salt')
    expect(s.map((x) => x.text).join('')).toBe('Flour, palm oil, salt')
    expect(s.find((x) => x.level === 'palm')?.text).toBe('palm oil')
  })
})
