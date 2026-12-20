import { useEffect, useState } from 'react'

// Hash-based routing (#/submit, #/product/abc) works on GitHub Pages
// without any server configuration.

export type Route = { path: string; params: URLSearchParams }

let lastPage = ''

/** The address of the last page visited before the contact page, for fault-finding. */
export function previousPage(): string {
  return lastPage
}

function readHash(): Route {
  const raw = window.location.hash.replace(/^#/, '') || '/'
  const [path, query = ''] = raw.split('?')
  if (path !== '/contact') lastPage = window.location.href
  return { path: path || '/', params: new URLSearchParams(query) }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(readHash)
  useEffect(() => {
    const onChange = () => setRoute(readHash())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export function href(path: string, params?: URLSearchParams): string {
  const q = params?.toString()
  return `#${path}${q ? `?${q}` : ''}`
}

/** Change the address without adding a history entry (used while typing). */
export function replaceRoute(path: string, params?: URLSearchParams): void {
  const next = href(path, params)
  if (next !== window.location.hash) {
    history.replaceState(null, '', next)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
}
