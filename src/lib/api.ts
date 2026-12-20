import { SUBMIT_URL } from '../config'

export type SubmissionPayload = {
  kind: 'submission'
  shop: string
  section: string
  type: string
  brand: string
  name: string
  subtype: string
  packSize: string
  seasonal: boolean
  season: string
  aisleSign: string
  ingredients: string
  caution: string[]
  notes: string
  submitterName: string
  showName: boolean
  email: string
  photo: { base64: string; mimeType: 'image/jpeg' }
  turnstileToken: string
}

export type ReportPayload = {
  kind: 'report'
  productId: string
  reason: string
  /** The shop concerned, for "no longer sold" reports */
  shop: string
  details: string
  turnstileToken: string
}

export type PhotoPayload = {
  kind: 'photo'
  productId: string
  ingredients: string
  photo: { base64: string; mimeType: 'image/jpeg' }
  turnstileToken: string
}

export type SightingPayload = {
  kind: 'sighting'
  productId: string
  shop: string
  section: string
  aisleSign: string
  turnstileToken: string
}

export type ContactPayload = {
  kind: 'contact'
  topic: string
  message: string
  /** Optional, only so you can reply */
  email: string
  /** The page and browser the message was sent from, to help with fault-finding */
  page: string
  device: string
  /** Hidden "website" field that only bots fill in */
  website: string
  turnstileToken: string
}

export type AdminPayload = {
  kind: 'admin'
  action: 'withdraw' | 'removeListing' | 'check'
  productId: string
  shop?: string
  adminKey: string
}

type Reply = { ok: true; id?: string; message?: string } | { ok: false; error: string }

export const submissionsEnabled = Boolean(SUBMIT_URL)

/**
 * Send to the Apps Script web app. The body is sent as text/plain so the
 * browser makes a "simple" request, which Apps Script can answer.
 */
export async function send(
  payload: SubmissionPayload | ReportPayload | PhotoPayload | SightingPayload | ContactPayload | AdminPayload,
): Promise<Reply> {
  if (!SUBMIT_URL) return { ok: false, error: 'Submissions are not switched on yet.' }
  let res: Response
  try {
    res = await fetch(SUBMIT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
    })
  } catch {
    return { ok: false, error: 'No connection. Check your signal and send again; your details are still here.' }
  }
  try {
    const reply = (await res.json()) as Reply
    return reply
  } catch {
    return { ok: false, error: `The server replied with an unexpected answer (status ${res.status}). Try again in a minute.` }
  }
}
