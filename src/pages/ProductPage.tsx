import { useState } from 'react'
import type { Product } from '../types'
import { Badge, Tick } from '../components/ProductCard'
import { Ingredients } from '../components/Ingredients'
import { daysSince, formatDate, photoUrl, variantLine } from '../lib/data'
import { href } from '../lib/router'
import { send, submissionsEnabled } from '../lib/api'
import { RECHECK_AFTER_DAYS } from '../config'
import { Turnstile } from '../components/Turnstile'

export function ProductPage({ product: p }: { product: Product | undefined }) {
  const [zoom, setZoom] = useState(false)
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

          <h2 className="mt-8 font-display text-2xl font-semibold">Where to find it</h2>
          <table className="mt-3 w-full max-w-2xl border-collapse text-left">
            <thead>
              <tr className="border-b border-ink/70 text-sm text-ink-soft">
                <th className="py-2 pr-4 font-normal">Shop</th>
                <th className="py-2 pr-4 font-normal">Section</th>
                <th className="py-2 font-normal">Aisle sign</th>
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
                  <td className="py-2.5 text-ink-soft">{l.aisleSign ?? 'Not recorded'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2 className="mt-8 font-display text-2xl font-semibold">Ingredients</h2>
          <div className="mt-2 max-w-2xl">
            {p.ingredients ? (
              <Ingredients text={p.ingredients} />
            ) : (
              <p className="text-ink-soft">Not typed out yet. The photo of the label is the record.</p>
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

          <ReportProblem product={p} />
        </div>

        <figure className="lg:sticky lg:top-24 lg:self-start">
          {photo ? (
            <button onClick={() => setZoom(true)} className="block w-full overflow-hidden rounded-[3px] border border-line bg-card" aria-label="Enlarge ingredients photo">
              <img src={photo} alt={`Ingredients label of ${p.brand} ${p.name}`} className="w-full object-contain" />
            </button>
          ) : (
            <div className="grid aspect-[4/3] place-items-center rounded-[3px] border border-dashed border-ink-soft/40 bg-card p-6 text-center text-ink-soft">
              <p>
                No photo of the ingredients yet.{' '}
                <a className="underline" href={href('/submit')}>
                  Add this product with a photo
                </a>
              </p>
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

const REASONS = [
  'The recipe now contains palm oil',
  'The details are wrong',
  'It is no longer sold in this shop',
  'Something else',
]

function ReportProblem({ product }: { product: Product }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState(REASONS[0])
  const [details, setDetails] = useState('')
  const [token, setToken] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | { error: string }>('idle')

  if (!submissionsEnabled) return null
  if (state === 'sent') {
    return <p className="mt-8 rounded-md bg-leaf-soft p-4">Thanks. Your report has been sent and this entry will be checked.</p>
  }
  return (
    <div className="mt-8 max-w-2xl">
      {!open ? (
        <button className="underline text-ink-soft hover:text-ink" onClick={() => setOpen(true)}>
          Report a problem with this entry
        </button>
      ) : (
        <form
          className="space-y-3 rounded-md border border-line bg-card p-4"
          onSubmit={async (e) => {
            e.preventDefault()
            setState('sending')
            const r = await send({ kind: 'report', productId: product.id, reason, details, turnstileToken: token })
            setState(r.ok ? 'sent' : { error: r.error })
          }}
        >
          <h2 className="font-display text-xl font-semibold">Report a problem</h2>
          <label className="block">
            <span className="label">What’s wrong?</span>
            <select className="field" value={reason} onChange={(e) => setReason(e.target.value)}>
              {REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">Details (optional)</span>
            <textarea className="field" rows={3} value={details} onChange={(e) => setDetails(e.target.value)} />
          </label>
          <Turnstile onToken={setToken} />
          {typeof state === 'object' && <p className="text-palm">{state.error}</p>}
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
