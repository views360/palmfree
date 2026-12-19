import { useEffect, useRef } from 'react'
import { TURNSTILE_SITE_KEY } from '../config'

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string
      remove: (id: string) => void
    }
  }
}

let scriptPromise: Promise<void> | undefined

function loadScript(): Promise<void> {
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('Bot check failed to load'))
    document.head.appendChild(s)
  })
  return scriptPromise
}

/** Cloudflare Turnstile bot check. Renders nothing when no site key is set. */
export function Turnstile({ onToken }: { onToken: (token: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !ref.current) return
    let id: string | undefined
    let live = true
    loadScript()
      .then(() => {
        if (!live || !ref.current || !window.turnstile) return
        id = window.turnstile.render(ref.current, {
          sitekey: TURNSTILE_SITE_KEY,
          callback: (t: string) => onToken(t),
          'expired-callback': () => onToken(''),
          theme: 'light',
        })
      })
      .catch(() => onToken(''))
    return () => {
      live = false
      if (id && window.turnstile) window.turnstile.remove(id)
    }
  }, [onToken])
  if (!TURNSTILE_SITE_KEY) return null
  return <div ref={ref} />
}
