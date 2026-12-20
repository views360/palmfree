import { href } from './router'

export const TOPICS = ['Something isn’t working', 'A question', 'A suggestion', 'Something else'] as const

/** Link to the contact page with the problem already described, for use beside error messages. */
export function contactHref(context: string): string {
  return href('/contact', new URLSearchParams({ topic: '0', context }))
}
