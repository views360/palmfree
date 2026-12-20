import { useCallback, useMemo, useRef, useState } from 'react'
import type { Product } from '../types'
import { SEASONS, SECTIONS, SHOPS, typesForSection } from '../data/lists'
import { preparePhoto, type PreparedPhoto } from '../lib/image'
import { readIngredients, type OcrProgress } from '../lib/ocr'
import { findFlags, flaggedWords } from '../lib/ingredients'
import { LabelCheck } from '../components/Ingredients'
import { Turnstile } from '../components/Turnstile'
import { send, submissionsEnabled } from '../lib/api'
import { href } from '../lib/router'
import { contactHref } from '../lib/contact'
import { TURNSTILE_SITE_KEY } from '../config'

type Form = {
  shop: string
  section: string
  type: string
  brand: string
  name: string
  subtype: string
  packSize: string
  seasonal: '' | 'yes' | 'no'
  season: string
  aisleSign: string
  ingredients: string
  notes: string
  submitterName: string
  showName: boolean
  email: string
  confirmed: boolean
}

const EMPTY: Form = {
  shop: '',
  section: '',
  type: '',
  brand: '',
  name: '',
  subtype: '',
  packSize: '',
  seasonal: '',
  season: '',
  aisleSign: '',
  ingredients: '',
  notes: '',
  submitterName: '',
  showName: true,
  email: '',
  confirmed: false,
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export function SubmitPage({ products }: { products: Product[] }) {
  const [form, setForm] = useState<Form>(EMPTY)
  const [photo, setPhoto] = useState<PreparedPhoto>()
  const [photoError, setPhotoError] = useState('')
  const [preparing, setPreparing] = useState(false)
  const [ocr, setOcr] = useState<'idle' | OcrProgress | { done: true; lowConfidence: boolean } | { error: string }>('idle')
  const [errors, setErrors] = useState<string[]>([])
  const [token, setToken] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [sendError, setSendError] = useState('')
  const errorRef = useRef<HTMLDivElement>(null)
  const onToken = useCallback((t: string) => setToken(t), [])

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }))
  const brands = useMemo(() => [...new Set(products.map((p) => p.brand))].sort(), [products])
  const types = form.section ? typesForSection(form.section) : []
  const flags = findFlags(form.ingredients)
  const duplicate =
    form.brand && form.name
      ? products.find((p) => norm(p.brand) === norm(form.brand) && norm(p.name) === norm(form.name))
      : undefined

  async function onPhoto(file: File | undefined) {
    if (!file) return
    setPhotoError('')
    setOcr('idle')
    setPreparing(true)
    try {
      setPhoto(await preparePhoto(file))
    } catch (e) {
      setPhoto(undefined)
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
      set('ingredients', r.ingredients)
      setOcr({ done: true, lowConfidence: r.confidence < 70 })
    } catch {
      setOcr({ error: 'The text reader couldn’t start. Check your connection, or type the ingredients instead.' })
    }
  }

  function validate(): string[] {
    const e: string[] = []
    if (!photo) e.push('Add a photo of the ingredients list.')
    if (!form.brand.trim()) e.push('Enter the brand.')
    if (!form.name.trim()) e.push('Enter the product name.')
    if (!form.shop) e.push('Choose the shop.')
    if (!form.section) e.push('Choose the section.')
    if (!form.type) e.push('Choose the product type.')
    if (!form.seasonal) e.push('Say whether it is a seasonal item.')
    if (flags.palm.length) e.push('The ingredients you typed include palm oil, so this product can’t be listed.')
    if (!form.confirmed) e.push('Tick the box to confirm you checked the label for palm oil.')
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.push('Check the email address, or leave it empty.')
    if (TURNSTILE_SITE_KEY && !token) e.push('Wait for the bot check to finish, then send again.')
    return e
  }

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault()
    const e = validate()
    setErrors(e)
    setSendError('')
    if (e.length) {
      requestAnimationFrame(() => errorRef.current?.focus())
      return
    }
    setState('sending')
    const reply = await send({
      kind: 'submission',
      shop: form.shop,
      section: form.section,
      type: form.type,
      brand: form.brand.trim(),
      name: form.name.trim(),
      subtype: form.subtype.trim(),
      packSize: form.packSize.trim(),
      seasonal: form.seasonal === 'yes',
      season: form.seasonal === 'yes' ? form.season : '',
      aisleSign: form.aisleSign.trim(),
      ingredients: form.ingredients.trim(),
      caution: flags.caution,
      notes: form.notes.trim(),
      submitterName: form.submitterName.trim(),
      showName: form.showName && Boolean(form.submitterName.trim()),
      email: form.email.trim(),
      photo: { base64: photo!.base64, mimeType: 'image/jpeg' },
      turnstileToken: token,
    })
    if (reply.ok) {
      setState('sent')
      window.scrollTo({ top: 0 })
    } else {
      setState('idle')
      setSendError(reply.error)
    }
  }

  if (state === 'sent') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="inline-block rounded-[3px] bg-ticket px-3 py-1 font-bold">Sent for checking</div>
        <h1 className="mt-4 font-display text-4xl font-bold tracking-[-0.03em]">Thank you</h1>
        <p className="mt-3 text-lg">
          {form.brand} {form.name} will appear in search once its ingredients photo has been checked.
          {form.email ? ' We’ll email you when it’s live.' : ''}
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <button
            className="btn-primary"
            onClick={() => {
              setForm({ ...EMPTY, shop: form.shop, submitterName: form.submitterName, showName: form.showName, email: form.email })
              setPhoto(undefined)
              setErrors([])
              setState('idle')
            }}
          >
            Add another product
          </button>
          <a className="btn-quiet" href={href('/')}>
            Back to search
          </a>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <h1 className="font-display text-4xl leading-tight font-bold tracking-[-0.03em] sm:text-5xl">Add a product</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-soft">
        Found something without palm oil? Photograph its ingredients and tell us where you found it. It goes live once it’s
        been checked. No account needed.
      </p>

      {!submissionsEnabled && (
        <p className="mt-5 rounded-md border border-caution/40 bg-caution-soft p-4">
          Submissions aren’t switched on yet, so this form can’t be sent. You can still try it out.
        </p>
      )}

      {errors.length > 0 && (
        <div ref={errorRef} tabIndex={-1} role="alert" className="mt-6 rounded-md border-2 border-palm bg-palm-soft p-4">
          <p className="font-bold">Before you send:</p>
          <ul className="mt-1 list-disc pl-5">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-10">
        <Step n={1} title="Photograph the ingredients">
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
                    {form.ingredients.trim() ? 'Replace with text from photo' : 'Copy ingredients from photo'}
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
              rows={form.ingredients.length > 160 ? 6 : 3}
              value={form.ingredients}
              onChange={(e) => set('ingredients', e.target.value)}
              placeholder="Sugar, cocoa butter, whole milk powder…"
            />
          </label>
          {form.ingredients.trim() && <WordCheck text={form.ingredients} />}
        </Step>

        <Step n={2} title="What is it?">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Brand</span>
              <input className="field" list="brands" value={form.brand} onChange={(e) => set('brand', e.target.value)} placeholder="e.g. Tony’s Chocolonely" required />
              <datalist id="brands">
                {brands.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
              <span className="hint">For a shop’s own label, use the label name, e.g. Fin Carré.</span>
            </label>
            <label className="block">
              <span className="label">Product name</span>
              <input className="field" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Milk Chocolate 32%" required />
            </label>
            <label className="block">
              <span className="label">Variant (optional)</span>
              <input className="field" value={form.subtype} onChange={(e) => set('subtype', e.target.value)} placeholder="e.g. Milk, Dark, Lightly salted" />
            </label>
            <label className="block">
              <span className="label">Pack size (optional)</span>
              <input className="field" value={form.packSize} onChange={(e) => set('packSize', e.target.value)} placeholder="e.g. 180 g" />
            </label>
          </div>
          {duplicate && (
            <p className="mt-4 rounded-md bg-leaf-soft p-3">
              This product is already listed.{' '}
              <a className="underline" href={href(`/product/${encodeURIComponent(duplicate.id)}`)}>
                See {duplicate.brand} {duplicate.name}
              </a>
              . Send this form anyway if you found it in a different shop.
            </p>
          )}
          <fieldset className="mt-5">
            <legend className="label">Is it a seasonal item?</legend>
            <div className="flex flex-wrap gap-4">
              {(['no', 'yes'] as const).map((v) => (
                <label key={v} className="inline-flex items-center gap-2">
                  <input type="radio" name="seasonal" className="h-5 w-5 accent-leaf" checked={form.seasonal === v} onChange={() => set('seasonal', v)} />
                  {v === 'yes' ? 'Yes, only sold at certain times' : 'No, sold all year'}
                </label>
              ))}
            </div>
          </fieldset>
          {form.seasonal === 'yes' && (
            <label className="mt-4 block max-w-xs">
              <span className="label">Season (optional)</span>
              <select className="field" value={form.season} onChange={(e) => set('season', e.target.value)}>
                <option value="">Choose a season</option>
                {SEASONS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          )}
        </Step>

        <Step n={3} title="Where did you find it?">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Shop</span>
              <select className="field" value={form.shop} onChange={(e) => set('shop', e.target.value)} required>
                <option value="">Choose a shop</option>
                {SHOPS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <span className="hint">Nationwide chains only. Choose Other and name the shop in the notes if needed.</span>
            </label>
            <label className="block">
              <span className="label">Section</span>
              <select
                className="field"
                value={form.section}
                onChange={(e) => setForm((f) => ({ ...f, section: e.target.value, type: typesForSection(e.target.value).includes(f.type) ? f.type : '' }))}
                required
              >
                <option value="">Choose a section</option>
                {SECTIONS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">Product type</span>
              <select className="field" value={form.type} onChange={(e) => set('type', e.target.value)} disabled={!form.section} required>
                <option value="">{form.section ? 'Choose a type' : 'Choose a section first'}</option>
                {types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">Aisle sign (optional)</span>
              <input className="field" value={form.aisleSign} onChange={(e) => set('aisleSign', e.target.value)} placeholder="e.g. Aisle 12, Chocolate" />
            </label>
          </div>
          <label className="mt-4 block">
            <span className="label">Notes (optional)</span>
            <textarea className="field" rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
          </label>
        </Step>

        <Step n={4} title="Credit and updates">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Your name or social handle (optional)</span>
              <input className="field" value={form.submitterName} onChange={(e) => set('submitterName', e.target.value)} autoComplete="nickname" />
            </label>
            <label className="block">
              <span className="label">Email (optional)</span>
              <input className="field" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" inputMode="email" />
              <span className="hint">Only used to tell you when this product is live, then deleted. Never shown.</span>
            </label>
          </div>
          {form.submitterName.trim() && (
            <label className="mt-3 inline-flex items-center gap-2">
              <input type="checkbox" className="h-5 w-5 accent-leaf" checked={form.showName} onChange={(e) => set('showName', e.target.checked)} />
              Show my name next to this product
            </label>
          )}
        </Step>

        <div className="space-y-4 border-t border-line pt-6">
          <label className="flex items-start gap-3">
            <input type="checkbox" className="mt-1 h-5 w-5 flex-none accent-leaf" checked={form.confirmed} onChange={(e) => set('confirmed', e.target.checked)} />
            <span>I’ve read the ingredients and there’s no palm oil or palm derivative on the label.</span>
          </label>
          <Turnstile onToken={onToken} />
          {sendError && (
            <p className="text-palm">
              {sendError}{' '}
              <a className="underline" href={contactHref(sendError)} target="_blank" rel="noreferrer">
                Still not working? Let me know.
              </a>
            </p>
          )}
          <button className="btn-primary w-full py-3.5 text-lg sm:w-auto" disabled={state === 'sending' || !submissionsEnabled}>
            {state === 'sending' ? 'Sending…' : 'Send for checking'}
          </button>
          <p className="hint">
            Your photo is stored privately until it’s checked. See <a className="underline" href={href('/about')}>About and privacy</a>.
          </p>
        </div>
      </form>
    </div>
  )
}

/** A short verdict under the ingredients box: which words, if any, need a closer look. */
function WordCheck({ text }: { text: string }) {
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

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`step-${n}`}>
      <h2 id={`step-${n}`} className="mb-4 flex items-baseline gap-3 font-display text-2xl font-semibold">
        <span className="grid h-8 w-8 flex-none place-items-center rounded-[3px] bg-ink text-base text-paper">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  )
}
