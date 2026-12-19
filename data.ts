import { useEffect, useState } from 'react'
import { DATA_BASE } from '../config'
import type { Product, ProductData } from '../types'

type State =
  | { status: 'loading' }
  | { status: 'ready'; products: Product[]; generatedAt?: string }
  | { status: 'error'; message: string }

let cache: Promise<ProductData> | undefined

function load(): Promise<ProductData> {
  cache ??= fetch(`${DATA_BASE}products.json`, { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw new Error(`The product list could not be loaded (error ${r.status}).`)
    return r.json() as Promise<ProductData>
  })
  return cache
}

export function useProducts(): State {
  const [state, setState] = useState<State>({ status: 'loading' })
  useEffect(() => {
    let live = true
    load()
      .then((d) => live && setState({ status: 'ready', products: d.products, generatedAt: d.generatedAt }))
      .catch((e: unknown) => {
        cache = undefined
        if (live) setState({ status: 'error', message: e instanceof Error ? e.message : String(e) })
      })
    return () => {
      live = false
    }
  }, [])
  return state
}

export function photoUrl(p: Product): string | undefined {
  return p.photo ? `${DATA_BASE}${p.photo}` : undefined
}

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

export function formatDate(iso?: string): string | undefined {
  if (!iso) return undefined
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`)
  return Number.isNaN(d.getTime()) ? undefined : DATE.format(d)
}

export function daysSince(iso?: string): number | undefined {
  if (!iso) return undefined
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`).getTime()
  return Number.isNaN(d) ? undefined : Math.floor((Date.now() - d) / 86_400_000)
}

/** "Milk · 180 g" style line under a product name. */
export function variantLine(p: Product): string {
  return [p.subtype, p.cocoaPercent ? `${p.cocoaPercent}% cocoa` : undefined, p.packSize]
    .filter(Boolean)
    .join(', ')
}
