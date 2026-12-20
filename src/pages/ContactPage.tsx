import { useCallback, useState } from 'react'
import { Turnstile } from '../components/Turnstile'
import { send, submissionsEnabled } from '../lib/api'
import { href, previousPage } from '../lib/router'
import { TURNSTILE_SITE_KEY } from '../config'
import { TOPICS } from '../lib/contact'

export function ContactPage({ params }: { params: URLSearchParams }) {
  const topicIndex = Number(params.get('topic'))
  const context = params.get('context') ?? ''
  const [topic, setTopic] = useState<string>(TOPICS[topicIndex] ?? TOPICS[0])
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [website, setWebsite] = useState('')
  const [token, setToken] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | { error: string }>('idle')
  const onToken = useCallback((t: string) => setToken(t), [])

  if (state === 'sent') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="inline-block rounded-[3px] bg-ticket px-3 py-1 font-bold">Message sent</div>
        <h1 className="mt-4 font-display text-4xl font-bold tracking-[-0.03em]">Thank you</h1>
        <p className="mt-3 text-lg">
          {email ? 'You’ll get a reply by email, usually within a few days.' : 'Your message has been received.'}
        </p>
        <a className="btn-primary mt-6" href={href('/')}>
          Back to search
        </a>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
      <h1 className="font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">Get in touch</h1>
      <p className="mt-3 text-lg text-ink-soft">
        Found something that isn’t working, or have a question or idea? Send a message here. To flag a problem with one
        product, use “Report a problem” on its page instead.
      </p>

      {!submissionsEnabled && (
        <p className="mt-5 rounded-md border border-caution/40 bg-caution-soft p-4">Messages aren’t switched on yet.</p>
      )}

      <form
        className="mt-8 space-y-5"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault()
          if (message.trim().length < 5) return setState({ error: 'Write a short message first.' })
          if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setState({ error: 'Check the email address, or leave it empty.' })
          if (TURNSTILE_SITE_KEY && !token) return setState({ error: 'Wait for the bot check to finish, then send again.' })
          setState('sending')
          const r = await send({
            kind: 'contact',
            topic,
            message: context ? `${message.trim()}\n\nError shown: ${context}` : message.trim(),
            email: email.trim(),
            page: previousPage() || document.referrer || 'Opened directly',
            device: navigator.userAgent,
            website,
            turnstileToken: token,
          })
          setState(r.ok ? 'sent' : { error: r.error })
        }}
      >
        <label className="block max-w-sm">
          <span className="label">What’s it about?</span>
          <select className="field" value={topic} onChange={(e) => setTopic(e.target.value)}>
            {TOPICS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>

        {context && (
          <p className="rounded-md bg-paper p-3 text-[0.95rem] ring-1 ring-line">
            <span className="font-bold">The error you saw</span> will be included: “{context}”
          </p>
        )}

        <label className="block">
          <span className="label">Your message</span>
          <textarea
            className="field"
            rows={6}
            maxLength={2000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={topic === TOPICS[0] ? 'What were you doing when it went wrong, and on which phone or computer?' : ''}
          />
        </label>

        <label className="block">
          <span className="label">Your email (optional)</span>
          <input className="field" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <span className="hint">Only if you’d like a reply. It isn’t shown anywhere or used for anything else.</span>
        </label>

        {/* Bots fill in every box; people never see this one. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label>
            Website
            <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </label>
        </div>

        <Turnstile onToken={onToken} />
        {typeof state === 'object' && <p className="text-palm">{state.error}</p>}
        <button className="btn-primary" disabled={state === 'sending' || !submissionsEnabled}>
          {state === 'sending' ? 'Sending…' : 'Send message'}
        </button>
        <p className="hint">Your browser type is sent with the message to help track down problems.</p>
      </form>
    </div>
  )
}
