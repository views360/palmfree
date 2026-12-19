import { describe, expect, it } from 'vitest'
import { extractIngredients, tidy } from '../src/lib/ocr'
import { findFlags } from '../src/lib/ingredients'

// Text recognised by Tesseract from a test label photo.
const LABEL = "Oat & Raisin Biscuits\n\nINGREDIENTS: Wholemeal Oats (34%), Wheat Flour (Wheat Flour, Calcium\nCarbonate, Iron, Niacin, Thiamin), Raisins (18%), Vegetable Fat (Shea,\nSunflower), Demerara Sugar, Golden Syrup, Partially Inverted Sugar\n\nSyrup, Raising Agents (Sodium Bicarbonate, Ammonium Bicarbonate),\nEmulsifier (Mono- and Diglycerides of Fatty Acids), Salt, Cinnamon.\n\nFor allergens, including cereals containing gluten, see ingredients in bold.\n\nMay contain traces of nuts and milk.\n\nStore in a cool, dry place. Best before: see front of pack.\n"

describe('extractIngredients', () => {
  it('keeps only the ingredients list from a whole label', () => {
    const r = extractIngredients(LABEL)
    expect(r.startsWith('Wholemeal Oats (34%)')).toBe(true)
    expect(r.endsWith('Salt, Cinnamon.')).toBe(true)
    expect(r).not.toMatch(/allergens|May contain|Store in/)
    expect(r).not.toMatch(/\n/)
  })
  it('flags the emulsifier but not vegetable fat that names its plants', () => {
    const f = findFlags(extractIngredients(LABEL))
    expect(f.palm).toEqual([])
    expect(f.caution).toEqual(['Mono- and diglycerides'])
  })
  it('copes with a misread heading and hyphenated line breaks', () => {
    expect(extractIngredients('lngredients; Sugar, veget-\nable oil, salt\nNutrition per 100g')).toBe('Sugar, vegetable oil, salt.')
  })
  it('returns all the text when there is no heading', () => {
    expect(extractIngredients('Sugar, cocoa butter,\nmilk powder')).toBe('Sugar, cocoa butter, milk powder')
  })
  it('tidies spacing', () => {
    expect(tidy('Flour ( wheat ) , salt')).toBe('Flour (wheat), salt')
  })
})
