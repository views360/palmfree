import type { Product } from '../types'
import { daysSince, photoUrl, variantLine } from '../lib/data'
import { href } from '../lib/router'
import { RECHECK_AFTER_DAYS, WIDELY_AVAILABLE_SHOPS } from '../config'

export function Tick({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={`h-4 w-4 ${className}`}>
      <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Badge({ tone, children }: { tone: 'season' | 'caution' | 'recheck'; children: React.ReactNode }) {
  const tones = {
    season: 'bg-ticket-soft text-ink',
    caution: 'bg-caution-soft text-caution',
    recheck: 'bg-paper text-ink-soft border border-line',
  }
  return <span className={`inline-block rounded px-2 py-0.5 text-sm font-bold ${tones[tone]}`}>{children}</span>
}

/** A product shown as a shelf-edge label: orange ticket band, then the details. */
export function ProductCard({ product: p }: { product: Product }) {
  const shops = [...new Set(p.listings.map((l) => l.shop))]
  const shown = shops.slice(0, 3)
  const more = shops.length - shown.length
  const photo = photoUrl(p)
  const stale = (daysSince(p.lastVerified ?? p.addedAt) ?? 0) > RECHECK_AFTER_DAYS
  const variant = variantLine(p)

  const link = `/product/${encodeURIComponent(p.id)}`

  return (
    <div className="flex flex-1 flex-col overflow-hidden rounded-[3px] border border-line bg-card shadow-[0_1px_0_var(--color-line)] has-[a.main:hover]:border-ink-soft">
    <a href={href(link)} className="main group flex flex-1 flex-col">
      <div className="flex items-center justify-between gap-3 bg-ticket px-3 py-1.5 text-sm font-bold">
        <span className="inline-flex items-center gap-1">
          <Tick /> No palm oil
        </span>
        {shops.length >= WIDELY_AVAILABLE_SHOPS ? (
          <span className="truncate text-right" title={`Seen at ${shops.join(', ')}`}>
            Widely available
          </span>
        ) : (
          <span className="truncate text-right">
            {shown.join(', ')}
            {more > 0 ? ` +${more}` : ''}
          </span>
        )}
      </div>
      <div className="flex flex-1 gap-3 p-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-ink-soft">{p.brand}</p>
          <h3 className="font-display text-xl leading-tight font-semibold tracking-[-0.01em] group-hover:underline">
            {p.name}
          </h3>
          {variant && <p className="mt-0.5 text-ink-soft">{variant}</p>}
          <p className="mt-2 text-sm text-ink-soft">{p.type}</p>
          {(p.seasonal || (p.caution?.length ?? 0) > 0 || stale) && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {p.seasonal && <Badge tone="season">{p.season ? `Seasonal: ${p.season}` : 'Seasonal'}</Badge>}
              {p.caution?.map((c) => (
                <Badge key={c} tone="caution">
                  {c}
                </Badge>
              ))}
              {stale && <Badge tone="recheck">Please re-check</Badge>}
            </div>
          )}
        </div>
        {photo && (
          <img
            src={photo}
            alt=""
            loading="lazy"
            className="h-20 w-20 flex-none rounded-[3px] border border-line object-cover"
          />
        )}
      </div>
    </a>
    <a
      href={href(link, new URLSearchParams({ report: '1' }))}
      className="border-t border-line px-3 py-1.5 text-sm text-ink-soft hover:bg-paper hover:text-ink"
    >
      Report a problem
    </a>
    </div>
  )
}
