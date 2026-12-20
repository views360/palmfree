import { describe, expect, it } from 'vitest'
import { withHelpers } from '../src/lib/lists'

const l = withHelpers({
  shops: ['Tesco', 'Other'],
  sections: ['Breakfast Cereals', 'Free From'],
  types: { 'Breakfast Cereal & Granola': ['Breakfast Cereals'], Porridge: ['Breakfast Cereals'], Crisps: [], Other: [] },
})

describe('lists from the Sheet', () => {
  it('offers the types linked to a section, then Other', () => {
    expect(l.typesForSection('Breakfast Cereals')).toEqual(['Breakfast Cereal & Granola', 'Porridge', 'Other'])
  })
  it('offers every type for a section with none linked', () => {
    expect(l.typesForSection('Free From')).toEqual(['Breakfast Cereal & Granola', 'Porridge', 'Crisps', 'Other'])
  })
})
