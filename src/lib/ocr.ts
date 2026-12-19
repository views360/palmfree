// Reads the ingredients list from a label photo in the browser with
// Tesseract.js. Nothing is uploaded: the text recognition runs on the phone.
// The first use downloads the recognition engine and English language data
// (a few MB), after which the browser keeps them.

/** Words that usually start the text after the ingredients list on UK labels. */
const END_MARKERS = [
  /\bfor allerg/i,
  /\ballerg(?:y|en)\s+(?:advice|information)/i,
  /\bmay contain\b/i,
  /\bmade in a factory\b/i,
  /\bproduced in a\b/i,
  /\bnot suitable for\b/i,
  /\bsuitable for (?:vegetarians|vegans)\b/i,
  /\bnutrition(?:al)?\b/i,
  /\btypical values\b/i,
  /\bstor(?:e|age)\b/i,
  /\bbest before\b/i,
  /\buse by\b/i,
  /\bonce opened\b/i,
  /\bmanufactured\b/i,
  /\bpacked\s+(?:in|for|by)\b/i,
  /\bdistributed by\b/i,
  /\bwarning\b/i,
  /\bdirections\b/i,
]

/** Tidy raw recognised text: join broken lines and stray spaces. */
export function tidy(text: string): string {
  return text
    .replace(/\r/g, '')
    .replace(/(\w)-\n(\w)/g, '$1$2') // "veget-\nable" -> "vegetable"
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\s+([,.;:)])/g, '$1')
    .replace(/\(\s+/g, '(')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/**
 * Pick out the ingredients list from everything recognised on the label.
 * Returns the tidied whole text if no "Ingredients" heading is found.
 */
export function extractIngredients(raw: string): string {
  const text = tidy(raw)
  const start = text.search(/\b[il1|]ngr[eé]d[il1]ents?\s*[:;.-]?/i) // OCR often reads I as l or 1
  if (start < 0) return text
  let body = text.slice(start).replace(/^\S+\s*[:;.-]?\s*/, '')
  let end = body.length
  for (const m of END_MARKERS) {
    const i = body.search(m)
    if (i > 0 && i < end) end = i
  }
  body = body.slice(0, end).trim()
  return body.replace(/[\s,;:]+$/, '').replace(/([^.])$/, '$1.')
}

export type OcrProgress = { stage: 'loading' | 'reading'; percent: number }

/** Recognise the text in an image (a data: URL) and return the ingredients part. */
export async function readIngredients(
  image: string,
  onProgress?: (p: OcrProgress) => void,
): Promise<{ ingredients: string; confidence: number }> {
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker('eng', 1, {
    logger: (m: { status: string; progress: number }) => {
      const reading = m.status.startsWith('recognizing')
      onProgress?.({ stage: reading ? 'reading' : 'loading', percent: Math.round(m.progress * 100) })
    },
  })
  try {
    const { data } = await worker.recognize(image)
    return { ingredients: extractIngredients(data.text), confidence: data.confidence }
  } finally {
    await worker.terminate()
  }
}
