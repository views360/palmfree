// Ingredient words to look out for, shown in bold the way allergens are
// on UK labels. "palm" words rule a product out; "caution" words are often
// palm-derived and earn a caution badge.

export type Level = 'palm' | 'caution'

type Rule = { level: Level; label: string; pattern: RegExp }

export const RULES: Rule[] = [
  { level: 'palm', label: 'Palm oil or palm fat', pattern: /\bpalm(?:\s+kernel)?(?:\s+(?:oil|fat|fats|oils|stearin|olein))?\b/gi },
  { level: 'palm', label: 'Palmate, palmitate, palmitic acid', pattern: /\bpalm(?:ate|itate|itic\s+acid|olein)\b/gi },
  { level: 'palm', label: 'Elaeis guineensis (palm oil)', pattern: /\belaeis\s+guineensis\b/gi },
  { level: 'palm', label: 'RSPO or "sustainable" palm', pattern: /\bRSPO\b/g },
  {
    level: 'caution',
    label: 'Unspecified vegetable oil or fat',
    // "vegetable oil (sunflower)" names its source, so it is not flagged
    pattern: /\bvegetable\s+(?:oils?|fats?)\b(?!\s*\()/gi,
  },
  { level: 'caution', label: 'Emulsifier E471 or E472', pattern: /\bE\s?47[12][a-f]?\b/gi },
  { level: 'caution', label: 'Mono- and diglycerides', pattern: /\bmono-?\s*(?:and|&)\s*di-?glycerides\b/gi },
  { level: 'caution', label: 'Glyceryl stearate', pattern: /\bglyceryl\s+stearate\b/gi },
  { level: 'caution', label: 'Stearic acid', pattern: /\bstearic\s+acid\b/gi },
]

export type Segment = { text: string; level?: Level }

/** Split ingredients text into plain and flagged pieces, for bold display. */
export function highlight(text: string): Segment[] {
  type Hit = { start: number; end: number; level: Level }
  const hits: Hit[] = []
  for (const rule of RULES) {
    rule.pattern.lastIndex = 0
    for (const m of text.matchAll(rule.pattern)) {
      if (m.index === undefined) continue
      hits.push({ start: m.index, end: m.index + m[0].length, level: rule.level })
    }
  }
  // Keep the earliest, longest hit where hits overlap; palm beats caution.
  hits.sort((a, b) => a.start - b.start || b.end - a.end || (a.level === 'palm' ? -1 : 1))
  const kept: Hit[] = []
  for (const h of hits) {
    const last = kept.at(-1)
    if (last && h.start < last.end) continue
    kept.push(h)
  }
  const out: Segment[] = []
  let pos = 0
  for (const h of kept) {
    if (h.start > pos) out.push({ text: text.slice(pos, h.start) })
    out.push({ text: text.slice(h.start, h.end), level: h.level })
    pos = h.end
  }
  if (pos < text.length) out.push({ text: text.slice(pos) })
  return out
}

/** Which rules a piece of ingredients text triggers. */
export function findFlags(text: string): { palm: string[]; caution: string[] } {
  const palm = new Set<string>()
  const caution = new Set<string>()
  for (const rule of RULES) {
    rule.pattern.lastIndex = 0
    if (rule.pattern.test(text)) (rule.level === 'palm' ? palm : caution).add(rule.label)
  }
  return { palm: [...palm], caution: [...caution] }
}

/** The flagged words as they appear in the text, without repeats, e.g. ["vegetable fat", "E471"]. */
export function flaggedWords(text: string): { palm: string[]; caution: string[] } {
  const palm = new Map<string, string>()
  const caution = new Map<string, string>()
  for (const s of highlight(text)) {
    if (!s.level) continue
    const word = s.text.replace(/\s+/g, ' ')
    ;(s.level === 'palm' ? palm : caution).set(word.toLowerCase(), word)
  }
  return { palm: [...palm.values()], caution: [...caution.values()] }
}
