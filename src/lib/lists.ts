import { useEffect, useState } from 'react'
import { DATA_BASE } from '../config'
import { SECTIONS, SHOPS, TYPES } from '../data/lists'

// The shop, section and product-type lists come from the Shops, Sections and
// Types tabs of the Google Sheet, copied to data/lists.json by the hourly
// update. Until that file loads, or if it is missing or broken, the built-in
// lists in src/data/lists.ts are used.

export type Lists = { shops: string[]; sections: string[]; types: Record<string, string[]> }

const BUILT_IN: Lists = { shops: [...SHOPS], sections: [...SECTIONS], types: TYPES }

function isLists(v: unknown): v is Lists {
  const l = v as Lists
  return (
    !!l &&
    Array.isArray(l.shops) && l.shops.length > 0 && l.shops.every((x) => typeof x === 'string') &&
    Array.isArray(l.sections) && l.sections.length > 0 && l.sections.every((x) => typeof x === 'string') &&
    !!l.types && typeof l.types === 'object' && Object.keys(l.types).length > 0 &&
    Object.values(l.types).every((s) => Array.isArray(s))
  )
}

let cache: Promise<Lists> | undefined

function load(): Promise<Lists> {
  cache ??= fetch(`${DATA_BASE}lists.json`, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then((d: unknown) => (isLists(d) ? d : BUILT_IN))
    .catch(() => BUILT_IN)
  return cache
}

export type ListsApi = Lists & {
  typeNames: string[]
  /** Types to offer once a section is chosen. A section with no linked types offers them all. */
  typesForSection: (section: string) => string[]
}

export function withHelpers(l: Lists): ListsApi {
  const typeNames = Object.keys(l.types)
  return {
    ...l,
    typeNames,
    typesForSection(section) {
      const matched = typeNames.filter((t) => t !== 'Other' && l.types[t].includes(section))
      if (matched.length === 0) return typeNames
      return typeNames.includes('Other') ? [...matched, 'Other'] : matched
    },
  }
}

export function useLists(): ListsApi {
  const [lists, setLists] = useState<Lists>(BUILT_IN)
  useEffect(() => {
    let live = true
    load().then((l) => live && setLists(l))
    return () => {
      live = false
    }
  }, [])
  return withHelpers(lists)
}
