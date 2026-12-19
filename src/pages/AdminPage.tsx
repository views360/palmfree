import { useState } from 'react'
import { setAdminKey, useAdminKey } from '../lib/admin'
import { send, submissionsEnabled } from '../lib/api'
import { href } from '../lib/router'

/**
 * Turns admin mode on or off on this device. Not linked from the menus:
 * open #/admin directly. The key is checked against ADMIN_KEY in the
 * Apps Script's Script properties.
 */
export function AdminPage() {
  const saved = useAdminKey()
  const [value, setValue] = useState('')
  const [state, setState] = useState<'idle' | 'checking' | { error: string }>('idle')

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:py-14">
      <h1 className="font-display text-4xl font-bold tracking-[-0.03em]">Admin mode</h1>
      {saved ? (
        <>
          <p className="mt-4 rounded-md bg-leaf-soft p-4">
            Admin mode is on for this device. Product pages show <b>Withdraw</b> and <b>Remove from shop</b> buttons.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <a className="btn-primary" href={href('/')}>
              Go to products
            </a>
            <button className="btn-quiet" onClick={() => setAdminKey('')}>
              Turn off admin mode here
            </button>
          </div>
        </>
      ) : (
        <form
          className="mt-6 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault()
            setState('checking')
            const r = await send({ kind: 'admin', action: 'check', productId: '', adminKey: value.trim() })
            if (r.ok) {
              setAdminKey(value.trim())
              setState('idle')
              setValue('')
            } else setState({ error: r.error })
          }}
        >
          <p className="text-ink-soft">
            Enter the admin key you saved as ADMIN_KEY in the Apps Script’s Script properties. It’s remembered on this device
            only.
          </p>
          <label className="block">
            <span className="label">Admin key</span>
            <input className="field" type="password" autoComplete="current-password" value={value} onChange={(e) => setValue(e.target.value)} />
          </label>
          {typeof state === 'object' && <p className="text-palm">{state.error}</p>}
          <button className="btn-primary" disabled={!value.trim() || state === 'checking' || !submissionsEnabled}>
            {state === 'checking' ? 'Checking…' : 'Turn on admin mode'}
          </button>
        </form>
      )}
    </div>
  )
}
