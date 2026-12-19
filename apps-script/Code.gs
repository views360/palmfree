/**
 * palmfree: Google Apps Script back end.
 *
 * Bind this script to your Google Sheet (Extensions → Apps Script), paste this
 * file in, run setup() once, then deploy it as a web app:
 *   Deploy → New deployment → Web app
 *   Execute as: Me
 *   Who has access: Anyone (even anonymous)  (shown as "Anyone" on some accounts)
 *
 * What it does
 *   doPost   receives submissions and problem reports from the website
 *   doGet    gives the GitHub job the published products and their photos
 *   onStatusEdit   when you set a submission's Status to Approved, creates the
 *                  product, emails the submitter if they asked, and deletes
 *                  their email address
 *   dailyJobs      emails you a digest of waiting submissions and deletes
 *                  photos of rejected submissions after 30 days
 */

// ---------------------------------------------------------------- settings

const TABS = {
  submissions: 'Submissions',
  products: 'Products',
  listings: 'Listings',
  reports: 'Reports',
  shops: 'Shops',
  sections: 'Sections',
  types: 'Types',
}

const HEADERS = {
  Submissions: [
    'Submission ID', 'Submitted at', 'Status', 'Warning words', 'Photo', 'Shop', 'Section', 'Product type',
    'Brand', 'Product name', 'Variant', 'Pack size', 'Seasonal', 'Season', 'Aisle sign', 'Ingredients text',
    'Caution', 'Notes', 'Submitter name', 'Show name', 'Email', 'Photo file ID', 'Admin notes', 'Reviewed at',
    'Product ID',
  ],
  Products: [
    'Product ID', 'Status', 'Brand', 'Own brand of', 'Product name', 'Product type', 'Variant', 'Pack size',
    'Cocoa %', 'Seasonal', 'Season', 'Ingredients text', 'Caution', 'Photo file ID', 'Added at', 'Added by',
    'Last verified',
  ],
  Listings: ['Product ID', 'Shop', 'Section', 'Aisle sign'],
  Reports: ['Report ID', 'Created at', 'Product ID', 'Reason', 'Details', 'Resolved'],
}

const STATUSES = ['Pending', 'Approved', 'Hold', 'Rejected']
const PRODUCT_STATUSES = ['Published', 'Withdrawn']
const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const MAX_SUBMISSIONS_PER_HOUR = 60
const REJECTED_PHOTO_DAYS = 30

// Keep these lists in step with src/data/lists.ts in the website code.
const SHOPS = [
  'Aldi', 'Amazon UK', 'Asda', 'B&M', 'Boots', 'Co-op', 'Costco', 'Farmfoods', 'Holland & Barrett',
  'Home Bargains', 'Iceland', 'Lidl', 'M&S Food', 'Morrisons', 'Ocado', "Sainsbury's", 'Superdrug', 'Tesco',
  'The Food Warehouse', 'Waitrose', 'Other',
]
const SECTIONS = [
  'Bakery & Bread', 'Biscuits, Cakes & Cereal Bars', 'Chilled & Dairy', 'Condiments, Sauces & Dressings',
  'Confectionery & Sweets', 'Cooking Oils, Baking & Flour', 'Crisps, Nuts & Savoury Snacks',
  'Drinks, Tea, Coffee & Alcohol', 'Free From', 'Fresh Meat, Fish, Fruit & Veg', 'Frozen Food',
  'Household & Cleaning', 'Pantry, Tins, Pasta, Rice & Spreads', 'Pet Food & Care',
  'Toiletries, Skincare & Cosmetics', 'World Foods',
]
const TYPES = [
  'Baking Ingredients', 'Biscuits & Cookies', 'Bread, Rolls & Wraps', 'Breakfast Cereal & Granola',
  'Butter & Yoghurt', 'Cakes & Pastries', 'Cereal Bars & Flapjacks', 'Cheese & Dairy Alternatives', 'Chocolate',
  'Chocolate & Nut Spreads', 'Cooking Oil', 'Crisps', 'Dairy Milk & Plant Milk', 'Deodorant',
  'Dessert Mixes & Puddings', 'Dog & Cat Food / Treats', 'Frozen Meals', 'Ice Cream & Lollies', 'Icing & Frosting',
  'Jam, Marmalade & Honey', 'Ketchup, Mayo & Dressings', 'Laundry Detergent & Fabric Softener',
  'Lip Balm & Hand Cream', 'Margarine & Spreadable Butter', 'Nuts & Seeds', 'Pasta, Rice & Noodles',
  'Peanut Butter', 'Popcorn', 'Ready Meals & Pies', 'Savoury Crackers & Rice Cakes', 'Sauces & Gravy',
  'Shampoo & Conditioner', 'Soap, Shower Gel & Bath', 'Soft Drinks & Juice', 'Soup', 'Stocks, Herbs & Spices',
  'Sweets & Gummies', 'Tea & Coffee', 'Tinned & Jarred Food', 'Toothpaste & Oral Care',
  'Washing-Up Liquid & Household Cleaners', 'Wine, Beer & Spirits', 'Other',
]

// The four products already in the old report, so the site isn't empty.
const STARTER_PRODUCTS = [
  ['p-0001', 'Published', 'Fin Carré', 'Lidl', 'Fruit & Nut Milk Chocolate', 'Chocolate', 'Milk', '', '', 'No', '', '', '', '', '', '', ''],
  ['p-0002', 'Published', 'Rivercote', 'Lidl', 'Savoury Crackers', 'Savoury Crackers & Rice Cakes', 'Lightly Salted', '', '', 'No', '', '', '', '', '', '', ''],
  ['p-0003', 'Published', 'Divine Chocolate', '', 'Deliciously Rich Dark Chocolate', 'Chocolate', 'Dark', '90 g', 70, 'No', '', '', '', '', '', '', ''],
  ['p-0004', 'Published', "Tony's Chocolonely", '', 'Milk Chocolate', 'Chocolate', 'Milk', '180 g', 32, 'No', '', '', '', '', '', '', ''],
]
const STARTER_LISTINGS = [
  ['p-0001', 'Lidl', 'Confectionery & Sweets', ''],
  ['p-0002', 'Lidl', 'Crisps, Nuts & Savoury Snacks', ''],
  ['p-0003', 'Asda', 'Confectionery & Sweets', ''],
  ['p-0004', 'Asda', 'Confectionery & Sweets', ''],
]

// Words shown in the "Warning words" column, matching the website's rules.
const PALM_WORDS = /\b(palm(\s+kernel)?(\s+(oil|fat|stearin|olein)s?)?|palm(ate|itate|itic acid|olein)|elaeis guineensis|rspo)\b/gi
const CAUTION_WORDS = /\b(vegetable\s+(oils?|fats?)(?!\s*\()|E\s?47[12][a-f]?|mono-?\s*(and|&)\s*di-?glycerides|glyceryl stearate|stearic acid)\b/gi

// ------------------------------------------------------------------ set-up

/** Run once from the editor. Safe to run again: it only adds what's missing. */
function setup() {
  const ss = SpreadsheetApp.getActive()
  for (const name of Object.keys(HEADERS)) {
    let sh = ss.getSheetByName(name)
    if (!sh) sh = ss.insertSheet(name)
    if (sh.getLastRow() === 0) {
      sh.appendRow(HEADERS[name])
      sh.setFrozenRows(1)
      sh.getRange(1, 1, 1, HEADERS[name].length).setFontWeight('bold')
    }
  }
  writeList(ss, TABS.shops, 'Shop', SHOPS)
  writeList(ss, TABS.sections, 'Section', SECTIONS)
  writeList(ss, TABS.types, 'Product type', TYPES)

  const products = ss.getSheetByName(TABS.products)
  if (products.getLastRow() === 1) {
    products.getRange(2, 1, STARTER_PRODUCTS.length, STARTER_PRODUCTS[0].length).setValues(STARTER_PRODUCTS)
    const listings = ss.getSheetByName(TABS.listings)
    listings.getRange(2, 1, STARTER_LISTINGS.length, 4).setValues(STARTER_LISTINGS)
  }

  addDropdowns(ss)

  const props = PropertiesService.getScriptProperties()
  if (!props.getProperty('PHOTO_FOLDER_ID')) {
    const folder = DriveApp.createFolder('palmfree photos (private)')
    props.setProperty('PHOTO_FOLDER_ID', folder.getId())
  }

  for (const t of ScriptApp.getProjectTriggers()) ScriptApp.deleteTrigger(t)
  ScriptApp.newTrigger('onStatusEdit').forSpreadsheet(ss).onEdit().create()
  ScriptApp.newTrigger('dailyJobs').timeBased().everyDays(1).atHour(8).create()

  Logger.log('Set-up complete. Now add TURNSTILE_SECRET and SITE_URL in Project Settings → Script properties, then deploy as a web app.')
}

function writeList(ss, name, header, values) {
  let sh = ss.getSheetByName(name)
  if (!sh) sh = ss.insertSheet(name)
  if (sh.getLastRow() > 0) return
  sh.getRange(1, 1, values.length + 1, 1).setValues([[header]].concat(values.map((v) => [v])))
  sh.setFrozenRows(1)
  sh.getRange(1, 1).setFontWeight('bold')
}

function addDropdowns(ss) {
  const listRule = (tab) =>
    SpreadsheetApp.newDataValidation().requireValueInRange(ss.getSheetByName(tab).getRange('A2:A'), true).build()
  const valuesRule = (values) => SpreadsheetApp.newDataValidation().requireValueInList(values, true).build()
  const sub = ss.getSheetByName(TABS.submissions)
  const col = (sheet, header) => HEADERS[sheet].indexOf(header) + 1
  const rows = 2000
  sub.getRange(2, col('Submissions', 'Status'), rows).setDataValidation(valuesRule(STATUSES))
  sub.getRange(2, col('Submissions', 'Shop'), rows).setDataValidation(listRule(TABS.shops))
  sub.getRange(2, col('Submissions', 'Section'), rows).setDataValidation(listRule(TABS.sections))
  sub.getRange(2, col('Submissions', 'Product type'), rows).setDataValidation(listRule(TABS.types))
  const prod = ss.getSheetByName(TABS.products)
  prod.getRange(2, col('Products', 'Status'), rows).setDataValidation(valuesRule(PRODUCT_STATUSES))
  prod.getRange(2, col('Products', 'Product type'), rows).setDataValidation(listRule(TABS.types))
  const lst = ss.getSheetByName(TABS.listings)
  lst.getRange(2, col('Listings', 'Shop'), rows).setDataValidation(listRule(TABS.shops))
  lst.getRange(2, col('Listings', 'Section'), rows).setDataValidation(listRule(TABS.sections))

  // Highlight submissions that have warning words.
  const warnCol = col('Submissions', 'Warning words')
  const letter = String.fromCharCode(64 + warnCol)
  const rule = SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied(`=LEN($${letter}2)>0`)
    .setBackground('#fde4e1')
    .setRanges([sub.getRange(2, 1, rows, HEADERS.Submissions.length)])
    .build()
  sub.setConditionalFormatRules([rule])
}

// ---------------------------------------------------------------- web app

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents)
    if (!verifyTurnstile(body.turnstileToken)) return reply({ ok: false, error: 'The bot check failed. Reload the page and try again.' })
    if (body.kind === 'submission') return reply(saveSubmission(body))
    if (body.kind === 'report') return reply(saveReport(body))
    return reply({ ok: false, error: 'Unknown request.' })
  } catch (err) {
    console.error(err)
    return reply({ ok: false, error: 'Something went wrong saving this. Try again in a minute.' })
  }
}

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || ''
  if (action === 'products') return reply({ ok: true, products: publishedProducts() })
  if (action === 'photo') return reply(publishedPhoto(e.parameter.id))
  return reply({ ok: true, service: 'palmfree' })
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)
}

function verifyTurnstile(token) {
  const secret = PropertiesService.getScriptProperties().getProperty('TURNSTILE_SECRET')
  if (!secret) return true // bot check not set up
  if (!token) return false
  const res = UrlFetchApp.fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'post',
    payload: { secret: secret, response: token },
    muteHttpExceptions: true,
  })
  try {
    return JSON.parse(res.getContentText()).success === true
  } catch (err) {
    return false
  }
}

function underRateLimit() {
  const cache = CacheService.getScriptCache()
  const key = 'submissions-' + Utilities.formatDate(new Date(), 'UTC', 'yyyyMMddHH')
  const n = Number(cache.get(key) || 0)
  if (n >= MAX_SUBMISSIONS_PER_HOUR) return false
  cache.put(key, String(n + 1), 3600)
  return true
}

const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 200)
// Stop a value being read as a formula when it lands in the Sheet.
const safe = (v) => (/^[=+\-@]/.test(v) ? "'" + v : v)

function saveSubmission(b) {
  if (!underRateLimit()) return { ok: false, error: 'Lots of submissions are arriving right now. Try again in an hour.' }
  const required = { brand: b.brand, name: b.name, shop: b.shop, section: b.section, type: b.type }
  for (const k of Object.keys(required)) if (!clean(required[k])) return { ok: false, error: `Missing ${k}.` }
  if (SHOPS.indexOf(b.shop) < 0 || SECTIONS.indexOf(b.section) < 0 || TYPES.indexOf(b.type) < 0)
    return { ok: false, error: 'Choose the shop, section and type from the lists.' }
  if (!b.photo || !b.photo.base64) return { ok: false, error: 'A photo of the ingredients is required.' }

  const bytes = Utilities.base64Decode(b.photo.base64)
  if (bytes.length > MAX_PHOTO_BYTES) return { ok: false, error: 'The photo is too large. Try taking it again.' }
  if (!(bytes[0] === -1 && bytes[1] === -40)) return { ok: false, error: 'The photo must be a JPEG.' } // FF D8

  const ingredients = clean(b.ingredients, 3000)
  const palm = ingredients.match(PALM_WORDS) || []
  if (palm.length) return { ok: false, error: 'The ingredients include palm oil, so this product can’t be listed.' }
  const caution = ingredients.match(CAUTION_WORDS) || []

  const lock = LockService.getScriptLock()
  lock.waitLock(20000)
  try {
    const id = 's-' + Utilities.formatDate(new Date(), 'Europe/London', 'yyyyMMdd-HHmmss') + '-' + Math.floor(Math.random() * 1000)
    const folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('PHOTO_FOLDER_ID'))
    const file = folder.createFile(Utilities.newBlob(bytes, 'image/jpeg', id + '.jpg'))
    const email = clean(b.email, 254)
    const row = {
      'Submission ID': id,
      'Submitted at': new Date(),
      Status: 'Pending',
      'Warning words': unique(caution).join(', '),
      Photo: `=HYPERLINK("${file.getUrl()}", "Open photo")`,
      Shop: b.shop,
      Section: b.section,
      'Product type': b.type,
      Brand: safe(clean(b.brand, 120)),
      'Product name': safe(clean(b.name, 160)),
      Variant: safe(clean(b.subtype, 120)),
      'Pack size': safe(clean(b.packSize, 40)),
      Seasonal: b.seasonal ? 'Yes' : 'No',
      Season: safe(clean(b.season, 40)),
      'Aisle sign': safe(clean(b.aisleSign, 120)),
      'Ingredients text': safe(ingredients),
      Caution: cautionNotes(caution).join('; '),
      Notes: safe(clean(b.notes, 1000)),
      'Submitter name': safe(clean(b.submitterName, 80)),
      'Show name': b.showName ? 'Yes' : 'No',
      Email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '',
      'Photo file ID': file.getId(),
    }
    appendRow(TABS.submissions, row)
    return { ok: true, id: id }
  } finally {
    lock.releaseLock()
  }
}

function saveReport(b) {
  if (!underRateLimit()) return { ok: false, error: 'Too many reports right now. Try again in an hour.' }
  const lock = LockService.getScriptLock()
  lock.waitLock(20000)
  try {
    appendRow(TABS.reports, {
      'Report ID': 'r-' + Date.now(),
      'Created at': new Date(),
      'Product ID': clean(b.productId, 40),
      Reason: safe(clean(b.reason, 120)),
      Details: safe(clean(b.details, 1000)),
      Resolved: 'No',
    })
    return { ok: true }
  } finally {
    lock.releaseLock()
  }
}

function appendRow(tab, obj) {
  const sh = SpreadsheetApp.getActive().getSheetByName(tab)
  sh.appendRow(HEADERS[tab].map((h) => (obj[h] === undefined ? '' : obj[h])))
}

/** Turn matched caution words into the short notes shown as badges on the site. */
function cautionNotes(matches) {
  const notes = []
  const text = matches.join(' ').toLowerCase()
  if (/vegetable/.test(text)) notes.push('Contains unspecified vegetable fat')
  if (/e\s?47|glyceride/.test(text)) notes.push('Contains emulsifier E471/E472')
  if (/stear/.test(text)) notes.push('Contains stearate')
  return notes
}

const unique = (arr) => arr.map((s) => s.toLowerCase()).filter((v, i, a) => a.indexOf(v) === i)

// --------------------------------------------------------------- read side

function readTab(tab) {
  const sh = SpreadsheetApp.getActive().getSheetByName(tab)
  const values = sh.getDataRange().getValues()
  const headers = values.shift()
  return values.map((row, i) => {
    const o = { _row: i + 2 }
    headers.forEach((h, j) => (o[h] = row[j]))
    return o
  })
}

const isoDate = (v) => (v instanceof Date ? Utilities.formatDate(v, 'Europe/London', 'yyyy-MM-dd') : v ? String(v) : undefined)

/** Published products in the shape the website reads (photoFileId is used by the sync job only). */
function publishedProducts() {
  const listings = readTab(TABS.listings)
  return readTab(TABS.products)
    .filter((p) => p['Status'] === 'Published' && p['Product ID'])
    .map((p) => {
      const id = String(p['Product ID'])
      const out = {
        id: id,
        brand: String(p['Brand']),
        ownBrandOf: p['Own brand of'] || undefined,
        name: String(p['Product name']),
        type: String(p['Product type']),
        subtype: p['Variant'] ? String(p['Variant']) : undefined,
        packSize: p['Pack size'] ? String(p['Pack size']) : undefined,
        cocoaPercent: p['Cocoa %'] ? Number(p['Cocoa %']) : undefined,
        seasonal: p['Seasonal'] === 'Yes',
        season: p['Season'] || undefined,
        listings: listings
          .filter((l) => String(l['Product ID']) === id)
          .map((l) => ({ shop: l['Shop'], section: l['Section'], aisleSign: l['Aisle sign'] || undefined })),
        caution: p['Caution'] ? String(p['Caution']).split(/\s*;\s*/) : undefined,
        ingredients: p['Ingredients text'] ? String(p['Ingredients text']) : undefined,
        photoFileId: p['Photo file ID'] || undefined,
        addedAt: isoDate(p['Added at']),
        addedBy: p['Added by'] || undefined,
        lastVerified: isoDate(p['Last verified']),
      }
      return out
    })
}

/** The photo of a published product, as base64. Unpublished photos are never returned. */
function publishedPhoto(productId) {
  const p = readTab(TABS.products).find((r) => String(r['Product ID']) === String(productId) && r['Status'] === 'Published')
  if (!p || !p['Photo file ID']) return { ok: false, error: 'No photo.' }
  const blob = DriveApp.getFileById(p['Photo file ID']).getBlob()
  return { ok: true, mimeType: blob.getContentType(), base64: Utilities.base64Encode(blob.getBytes()) }
}

// ---------------------------------------------------------------- approval

/** Installable on-edit trigger (created by setup). Acts when Status becomes Approved. */
function onStatusEdit(e) {
  const sh = e.range.getSheet()
  if (sh.getName() !== TABS.submissions || e.range.getRow() < 2) return
  const statusCol = HEADERS.Submissions.indexOf('Status') + 1
  if (e.range.getColumn() > statusCol || e.range.getLastColumn() < statusCol) return
  for (let r = e.range.getRow(); r <= e.range.getLastRow(); r++) {
    const status = sh.getRange(r, statusCol).getValue()
    if (status === 'Approved') approveRow(r)
    if (status === 'Rejected') stampReviewed(r)
  }
}

function stampReviewed(row) {
  const sh = SpreadsheetApp.getActive().getSheetByName(TABS.submissions)
  const c = (h) => HEADERS.Submissions.indexOf(h) + 1
  if (!sh.getRange(row, c('Reviewed at')).getValue()) sh.getRange(row, c('Reviewed at')).setValue(new Date())
}

function approveRow(row) {
  const lock = LockService.getScriptLock()
  lock.waitLock(20000)
  try {
    const ss = SpreadsheetApp.getActive()
    const sh = ss.getSheetByName(TABS.submissions)
    const c = (h) => HEADERS.Submissions.indexOf(h) + 1
    const values = sh.getRange(row, 1, 1, HEADERS.Submissions.length).getValues()[0]
    const s = {}
    HEADERS.Submissions.forEach((h, i) => (s[h] = values[i]))
    if (s['Product ID']) return // already done

    const norm = (v) => String(v).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    const products = readTab(TABS.products)
    let product = products.find((p) => norm(p['Brand']) === norm(s['Brand']) && norm(p['Product name']) === norm(s['Product name']))
    const today = new Date()
    let productId
    if (product) {
      productId = String(product['Product ID'])
      const pc = (h) => HEADERS.Products.indexOf(h) + 1
      const psh = ss.getSheetByName(TABS.products)
      psh.getRange(product._row, pc('Last verified')).setValue(today)
      if (!product['Photo file ID']) psh.getRange(product._row, pc('Photo file ID')).setValue(s['Photo file ID'])
      if (!product['Ingredients text'] && s['Ingredients text']) psh.getRange(product._row, pc('Ingredients text')).setValue(s['Ingredients text'])
    } else {
      productId = nextProductId(products)
      appendRow(TABS.products, {
        'Product ID': productId,
        Status: 'Published',
        Brand: s['Brand'],
        'Product name': s['Product name'],
        'Product type': s['Product type'],
        Variant: s['Variant'],
        'Pack size': s['Pack size'],
        Seasonal: s['Seasonal'],
        Season: s['Season'],
        'Ingredients text': s['Ingredients text'],
        Caution: s['Caution'],
        'Photo file ID': s['Photo file ID'],
        'Added at': today,
        'Added by': s['Show name'] === 'Yes' ? s['Submitter name'] : '',
        'Last verified': today,
      })
    }
    const listings = readTab(TABS.listings)
    const listed = listings.some((l) => String(l['Product ID']) === productId && l['Shop'] === s['Shop'])
    if (!listed) appendRow(TABS.listings, { 'Product ID': productId, Shop: s['Shop'], Section: s['Section'], 'Aisle sign': s['Aisle sign'] })

    sh.getRange(row, c('Product ID')).setValue(productId)
    sh.getRange(row, c('Reviewed at')).setValue(today)

    if (s['Email']) {
      notifySubmitter(s['Email'], s['Brand'] + ' ' + s['Product name'], productId)
      sh.getRange(row, c('Email')).setValue('') // used once, then deleted
    }
  } finally {
    lock.releaseLock()
  }
}

function nextProductId(products) {
  const max = products.reduce((m, p) => Math.max(m, Number(String(p['Product ID']).replace(/\D/g, '')) || 0), 0)
  return 'p-' + String(max + 1).padStart(4, '0')
}

function notifySubmitter(email, productName, productId) {
  const site = PropertiesService.getScriptProperties().getProperty('SITE_URL') || ''
  const link = site ? `${site.replace(/\/$/, '')}/#/product/${encodeURIComponent(productId)}` : ''
  MailApp.sendEmail({
    to: email,
    subject: `Approved: ${productName} on palmfree`,
    body:
      `Thanks for adding ${productName}. It has been checked and approved, and will be live on palmfree within the hour.` +
      (link ? `\n\n${link}` : '') +
      '\n\nYour email address has now been deleted. This is the only message you will get.',
  })
}

// ------------------------------------------------------------- daily jobs

function dailyJobs() {
  const subs = readTab(TABS.submissions)
  const pending = subs.filter((s) => s['Status'] === 'Pending')
  const reports = readTab(TABS.reports).filter((r) => r['Resolved'] !== 'Yes')
  if (pending.length || reports.length) {
    MailApp.sendEmail({
      to: Session.getEffectiveUser().getEmail(),
      subject: `palmfree: ${pending.length} submission(s) and ${reports.length} report(s) waiting`,
      body: `Open the Sheet to review them:\n${SpreadsheetApp.getActive().getUrl()}`,
    })
  }

  // Delete photos and emails of submissions rejected more than 30 days ago.
  const sh = SpreadsheetApp.getActive().getSheetByName(TABS.submissions)
  const c = (h) => HEADERS.Submissions.indexOf(h) + 1
  const cutoff = Date.now() - REJECTED_PHOTO_DAYS * 86400000
  for (const s of subs) {
    if (s['Status'] !== 'Rejected' || !s['Reviewed at'] || new Date(s['Reviewed at']).getTime() > cutoff) continue
    if (s['Photo file ID'] && s['Photo file ID'] !== 'deleted') {
      try {
        DriveApp.getFileById(s['Photo file ID']).setTrashed(true)
      } catch (err) {
        console.warn('Photo already gone', s['Photo file ID'])
      }
      sh.getRange(s._row, c('Photo file ID')).setValue('deleted')
      sh.getRange(s._row, c('Photo')).setValue('')
    }
    if (s['Email']) sh.getRange(s._row, c('Email')).setValue('')
  }
}
