import { useEffect, useRef, useState } from 'react'
import type { Product } from '../types'
import { Badge, Tick } from '../components/ProductCard'
import { Ingredients } from '../components/Ingredients'
import { daysSince, formatDate, photoUrl, variantLine } from '../lib/data'
import { href } from '../lib/router'
import { send, submissionsEnabled } from '../lib/api'
import { RECHECK_AFTER_DAYS, WIDELY_AVAILABLE_SHOPS } from '../config'
import { useLists } from '../lib/lists'
import { PhotoAndIngredients } from '../components/PhotoAndIngredients'
import type { PreparedPhoto } from '../lib/image'
import { findFlags } from '../lib/ingredients'
import { Turnstile } from '../components/Turnstile'
import { useAdminKey } from '../lib/admin'
import { contactHref } from '../lib/contact'

export function ProductPage({ product: p, openReport = false }: { product: Product | undefined; openReport?: boolean }) {
  const [zoom, setZoom] = useState(false)
  const [photoFormOpen, setPhotoFormOpen] = useState(false)
  if (!p) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="font-display text-3xl font-bold">This product isn’t listed</h1>
        <p className="mt-2 text-ink-soft">It may have been withdrawn after its recipe changed, or the link is incomplete.</p>
        <a href={href('/')} className="btn-primary mt-5">
          Search all products
        </a>
      </div>
    )
  }
  const photo = photoUrl(p)
  const variant = variantLine(p)
  const added = formatDate(p.addedAt)
  const verified = formatDate(p.lastVerified)
  const stale = (daysSince(p.lastVerified ?? p.addedAt) ?? 0) > RECHECK_AFTER_DAYS

  return (
    <article className="mx-auto max-w-6xl px-4 py-8">
      <a href={href('/')} onClick={(e) => { if (history.length > 1) { e.preventDefault(); history.back() } }} className="text-ink-soft underline hover:text-ink">
        Back to results
      </a>

      <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_minmax(0,26rem)]">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-[3px] bg-ticket px-3 py-1 font-bold">
            <Tick /> No palm oil
          </div>
          <p className="mt-4 text-lg text-ink-soft">
            {p.brand}
            {p.ownBrandOf && <span>, {p.ownBrandOf} own brand</span>}
          </p>
          <h1 className="font-display text-4xl leading-[1.05] font-bold tracking-[-0.03em] sm:text-5xl">{p.name}</h1>
          {variant && <p className="mt-2 text-xl text-ink-soft">{variant}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {p.seasonal && <Badge tone="season">{p.season ? `Seasonal: ${p.season}` : 'Seasonal'}</Badge>}
            {p.caution?.map((c) => (
              <Badge key={c} tone="caution">
                {c}
              </Badge>
            ))}
            {stale && <Badge tone="recheck">Please re-check: last confirmed over a year ago</Badge>}
          </div>

          <h2 className="mt-8 font-display text-2xl font-semibold">Seen at</h2>
          {new Set(p.listings.map((l) => l.shop)).size >= WIDELY_AVAILABLE_SHOPS ? (
            <p className="mt-1">
              <span className="rounded-[3px] bg-ticket px-2 py-0.5 font-bold">Widely available</span>{' '}
              <span className="text-ink-soft">Shoppers have seen it in {new Set(p.listings.map((l) => l.shop)).size} shops so far.</span>
            </p>
          ) : (
            <p className="mt-1 text-ink-soft">Where shoppers have spotted it. It may be sold in other shops too.</p>
          )}
          <table className="mt-3 w-full max-w-2xl border-collapse text-left">
            <thead>
              <tr className="border-b border-ink/70 text-sm text-ink-soft">
                <th className="py-2 pr-4 font-normal">Shop</th>
                <th className="py-2 pr-4 font-normal">Section</th>
                {p.listings.some((l) => l.aisleSign) && <th className="py-2 font-normal">Aisle sign</th>}
              </tr>
            </thead>
            <tbody>
              {p.listings.map((l, i) => (
                <tr key={i} className="border-b border-line">
                  <td className="py-2.5 pr-4 font-bold">{l.shop}</td>
                  <td className="py-2.5 pr-4">
                    <a className="underline" href={href('/', new URLSearchParams({ section: l.section }))}>
                      {l.section}
                    </a>
                  </td>
                  {p.listings.some((x) => x.aisleSign) && <td className="py-2.5 text-ink-soft">{l.aisleSign ?? 'Not recorded'}</td>}
                </tr>
              ))}
            </tbody>
          </table>

          <SeenElsewhere product={p} />

          <h2 className="mt-8 font-display text-2xl font-semibold">Ingredients</h2>
          <div className="mt-2 max-w-2xl">
            {p.ingredients ? (
              <Ingredients text={p.ingredients} />
            ) : (
              <p className="text-ink-soft">
                {photo ? 'Not typed out yet. The photo of the label is the record.' : 'Not recorded yet. Add a photo of the label to fill this in.'}
              </p>
            )}
            {(p.caution?.length ?? 0) > 0 && (
              <p className="mt-3 rounded-md bg-caution-soft p-3 text-[0.95rem]">
                Ingredients marked in amber are often made from palm oil but the label doesn’t say. The product was approved
                because no palm oil is named; decide for yourself whether to buy it.
              </p>
            )}
          </div>

          <dl className="mt-8 grid max-w-2xl grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">
            <dt className="text-ink-soft">Type</dt>
            <dd>{p.type}</dd>
            <dt className="text-ink-soft">Added</dt>
            <dd>{added ?? 'Date not recorded'}</dd>
            <dt className="text-ink-soft">Added by</dt>
            <dd>{p.addedBy ?? 'Community submission'}</dd>
            {verified && (
              <>
                <dt className="text-ink-soft">Last confirmed</dt>
                <dd>{verified}</dd>
              </>
            )}
          </dl>

          <PhotoUpdate product={p} open={photoFormOpen} onOpenChange={setPhotoFormOpen} />
          <AdminPanel product={p} />
          <ReportProblem product={p} startOpen={openReport} />
        </div>

        <figure className="lg:sticky lg:top-24 lg:self-start">
          {photo ? (
            <button onClick={() => setZoom(true)} className="block w-full overflow-hidden rounded-[3px] border border-line bg-card" aria-label="Enlarge ingredients photo">
              <img src={photo} alt={`Ingredients label of ${p.brand} ${p.name}`} className="w-full object-contain" />
            </button>
          ) : (
            <div className="grid aspect-[4/3] place-items-center rounded-[3px] border border-dashed border-ink-soft/40 bg-card p-6 text-center text-ink-soft">
              <div>
                <p>No photo of the ingredients yet.</p>
                {submissionsEnabled && (
                  <button className="btn-primary mt-3" onClick={() => setPhotoFormOpen(true)}>
                    Add the ingredients photo
                  </button>
                )}
              </div>
            </div>
          )}
          <figcaption className="mt-2 text-sm text-ink-soft">
            Photo of the ingredients label, taken by the person who submitted it.
          </figcaption>
        </figure>
      </div>

      {zoom && photo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ingredients photo"
          className="fixed inset-0 z-50 overflow-auto bg-ink/90 p-4"
          onClick={() => setZoom(false)}
          onKeyDown={(e) => e.key === 'Escape' && setZoom(false)}
        >
          <button autoFocus className="btn-quiet fixed top-4 right-4" onClick={() => setZoom(false)}>
            Close
          </button>
          <img src={photo} alt={`Ingredients label of ${p.brand} ${p.name}`} className="mx-auto max-w-none sm:max-w-full" />
        </div>
      )}
    </article>
  )
}

/**
 * "Add the ingredients photo" for products listed without one, or
 * "Send a newer photo" when the label may have changed. You approve it by email.
 */
function PhotoUpdate({ product, open, onOpenChange }: { product: Product; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [photo, setPhoto] = useState<PreparedPhoto>()
  const [ingredients, setIngredients] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [token, setToken] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | { error: string }>('idle')
  const ref = useRef<HTMLElement>(null)
  const hasPhoto = Boolean(product.photo)

  useEffect(() => {
    if (open) requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'start' }))
  }, [open])

  if (!submissionsEnabled) return null
  if (state === 'sent') {
    return (
      <p className="mt-8 max-w-2xl rounded-md bg-leaf-soft p-4">
        Thanks. Your photo will appear on this product once it’s been checked.
      </p>
    )
  }
  if (!open) {
    return hasPhoto ? (
      <button className="mt-6 block text-ink-soft underline hover:text-ink" onClick={() => onOpenChange(true)}>
        Has the label changed? Send a newer photo
      </button>
    ) : (
      <button className="btn-quiet mt-6" onClick={() => onOpenChange(true)}>
        Add the ingredients photo
      </button>
    )
  }
  return (
    <section ref={ref} className="mt-8 max-w-2xl scroll-mt-24 rounded-md border border-line bg-card p-4" aria-labelledby="photo-update">
      <h2 id="photo-update" className="font-display text-xl font-semibold">
        {hasPhoto ? 'Send a newer photo' : 'Add the ingredients photo'}
      </h2>
      <p className="mb-4 text-ink-soft">
        {product.brand} {product.name}
      </p>
      <form
        noValidate
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!photo) return setState({ error: 'Take or choose a photo of the ingredients first.' })
          if (findFlags(ingredients).palm.length) return setState({ error: 'The ingredients now include palm oil. Use “Report a problem” instead so it can be withdrawn.' })
          if (!confirmed) return setState({ error: 'Tick the box to confirm you checked the label for palm oil.' })
          setState('sending')
          const r = await send({
            kind: 'photo',
            productId: product.id,
            ingredients: ingredients.trim(),
            photo: { base64: photo.base64, mimeType: 'image/jpeg' },
            turnstileToken: token,
          })
          setState(r.ok ? 'sent' : { error: r.error })
        }}
      >
        <PhotoAndIngredients photo={photo} onPhotoChange={setPhoto} ingredients={ingredients} onIngredientsChange={setIngredients} />
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 h-5 w-5 flex-none accent-leaf" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          <span>I’ve read the ingredients and there’s no palm oil or palm derivative on the label.</span>
        </label>
        <Turnstile onToken={setToken} />
        {typeof state === 'object' && <p className="text-palm">{state.error}</p>}
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" disabled={state === 'sending'}>
            {state === 'sending' ? 'Sending…' : 'Send for checking'}
          </button>
          <button type="button" className="btn-quiet" onClick={() => onOpenChange(false)}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  )
}

/** "Seen it in another shop?": adds a shop to a product after you approve it. */
function SeenElsewhere({ product }: { product: Product }) {
  const listed = new Set(product.listings.map((l) => l.shop))
  const lists = useLists()
  const options = lists.shops.filter((s) => s !== 'Other' && !listed.has(s))
  const [open, setOpen] = useState(false)
  const [shop, setShop] = useState('')
  const [section, setSection] = useState(product.listings[0]?.section ?? '')
  const [aisleSign, setAisleSign] = useState('')
  const [token, setToken] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | { error: string }>('idle')

  if (!submissionsEnabled || options.length === 0) return null
  if (state === 'sent') {
    return (
      <p className="mt-4 max-w-2xl rounded-md bg-leaf-soft p-4">
        Thanks. {shop} will be added to this product once it’s been checked.
      </p>
    )
  }
  if (!open) {
    return (
      <button className="btn-quiet mt-4" onClick={() => setOpen(true)}>
        Seen it in another shop?
      </button>
    )
  }
  return (
    <form
      className="mt-4 max-w-2xl space-y-4 rounded-md border border-line bg-card p-4"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!shop) return setState({ error: 'Choose the shop where you saw it.' })
        setState('sending')
        const r = await send({ kind: 'sighting', productId: product.id, shop, section, aisleSign: aisleSign.trim(), turnstileToken: token })
        setState(r.ok ? 'sent' : { error: r.error })
      }}
    >
      <div>
        <h3 className="font-display text-xl font-semibold">Seen it in another shop?</h3>
        <p className="text-ink-soft">
          {product.brand} {product.name}. No photo needed: this product has already been checked.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label">Shop</span>
          <select className="field" value={shop} onChange={(e) => setShop(e.target.value)}>
            <option value="">Choose a shop</option>
            {options.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label">Section</span>
          <select className="field" value={section} onChange={(e) => setSection(e.target.value)}>
            {lists.sections.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="block">
        <span className="label">Aisle sign (optional)</span>
        <input className="field" value={aisleSign} onChange={(e) => setAisleSign(e.target.value)} placeholder="e.g. Aisle 12, Chocolate" />
      </label>
      <Turnstile onToken={setToken} />
      {typeof state === 'object' && <p className="text-palm">{state.error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={state === 'sending'}>
          {state === 'sending' ? 'Sending…' : 'Add this shop'}
        </button>
        <button type="button" className="btn-quiet" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  )
}

const REASONS = [
  { id: 'palm', label: 'It now contains palm oil' },
  { id: 'gone', label: 'It’s no longer sold in a shop' },
  { id: 'wrong', label: 'Some details are wrong' },
  { id: 'other', label: 'Something else' },
] as const

function ReportProblem({ product, startOpen }: { product: Product; startOpen: boolean }) {
  const shops = [...new Set(product.listings.map((l) => l.shop))]
  const [open, setOpen] = useState(startOpen)
  const [reason, setReason] = useState<(typeof REASONS)[number]['id']>('palm')
  const [shop, setShop] = useState(shops[0] ?? '')
  const [details, setDetails] = useState('')
  const [token, setToken] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | { error: string }>('idle')
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (startOpen) requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'start' }))
  }, [startOpen])

  if (!submissionsEnabled) return null
  if (state === 'sent') {
    return (
      <p ref={ref as React.RefObject<HTMLParagraphElement>} className="mt-8 max-w-2xl scroll-mt-24 rounded-md bg-leaf-soft p-4">
        Thanks. Your report has been sent and this entry will be checked.
      </p>
    )
  }
  return (
    <div ref={ref} className="mt-8 max-w-2xl scroll-mt-24">
      {!open ? (
        <button className="btn-quiet" onClick={() => setOpen(true)}>
          Report a problem
        </button>
      ) : (
        <form
          className="space-y-4 rounded-md border border-line bg-card p-4"
          onSubmit={async (e) => {
            e.preventDefault()
            setState('sending')
            const label = REASONS.find((r) => r.id === reason)!.label
            const r = await send({
              kind: 'report',
              productId: product.id,
              reason: reason === 'gone' ? `No longer sold in ${shop}` : label,
              shop: reason === 'gone' ? shop : '',
              details,
              turnstileToken: token,
            })
            setState(r.ok ? 'sent' : { error: r.error })
          }}
        >
          <div>
            <h2 className="font-display text-xl font-semibold">Report a problem</h2>
            <p className="text-ink-soft">
              {product.brand} {product.name}
            </p>
          </div>
          <fieldset>
            <legend className="label">What’s changed?</legend>
            <div className="space-y-2">
              {REASONS.map((r) => (
                <label key={r.id} className="flex items-center gap-2">
                  <input type="radio" name="reason" className="h-5 w-5 accent-leaf" checked={reason === r.id} onChange={() => setReason(r.id)} />
                  {r.label}
                </label>
              ))}
            </div>
          </fieldset>
          {reason === 'gone' && shops.length > 1 && (
            <label className="block max-w-xs">
              <span className="label">Which shop?</span>
              <select className="field" value={shop} onChange={(e) => setShop(e.target.value)}>
                {shops.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          )}
          {reason === 'gone' && shops.length === 1 && <p className="text-ink-soft">Shop: {shops[0]}</p>}
          <label className="block">
            <span className="label">Details (optional)</span>
            <textarea
              className="field"
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder={reason === 'palm' ? 'e.g. the new pack lists palm fat' : ''}
            />
          </label>
          <Turnstile onToken={setToken} />
          {typeof state === 'object' && (
            <p className="text-palm">
              {state.error}{' '}
              <a className="underline" href={contactHref(state.error)}>
                Still not working? Let me know.
              </a>
            </p>
          )}
          <div className="flex gap-2">
            <button className="btn-primary" disabled={state === 'sending'}>
              {state === 'sending' ? 'Sending report…' : 'Send report'}
            </button>
            <button type="button" className="btn-quiet" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

/** Shown only on a device where you have entered the admin key (#/admin). */
function AdminPanel({ product }: { product: Product }) {
  const adminKey = useAdminKey()
  const [confirming, setConfirming] = useState<string>('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string }>()
  if (!adminKey || !submissionsEnabled) return null
  const shops = [...new Set(product.listings.map((l) => l.shop))]

  async function run(action: 'withdraw' | 'removeListing', shop?: string) {
    setBusy(true)
    const r = await send({ kind: 'admin', action, productId: product.id, shop, adminKey })
    setBusy(false)
    setConfirming('')
    setResult(r.ok ? { ok: true, text: r.message ?? 'Done.' } : { ok: false, text: r.error })
  }

  const actions = [
    { id: 'withdraw', label: 'Withdraw this product', confirm: 'Yes, withdraw it', run: () => run('withdraw') },
    ...(shops.length > 1
      ? shops.map((s) => ({ id: `shop-${s}`, label: `Remove from ${s}`, confirm: `Yes, remove from ${s}`, run: () => run('removeListing', s) }))
      : []),
  ]

  return (
    <section aria-label="Admin" className="mt-8 max-w-2xl rounded-md border-2 border-dashed border-ink-soft/50 p-4">
      <h2 className="font-display text-xl font-semibold">Admin</h2>
      <p className="hint">Only you see this. Withdrawn products stay in the Sheet and can be restored by setting their Status back to Published.</p>
      {result ? (
        <p className={`mt-3 font-bold ${result.ok ? 'text-leaf' : 'text-palm'}`}>{result.text}</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {actions.map((a) =>
            confirming === a.id ? (
              <span key={a.id} className="flex flex-wrap gap-2">
                <button className="btn bg-palm text-white" disabled={busy} onClick={a.run}>
                  {busy ? 'Saving…' : a.confirm}
                </button>
                <button className="btn-quiet" disabled={busy} onClick={() => setConfirming('')}>
                  Cancel
                </button>
              </span>
            ) : (
              <button key={a.id} className="btn-quiet" disabled={busy || Boolean(confirming)} onClick={() => setConfirming(a.id)}>
                {a.label}
              </button>
            ),
          )}
        </div>
      )}
    </section>
  )
}
