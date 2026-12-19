export type Listing = {
  shop: string
  section: string
  /** Optional words from the aisle sign in that shop */
  aisleSign?: string
}

export type Product = {
  id: string
  brand: string
  /** Set when the brand is a shop's own label, e.g. Fin Carré is Lidl's */
  ownBrandOf?: string
  name: string
  type: string
  subtype?: string
  packSize?: string
  cocoaPercent?: number
  seasonal: boolean
  season?: string
  listings: Listing[]
  /** Caution notes, e.g. "Contains unspecified vegetable fat" */
  caution?: string[]
  ingredients?: string
  /** Path under data/, e.g. "photos/p-0001.webp" */
  photo?: string
  /** ISO date, e.g. 2026-12-18 */
  addedAt?: string
  addedBy?: string
  lastVerified?: string
}

export type ProductData = {
  generatedAt?: string
  products: Product[]
}
