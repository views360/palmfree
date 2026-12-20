import { useState } from 'react'
import { preparePhoto, type PreparedPhoto } from '../lib/image'
import { readIngredients, type OcrProgress } from '../lib/ocr'
import { flaggedWords } from '../lib/ingredients'
import { LabelCheck } from './Ingredients'

type Props = {
  photo: PreparedPhoto | undefined
  onPhotoChange: (p: PreparedPhoto | undefined) => void
  ingredients: string
  onIngredientsChange: (text: string) => void
}

/**
 * Take or choose an ingredients photo, optionally read its text with
 * "Copy ingredients from photo", and check the words. Used by "Add a product"
 * and by "Add the ingredients photo" on product pages.
 */
export function PhotoAndIngredients({ photo, onPhotoChange, ingredients, onIngredientsChange }: Props) {
  const [photoError, setPhotoError] = useState('')
  const [preparing, setPreparing] = useState(false)
  const [ocr, setOcr] = useState<'idle' | OcrProgress | { done: true; lowConfidence: boolean } | { error: string }>('idle')

  async function onPhoto(file: File | undefined) {
    if (!file) return
    setPhotoError('')
    setOcr('idle')
    setPreparing(true)
    try {
      onPhotoChange(await preparePhoto(file))
    } catch (e) {
      onPhotoChange(undefined)
      setPhotoError(e instanceof Error ? e.message : String(e))
    } finally {
      setPreparing(false)
    }
  }

  async function onReadPhoto() {
    if (!photo) return
    setOcr({ stage: 'loading', percent: 0 })
    try {
      const r = await readIngredients(photo.dataUrl, setOcr)
      if (!r.ingredients) {
        setOcr({ error: 'No text could be read from this photo. Type the ingredients instead, or take a sharper photo.' })
        return
      }
      onIngredientsChange(r.ingredients)
      setOcr({ done: true, lowConfidence: r.confidence < 70 })
    } catch {
      setOcr({ error: 'The text reader couldn’t start. Check your connection, or type the ingredients instead.' })
    }
  }

  return (
    <>
      <LabelCheck />
      <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-start">
        <div className="flex flex-wrap gap-2">
          <label className="btn-primary cursor-pointer">
            Take photo
            <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => onPhoto(e.target.files?.[0])} />
          </label>
          <label className="btn-quiet cursor-pointer">
            Choose from photos
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => onPhoto(e.target.files?.[0])} />
          </label>
        </div>
      </div>
      <p className="hint">Get the whole ingredients list in the frame, flat and in focus. Required.</p>
      {preparing && <p className="mt-3 text-ink-soft">Preparing photo…</p>}
      {photoError && <p className="mt-3 text-palm">{photoError}</p>}
      {photo && (
        <div className="mt-4">
          <img src={photo.dataUrl} alt="Your ingredients photo" className="max-h-80 rounded-[3px] border border-line" />
          <p className="hint">
            {Math.round(photo.bytes / 1024)} KB, location data removed.
            {photo.sharpness < 4 && ' This looks blurry: if the words are hard to read, take it again.'}
          </p>
        </div>
      )}
      {photo && (
        <div className="mt-5 rounded-md border border-line bg-card p-4">
          {typeof ocr === 'object' && 'stage' in ocr ? (
            <p aria-live="polite">
              {ocr.stage === 'loading'
                ? 'Getting the text reader ready… (the first time downloads about 5 MB)'
                : `Reading the label… ${ocr.percent}%`}
            </p>
          ) : (
            <>
              <button type="button" className="btn-quiet" onClick={onReadPhoto}>
                {ingredients.trim() ? 'Replace with text from photo' : 'Copy ingredients from photo'}
              </button>
              <p className="hint">Reads the photo on your phone and fills in the box below. Nothing is uploaded until you send.</p>
      
    </>
        )}
        {typeof ocr === 'object' && 'done' in ocr && (
          <p className={`mt-2 ${ocr.lowConfidence ? 'text-caution' : 'text-leaf'}`} aria-live="polite">
            {ocr.lowConfidence
              ? 'Parts of the photo were hard to read. Check the text against the label and correct it.'
              : 'Copied into the Ingredients box below. Check it against the label: curved or shiny packs can be misread.'}
          </p>
        )}
        {typeof ocr === 'object' && 'error' in ocr && <p className="mt-2 text-palm">{ocr.error}</p>}
      </div>
    )}
    <label className="mt-5 block">
      <span className="label">Ingredients (optional)</span>
      <span className="mb-2 block text-sm text-ink-soft">
        {typeof ocr === 'object' && 'done' in ocr
          ? 'Copied from your photo. Read it against the label and correct any wrong words in this box.'
          : 'Type them in, or use “Copy ingredients from photo” above. You can edit the text in this box.'}
      </span>
      <textarea
        className="field"
        rows={ingredients.length > 160 ? 6 : 3}
        value={ingredients}
        onChange={(e) => onIngredientsChange(e.target.value)}
        placeholder="Sugar, cocoa butter, whole milk powder…"
      />
    </label>
    {ingredients.trim() && <WordCheck text={ingredients} />}
    </>
  )
}

/** A short verdict under the ingredients box: which words, if any, need a closer look. */
export function WordCheck({ text }: { text: string }) {
  const words = flaggedWords(text)
  const chips = (list: string[], tone: string) =>
    list.map((w) => (
      <strong key={w} className={`mr-1.5 inline-block rounded px-1.5 ${tone}`}>
        {w}
      </strong>
    ))
  if (words.palm.length) {
    return (
      <p className="mt-3 rounded-md bg-palm-soft p-3 text-[0.95rem]" aria-live="polite">
        <span className="font-bold text-palm">Palm oil found: </span>
        {chips(words.palm, 'bg-card text-palm')}
        <br />
        This product can’t be added. If the box has misread the label, correct it above.
      </p>
    )
  }
  if (words.caution.length) {
    return (
      <p className="mt-3 rounded-md bg-caution-soft p-3 text-[0.95rem]" aria-live="polite">
        <span className="font-bold text-caution">Words to check: </span>
        {chips(words.caution, 'bg-card text-caution')}
        <br />
        These are often made from palm. If the label doesn’t say which plant, the product can still be listed with a caution
        note.
      </p>
    )
  }
  return (
    <p className="mt-2 text-[0.95rem] text-leaf" aria-live="polite">
      No palm oil or words to check found in this text.
    </p>
  )
}
