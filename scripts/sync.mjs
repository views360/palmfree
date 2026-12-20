// Copies published products and their photos from the Google Sheet (via the
// Apps Script web app) into public/data/. Run by the GitHub workflow every hour.
//
//   SUBMIT_URL=https://script.google.com/macros/s/.../exec node scripts/sync.mjs
//
// Writes:
//   public/data/products.json   the list the website searches
//   public/data/photos/<id>.webp  shrunken ingredients photos (about 1000 px)
//   public/data/photo-index.json  which Drive file each photo came from, so
//                                 unchanged photos aren't downloaded again

import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const url = process.env.SUBMIT_URL
if (!url) {
  console.log('SUBMIT_URL is not set; skipping sync.')
  process.exit(0)
}

const dataDir = path.resolve('public/data')
const photoDir = path.join(dataDir, 'photos')
await mkdir(photoDir, { recursive: true })

async function getJson(query) {
  const res = await fetch(`${url}?${query}`, { redirect: 'follow' })
  if (!res.ok) throw new Error(`${query}: HTTP ${res.status}`)
  const body = await res.json()
  if (!body.ok) throw new Error(`${query}: ${body.error}`)
  return body
}

const { products, lists } = await getJson('action=products')
if (!Array.isArray(products)) throw new Error('Unexpected reply: no products list')
// Safety net: never wipe the site because of a bad reply.
if (products.length === 0) throw new Error('The Sheet returned no published products; leaving the site as it is.')

let index = {}
try {
  index = JSON.parse(await readFile(path.join(dataDir, 'photo-index.json'), 'utf8'))
} catch {}

const nextIndex = {}
for (const p of products) {
  const fileId = p.photoFileId
  delete p.photoFileId
  if (!fileId) continue
  const name = `${p.id}.webp`
  const target = path.join(photoDir, name)
  if (index[p.id] !== fileId) {
    try {
      const photo = await getJson(`action=photo&id=${encodeURIComponent(p.id)}`)
      const buf = Buffer.from(photo.base64, 'base64')
      await sharp(buf).rotate().resize({ width: 1000, height: 1400, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toFile(target)
      console.log(`photo ${name} updated`)
    } catch (e) {
      console.warn(`photo for ${p.id} skipped: ${e.message}`)
      if (!index[p.id]) continue
    }
  }
  nextIndex[p.id] = fileId
  p.photo = `photos/${name}`
}

// Remove photos of products that are no longer published.
for (const f of await readdir(photoDir)) {
  if (f.endsWith('.webp') && !nextIndex[f.replace(/\.webp$/, '')]) {
    await rm(path.join(photoDir, f))
    console.log(`photo ${f} removed`)
  }
}

// Drop empty fields to keep the file small.
const tidy = products.map((p) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== '')))
tidy.sort((a, b) => a.id.localeCompare(b.id))

const out = JSON.stringify({ products: tidy }, null, 2) + '\n'
const file = path.join(dataDir, 'products.json')
let before = ''
try {
  before = await readFile(file, 'utf8')
} catch {}
if (before.replace(/"generatedAt":[^\n]*\n\s*/, '') !== out.replace(/"generatedAt":[^\n]*\n\s*/, '')) {
  await writeFile(file, JSON.stringify({ generatedAt: new Date().toISOString(), products: tidy }, null, 2) + '\n')
  console.log(`products.json updated: ${tidy.length} products`)
} else {
  console.log('products.json unchanged')
}
await writeFile(path.join(dataDir, 'photo-index.json'), JSON.stringify(nextIndex, null, 2) + '\n')

// Shops, sections and product types from the Sheet's tabs. Only written when
// the Sheet supplied all three, so the site keeps its built-in lists otherwise.
const listsFile = path.join(dataDir, 'lists.json')
const goodLists =
  lists &&
  Array.isArray(lists.shops) && lists.shops.length > 0 &&
  Array.isArray(lists.sections) && lists.sections.length > 0 &&
  lists.types && typeof lists.types === 'object' && Object.keys(lists.types).length > 0
if (goodLists) {
  const next = JSON.stringify({ shops: lists.shops, sections: lists.sections, types: lists.types }, null, 2) + '\n'
  let prev = ''
  try {
    prev = await readFile(listsFile, 'utf8')
  } catch {}
  if (prev !== next) {
    await writeFile(listsFile, next)
    console.log(`lists.json updated: ${lists.shops.length} shops, ${lists.sections.length} sections, ${Object.keys(lists.types).length} types`)
  }
} else {
  console.log('The Sheet sent no lists; keeping the current ones.')
}
