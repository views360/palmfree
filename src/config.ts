// These values come from GitHub repository variables at build time
// (Settings → Secrets and variables → Actions → Variables).
// For local development, put them in a file called .env.local.

/** The Apps Script web app address that receives submissions and reports. */
export const SUBMIT_URL: string = import.meta.env.VITE_SUBMIT_URL ?? ''

/** Cloudflare Turnstile site key. Leave empty to turn bot checks off. */
export const TURNSTILE_SITE_KEY: string = import.meta.env.VITE_TURNSTILE_SITE_KEY ?? ''

/** Where products.json and photos live, relative to the site. */
export const DATA_BASE = `${import.meta.env.BASE_URL}data/`

/** Entries not re-checked for this many days show a "please re-check" note. */
export const RECHECK_AFTER_DAYS = 365

/** A product seen in this many shops or more is marked "Widely available". */
export const WIDELY_AVAILABLE_SHOPS = 4
