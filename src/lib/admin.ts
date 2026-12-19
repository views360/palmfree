import { useEffect, useState } from 'react'

// The admin key is a password you choose and store in the Apps Script's
// Script properties as ADMIN_KEY. Entering it on #/admin saves it on this
// device only, which shows the Withdraw and Remove buttons on product pages.

const KEY = 'palmfree-admin-key'
const EVENT = 'palmfree-admin-change'
let memoryKey = ''

export function getAdminKey(): string {
  try {
    return localStorage.getItem(KEY) ?? memoryKey
  } catch {
    return memoryKey
  }
}

export function setAdminKey(value: string): void {
  memoryKey = value
  try {
    if (value) localStorage.setItem(KEY, value)
    else localStorage.removeItem(KEY)
  } catch {
    // Storage blocked (private browsing): admin mode lasts until the page closes.
  }
  window.dispatchEvent(new Event(EVENT))
}

export function useAdminKey(): string {
  const [key, setKey] = useState(getAdminKey)
  useEffect(() => {
    const onChange = () => setKey(getAdminKey())
    window.addEventListener(EVENT, onChange)
    window.addEventListener('storage', onChange)
    return () => {
      window.removeEventListener(EVENT, onChange)
      window.removeEventListener('storage', onChange)
    }
  }, [])
  return key
}
