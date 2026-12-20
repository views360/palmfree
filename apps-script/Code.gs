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
 *   saveSighting   "Seen it in another shop?": emails you Add / Dismiss
 *                  buttons; Add puts the shop on the product
 *   savePhotoUpdate  an ingredients photo for a product listed without one
 *                  (or a newer one); Approve puts it on the product
 *   saveMessage    receives messages from the site's contact form and
 *                  emails them to you (reply goes straight to the sender)
 *   notifyAdmin    emails you each new submission with its photo and
 *                  Approve / Hold / Reject buttons
 *
 * Optional script properties (Project Settings → Script properties)
 *   SITE_URL          https://views360.github.io/palmfree
 *   TURNSTILE_SECRET  Cloudflare Turnstile secret key
 *   GITHUB_TOKEN      lets approvals publish the site straight away
 *   GITHUB_REPO       defaults to views360/palmfree
 *   ADMIN_KEY         a long password of your choosing; entering it at
 *                     <site>/#/admin turns on Withdraw buttons on that device
 */

// ---------------------------------------------------------------- settings

const TABS = {
  submissions: 'Submissions',
  products: 'Products',
  listings: 'Listings',
  reports: 'Reports',
  messages: 'Messages',
  sightings: 'Sightings',
  photoUpdates: 'Photo updates',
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
  Messages: ['Message ID', 'Received at', 'Topic', 'Message', 'Reply email', 'Page', 'Device', 'Handled'],
  Sightings: ['Sighting ID', 'Received at', 'Product ID', 'Shop', 'Section', 'Aisle sign', 'Status'],
  'Photo updates': ['Update ID', 'Received at', 'Product ID', 'Photo', 'Ingredients text', 'Warning words', 'Caution', 'Photo file ID', 'Status'],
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
  'Bakery & Bread', 'Biscuits, Cakes & Cereal Bars', 'Breakfast Cereals', 'Chilled & Dairy', 'Condiments, Sauces & Dressings',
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

// Which sections each product type belongs in. Used to fill the Types tab's
// Sections column the first time, and as a fallback if the tabs are empty.
const TYPE_SECTIONS = {
  'Baking Ingredients': ['Cooking Oils, Baking & Flour'],
  'Biscuits & Cookies': ['Biscuits, Cakes & Cereal Bars'],
  'Bread, Rolls & Wraps': ['Bakery & Bread'],
  'Breakfast Cereal & Granola': ['Breakfast Cereals', 'Pantry, Tins, Pasta, Rice & Spreads'],
  'Butter & Yoghurt': ['Chilled & Dairy'],
  'Cakes & Pastries': ['Bakery & Bread', 'Biscuits, Cakes & Cereal Bars'],
  'Cereal Bars & Flapjacks': ['Biscuits, Cakes & Cereal Bars', 'Breakfast Cereals'],
  'Cheese & Dairy Alternatives': ['Chilled & Dairy'],
  Chocolate: ['Confectionery & Sweets'],
  'Chocolate & Nut Spreads': ['Pantry, Tins, Pasta, Rice & Spreads'],
  'Cooking Oil': ['Cooking Oils, Baking & Flour'],
  Crisps: ['Crisps, Nuts & Savoury Snacks'],
  'Dairy Milk & Plant Milk': ['Chilled & Dairy', 'Drinks, Tea, Coffee & Alcohol'],
  Deodorant: ['Toiletries, Skincare & Cosmetics'],
  'Dessert Mixes & Puddings': ['Cooking Oils, Baking & Flour', 'Chilled & Dairy'],
  'Dog & Cat Food / Treats': ['Pet Food & Care'],
  'Frozen Meals': ['Frozen Food'],
  'Ice Cream & Lollies': ['Frozen Food'],
  'Icing & Frosting': ['Cooking Oils, Baking & Flour'],
  'Jam, Marmalade & Honey': ['Pantry, Tins, Pasta, Rice & Spreads'],
  'Ketchup, Mayo & Dressings': ['Condiments, Sauces & Dressings'],
  'Laundry Detergent & Fabric Softener': ['Household & Cleaning'],
  'Lip Balm & Hand Cream': ['Toiletries, Skincare & Cosmetics'],
  'Margarine & Spreadable Butter': ['Chilled & Dairy'],
  'Nuts & Seeds': ['Crisps, Nuts & Savoury Snacks'],
  'Pasta, Rice & Noodles': ['Pantry, Tins, Pasta, Rice & Spreads'],
  'Peanut Butter': ['Pantry, Tins, Pasta, Rice & Spreads'],
  Popcorn: ['Crisps, Nuts & Savoury Snacks'],
  'Ready Meals & Pies': ['Chilled & Dairy', 'Frozen Food'],
  'Savoury Crackers & Rice Cakes': ['Crisps, Nuts & Savoury Snacks'],
  'Sauces & Gravy': ['Condiments, Sauces & Dressings'],
  'Shampoo & Conditioner': ['Toiletries, Skincare & Cosmetics'],
  'Soap, Shower Gel & Bath': ['Toiletries, Skincare & Cosmetics'],
  'Soft Drinks & Juice': ['Drinks, Tea, Coffee & Alcohol'],
  Soup: ['Pantry, Tins, Pasta, Rice & Spreads'],
  'Stocks, Herbs & Spices': ['Pantry, Tins, Pasta, Rice & Spreads'],
  'Sweets & Gummies': ['Confectionery & Sweets'],
  'Tea & Coffee': ['Drinks, Tea, Coffee & Alcohol'],
  'Tinned & Jarred Food': ['Pantry, Tins, Pasta, Rice & Spreads'],
  'Toothpaste & Oral Care': ['Toiletries, Skincare & Cosmetics'],
  'Washing-Up Liquid & Household Cleaners': ['Household & Cleaning'],
  'Wine, Beer & Spirits': ['Drinks, Tea, Coffee & Alcohol'],
  Other: [],
}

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
  upgradeLists()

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

// ------------------------------------------------- lists from the Sheet

/**
 * The shop, section and product-type lists, read from the Shops, Sections
 * and Types tabs, so you change them in the Sheet alone. Types tab: column A
 * is the type, column B the sections it belongs in, separated by semicolons.
 * Falls back to the built-in lists if a tab is missing or empty.
 */
function getLists() {
  const ss = SpreadsheetApp.getActive()
  const column = (tab, col) => {
    const sh = ss.getSheetByName(tab)
    if (!sh || sh.getLastRow() < 2) return []
    return sh
      .getRange(2, col, sh.getLastRow() - 1, 1)
      .getValues()
      .map((r) => String(r[0]).trim())
  }
  const unique = (arr) => arr.filter((v, i, a) => v && a.indexOf(v) === i)
  const shops = unique(column(TABS.shops, 1))
  const sections = unique(column(TABS.sections, 1))
  const typeNames = column(TABS.types, 1)
  const typeSections = column(TABS.types, 2)
  const types = {}
  typeNames.forEach((name, i) => {
    if (!name || types[name]) return
    const listed = (typeSections[i] || '').split(';').map((x) => x.trim()).filter((x) => sections.indexOf(x) >= 0)
    types[name] = listed
  })
  if (!shops.length || !sections.length || !Object.keys(types).length) {
    return { shops: SHOPS, sections: SECTIONS, types: TYPE_SECTIONS, fromSheet: false }
  }
  if (shops.indexOf('Other') < 0) shops.push('Other')
  if (!types['Other']) types['Other'] = []
  return { shops: shops, sections: sections, types: types, fromSheet: true }
}

/**
 * Run once from the editor after updating the script: adds a "Sections"
 * column to the Types tab and fills any blank cells from the built-in list,
 * and adds any built-in section missing from the Sections tab.
 */
function upgradeLists() {
  const ss = SpreadsheetApp.getActive()
  const types = ss.getSheetByName(TABS.types)
  types.getRange(1, 1, 1, 2).setValues([['Product type', 'Sections (separate with ;)']]).setFontWeight('bold')
  const last = types.getLastRow()
  if (last >= 2) {
    const rows = types.getRange(2, 1, last - 1, 2).getValues()
    const filled = rows.map(([name, secs]) => [String(secs || '').trim() || (TYPE_SECTIONS[name] || []).join('; ')])
    types.getRange(2, 2, filled.length, 1).setValues(filled)
  }
  types.setColumnWidth(1, 280)
  types.setColumnWidth(2, 460)
  const sec = ss.getSheetByName(TABS.sections)
  const have = sec.getLastRow() > 1 ? sec.getRange(2, 1, sec.getLastRow() - 1, 1).getValues().map((r) => String(r[0]).trim()) : []
  SECTIONS.filter((x) => have.indexOf(x) < 0).forEach((x) => sec.appendRow([x]))
  Logger.log('Lists ready. Edit the Shops, Sections and Types tabs to change what the site offers.')
}

// ---------------------------------------------------------------- web app

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents)
    if (body.kind === 'admin') return reply(handleAdmin(body))
    if (!verifyTurnstile(body.turnstileToken)) return reply({ ok: false, error: 'The bot check failed. Reload the page and try again.' })
    if (body.kind === 'submission') return reply(saveSubmission(body))
    if (body.kind === 'report') return reply(saveReport(body))
    if (body.kind === 'contact') return reply(saveMessage(body))
    if (body.kind === 'sighting') return reply(saveSighting(body))
    if (body.kind === 'photo') return reply(savePhotoUpdate(body))
    return reply({ ok: false, error: 'Unknown request.' })
  } catch (err) {
    console.error(err)
    return reply({ ok: false, error: 'Something went wrong saving this. Try again in a minute.' })
  }
}

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || ''
  if (action === 'products') {
    const lists = getLists()
    return reply({ ok: true, products: publishedProducts(), lists: lists.fromSheet ? { shops: lists.shops, sections: lists.sections, types: lists.types } : null })
  }
  if (action === 'photo') return reply(publishedPhoto(e.parameter.id))
  if (action === 'review') return reviewPage(e.parameter)
  if (action === 'report') return reportPage(e.parameter)
  if (action === 'sighting') return sightingPage(e.parameter)
  if (action === 'photoUpdate') return photoUpdatePage(e.parameter)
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
  const lists = getLists()
  if (lists.shops.indexOf(b.shop) < 0 || lists.sections.indexOf(b.section) < 0 || !lists.types[b.type])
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
    const token = Utilities.getUuid()
    PropertiesService.getScriptProperties().setProperty('review_' + id, token)
    try {
      notifyAdmin(row, token, file.getBlob())
    } catch (err) {
      console.warn('Notification email failed', err)
    }
    return { ok: true, id: id }
  } finally {
    lock.releaseLock()
  }
}

function saveReport(b) {
  if (!underRateLimit()) return { ok: false, error: 'Too many reports right now. Try again in an hour.' }
  const productId = clean(b.productId, 40)
  const product = readTab(TABS.products).find((r) => String(r['Product ID']) === productId)
  if (!product) return { ok: false, error: 'That product is no longer listed.' }
  const shop = getLists().shops.indexOf(b.shop) >= 0 ? b.shop : ''
  const reason = safe(clean(b.reason, 120))
  const details = safe(clean(b.details, 1000))
  const id = 'r-' + Date.now()
  const lock = LockService.getScriptLock()
  lock.waitLock(20000)
  try {
    appendRow(TABS.reports, {
      'Report ID': id,
      'Created at': new Date(),
      'Product ID': productId,
      Reason: reason,
      Details: shop ? `Shop: ${shop}. ${details}`.trim() : details,
      Resolved: 'No',
    })
  } finally {
    lock.releaseLock()
  }
  const token = Utilities.getUuid()
  PropertiesService.getScriptProperties().setProperty('report_' + id, token)
  try {
    notifyReport(id, token, product, reason, shop, details)
  } catch (err) {
    console.warn('Report email failed', err)
  }
  return { ok: true }
}

const MESSAGE_TOPICS = ['Something isn’t working', 'A question', 'A suggestion', 'Something else']
const MESSAGE_EMAIL_DAYS = 90

/** Creates a tab with its headers if it doesn't exist yet (for tabs added after setup). */
function ensureTab(name) {
  const ss = SpreadsheetApp.getActive()
  let sh = ss.getSheetByName(name)
  if (!sh) {
    sh = ss.insertSheet(name)
    sh.appendRow(HEADERS[name])
    sh.setFrozenRows(1)
    sh.getRange(1, 1, 1, HEADERS[name].length).setFontWeight('bold')
  }
  return sh
}

/** A message from the contact form: saved in the Messages tab and emailed to you. */
function saveMessage(b) {
  // Bots fill in the hidden "website" box; pretend all is well and drop it.
  if (clean(b.website)) return { ok: true }
  if (!underRateLimit()) return { ok: false, error: 'Lots of messages are arriving right now. Try again in an hour.' }
  const message = clean(b.message, 2400).replace(/\s{3,}/g, '  ')
  if (message.length < 5) return { ok: false, error: 'Write a short message first.' }
  if ((message.match(/https?:\/\/|www\./gi) || []).length > 2) return { ok: false, error: 'Please send fewer links in one message.' }
  const topic = MESSAGE_TOPICS.indexOf(b.topic) >= 0 ? b.topic : 'Something else'
  const emailIn = clean(b.email, 254)
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailIn) ? emailIn : ''
  const lock = LockService.getScriptLock()
  lock.waitLock(20000)
  try {
    ensureTab(TABS.messages)
    appendRow(TABS.messages, {
      'Message ID': 'm-' + Date.now(),
      'Received at': new Date(),
      Topic: topic,
      Message: safe(message),
      'Reply email': email,
      Page: safe(clean(b.page, 300)),
      Device: safe(clean(b.device, 300)),
      Handled: 'No',
    })
  } finally {
    lock.releaseLock()
  }
  try {
    const mail = {
      to: Session.getEffectiveUser().getEmail(),
      subject: `palmfree message: ${topic}`,
      body:
        message +
        `\n\n---\n` +
        (email ? `Reply to this email to answer them (${email}).\n` : 'No reply address given.\n') +
        `Page: ${clean(b.page, 300)}\nDevice: ${clean(b.device, 300)}`,
    }
    mail.htmlBody = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#14302a;max-width:640px">
      <p style="white-space:pre-wrap">${esc(message)}</p>
      <hr style="border:0;border-top:1px solid #d6d9d2">
      <p style="color:#4b5d57;font-size:13px">${email ? `Reply to this email to answer them (${esc(email)}).` : 'No reply address given.'}<br>Page: ${esc(clean(b.page, 300))}<br>Device: ${esc(clean(b.device, 300))}</p>
    </div>`
    if (email) mail.replyTo = email
    MailApp.sendEmail(mail)
  } catch (err) {
    console.warn('Message email failed', err)
  }
  return { ok: true }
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
  let approved = false
  for (let r = e.range.getRow(); r <= e.range.getLastRow(); r++) {
    const status = sh.getRange(r, statusCol).getValue()
    if (status === 'Approved') approved = approveRow(r) || approved
    if (status === 'Rejected') stampReviewed(r)
  }
  if (approved) triggerPublish()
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
    if (s['Product ID']) return false // already done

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
    PropertiesService.getScriptProperties().deleteProperty('review_' + s['Submission ID'])
    return true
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
  const thanks = `Thanks for adding ${productName}. It has been checked and approved, and will be live on palmfree shortly.`
  const goodbye = 'Your email address has now been deleted. This is the only message you will get.'
  // An HTML version as well as plain text, so email apps wrap the lines to
  // fit the screen instead of breaking them at fixed points.
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#14302a;max-width:560px">
    <p>${esc(thanks)}</p>
    ${link ? `<p><a href="${link}" style="display:inline-block;padding:12px 20px;border-radius:6px;background:#17453a;color:#fff;font-weight:bold;text-decoration:none">See it on palmfree</a></p>` : ''}
    <p style="color:#4b5d57;font-size:14px">${esc(goodbye)}</p>
  </div>`
  MailApp.sendEmail({
    to: email,
    subject: `Approved: ${productName} on palmfree`,
    body: thanks + (link ? `\n\n${link}` : '') + `\n\n${goodbye}`,
    htmlBody: html,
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

  // Delete reply addresses from contact messages after 90 days.
  const msh = SpreadsheetApp.getActive().getSheetByName(TABS.messages)
  if (msh) {
    const mc = HEADERS.Messages.indexOf('Reply email') + 1
    const mcut = Date.now() - MESSAGE_EMAIL_DAYS * 86400000
    for (const m of readTab(TABS.messages)) {
      if (m['Reply email'] && new Date(m['Received at']).getTime() < mcut) msh.getRange(m._row, mc).setValue('')
    }
  }
}

// ------------------------------------------------- review from the email

const esc = (v) =>
  String(v == null ? '' : v).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch])

/** Emails you each new submission with its photo and one-tap review buttons. */
function notifyAdmin(row, token, photoBlob) {
  const name = `${row['Brand']} ${row['Product name']}`
  const base = ScriptApp.getService().getUrl()
  const link = (decision) =>
    `${base}?action=review&id=${encodeURIComponent(row['Submission ID'])}&token=${encodeURIComponent(token)}&decision=${encodeURIComponent(decision)}`
  const button = (decision, colour) =>
    `<a href="${link(decision)}" style="display:inline-block;padding:12px 20px;margin:0 8px 8px 0;border-radius:6px;background:${colour};color:#fff;font-weight:bold;text-decoration:none">${decision === 'Approved' ? 'Approve' : decision === 'Rejected' ? 'Reject' : 'Hold'}</a>`
  const detail = (label, value) =>
    value ? `<tr><td style="padding:3px 12px 3px 0;color:#4b5d57">${esc(label)}</td><td style="padding:3px 0">${esc(value)}</td></tr>` : ''
  const warn = row['Warning words']
    ? `<p style="padding:10px;background:#fdf0d5;color:#9a5a00;border-radius:6px"><b>Check carefully:</b> ${esc(row['Warning words'])}</p>`
    : ''
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#14302a;max-width:560px">
    <p style="margin:0 0 4px;color:#4b5d57">${esc(row['Brand'])}</p>
    <h2 style="margin:0 0 12px">${esc(row['Product name'])}</h2>
    <table style="border-collapse:collapse;margin-bottom:12px">
      ${detail('Shop', row['Shop'])}${detail('Section', row['Section'])}${detail('Type', row['Product type'])}
      ${detail('Variant', row['Variant'])}${detail('Pack size', row['Pack size'])}${detail('Seasonal', row['Seasonal'] === 'Yes' ? row['Season'] || 'Yes' : '')}
      ${detail('Ingredients typed', row['Ingredients text'])}${detail('Notes', row['Notes'])}${detail('Submitted by', row['Submitter name'])}
    </table>
    ${warn}
    <p><img src="cid:label" alt="Ingredients photo" style="max-width:100%;border:1px solid #d6d9d2;border-radius:4px"></p>
    <p>${button('Approved', '#17453a')}${button('Hold', '#4b5d57')}${button('Rejected', '#b3261e')}</p>
    <p style="color:#4b5d57;font-size:13px">Each button opens a page where you confirm. You can also review in the <a href="${SpreadsheetApp.getActive().getUrl()}">Sheet</a>.</p>
  </div>`
  MailApp.sendEmail({
    to: Session.getEffectiveUser().getEmail(),
    subject: `New palmfree submission: ${name}`,
    body: `${name} (${row['Shop']}, ${row['Section']}) is waiting for review.\n\n${SpreadsheetApp.getActive().getUrl()}`,
    htmlBody: html,
    inlineImages: { label: photoBlob },
  })
}

/** The confirm page that the email buttons open. Nothing changes until you press Confirm. */
function reviewPage(p) {
  const found = findSubmission(p.id, p.token)
  const decision = ['Approved', 'Hold', 'Rejected'].indexOf(p.decision) >= 0 ? p.decision : 'Approved'
  let body
  if (!found.ok) {
    body = `<h1>Can’t review this</h1><p>${esc(found.error)}</p>`
  } else {
    const s = found.submission
    const verb = decision === 'Approved' ? 'Approve' : decision === 'Rejected' ? 'Reject' : 'Hold'
    body = `<p class="muted">${esc(s['Brand'])}</p><h1>${esc(s['Product name'])}</h1>
      <p>${esc(s['Shop'])}, ${esc(s['Section'])}. Current status: <b>${esc(s['Status'])}</b></p>
      ${decision === 'Rejected' ? '<label>Reason (saved in Admin notes)<br><input id="note" placeholder="e.g. contains palm oil, photo unreadable"></label>' : ''}
      ${decision === 'Hold' ? '<label>Note to self (optional)<br><input id="note" placeholder="e.g. check in Tesco"></label>' : ''}
      <button id="go" class="${decision}">${verb}</button>
      <p id="msg" role="status"></p>
      <script>
        document.getElementById('go').onclick = function () {
          var btn = this; btn.disabled = true; btn.textContent = 'Saving…'
          var note = document.getElementById('note')
          google.script.run
            .withSuccessHandler(function (r) { btn.remove(); document.getElementById('msg').textContent = r })
            .withFailureHandler(function (e) { btn.disabled = false; btn.textContent = '${verb}'; document.getElementById('msg').textContent = e.message })
            .applyDecision(${JSON.stringify(String(p.id))}, ${JSON.stringify(String(p.token))}, ${JSON.stringify(decision)}, note ? note.value : '')
        }
      </script>`
  }
  const html = `<!doctype html><html><head><style>
    body{font-family:Arial,sans-serif;color:#14302a;background:#f4f6f1;margin:0;padding:24px;font-size:17px;max-width:520px}
    h1{margin:0 0 8px;font-size:26px}.muted{color:#4b5d57;margin:0}
    input{width:100%;box-sizing:border-box;padding:10px;font-size:16px;margin:6px 0 16px;border:1px solid #d6d9d2;border-radius:6px}
    button{font-size:18px;font-weight:bold;color:#fff;border:0;border-radius:6px;padding:14px 28px;margin-top:8px;background:#17453a}
    button.Rejected{background:#b3261e}button.Hold{background:#4b5d57}#msg{font-weight:bold;margin-top:16px}
  </style></head><body>${body}</body></html>`
  return HtmlService.createHtmlOutput(html).setTitle('palmfree review').addMetaTag('viewport', 'width=device-width, initial-scale=1')
}

function findSubmission(id, token) {
  const expected = PropertiesService.getScriptProperties().getProperty('review_' + id)
  if (!id || !token || !expected || expected !== token)
    return { ok: false, error: 'This link has expired or was already used. Review it in the Sheet instead.' }
  const s = readTab(TABS.submissions).find((r) => String(r['Submission ID']) === String(id))
  if (!s) return { ok: false, error: 'That submission is no longer in the Sheet.' }
  return { ok: true, submission: s }
}

/** Called by the confirm page. */
function applyDecision(id, token, decision, note) {
  const found = findSubmission(id, token)
  if (!found.ok) throw new Error(found.error)
  if (['Approved', 'Hold', 'Rejected'].indexOf(decision) < 0) throw new Error('Unknown decision.')
  const s = found.submission
  const sh = SpreadsheetApp.getActive().getSheetByName(TABS.submissions)
  const c = (h) => HEADERS.Submissions.indexOf(h) + 1
  sh.getRange(s._row, c('Status')).setValue(decision)
  if (note) sh.getRange(s._row, c('Admin notes')).setValue(safe(clean(note, 500)))
  const name = `${s['Brand']} ${s['Product name']}`
  if (decision === 'Approved') {
    approveRow(s._row)
    const now = triggerPublish()
    return now ? `Approved. ${name} will be on the site in about 2 minutes.` : `Approved. ${name} will be on the site within the hour.`
  }
  if (decision === 'Rejected') {
    stampReviewed(s._row)
    PropertiesService.getScriptProperties().deleteProperty('review_' + id)
    return `Rejected. ${name} won’t be published, and its photo will be deleted in 30 days.`
  }
  return `On hold. ${name} stays in the Sheet; the buttons in the email still work when you’re ready.`
}

/**
 * Starts the GitHub workflow so approved products go live in about 2 minutes
 * instead of at the next hourly run. Does nothing unless GITHUB_TOKEN is set.
 */
function triggerPublish() {
  const props = PropertiesService.getScriptProperties()
  const token = (props.getProperty('GITHUB_TOKEN') || '').trim()
  if (!token) return false
  // Accept "views360/palmfree" or a full https://github.com/views360/palmfree address.
  const repo = (props.getProperty('GITHUB_REPO') || 'views360/palmfree')
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\.git$|\/+$/g, '')
  const url = `https://api.github.com/repos/${repo}/actions/workflows/deploy.yml/dispatches`
  const options = {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
    payload: JSON.stringify({ ref: 'main' }),
    muteHttpExceptions: true,
  }
  // Publishing is a nice-to-have: if GitHub can't be reached, the change is
  // already saved in the Sheet and goes live at the next hourly run anyway.
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = UrlFetchApp.fetch(url, options)
      if (res.getResponseCode() === 204) return true
      console.warn('Publishing failed', res.getResponseCode(), res.getContentText())
      return false
    } catch (err) {
      console.warn(`Publishing attempt ${attempt} could not reach GitHub`, url, err)
      if (attempt === 1) Utilities.sleep(1500)
    }
  }
  return false
}

// ------------------------------------------- reports and removing products

/** Sets a product's Status to Withdrawn so the next publish removes it from the site. */
function withdrawProduct(productId) {
  const p = readTab(TABS.products).find((r) => String(r['Product ID']) === String(productId))
  if (!p) throw new Error('That product isn’t in the Products tab.')
  SpreadsheetApp.getActive()
    .getSheetByName(TABS.products)
    .getRange(p._row, HEADERS.Products.indexOf('Status') + 1)
    .setValue('Withdrawn')
  return `${p['Brand']} ${p['Product name']}`
}

/** Removes one shop from a product. If it was the only shop, the product is withdrawn. */
function removeListing(productId, shop) {
  const sh = SpreadsheetApp.getActive().getSheetByName(TABS.listings)
  const rows = readTab(TABS.listings).filter((l) => String(l['Product ID']) === String(productId))
  const match = rows.filter((l) => l['Shop'] === shop)
  if (!match.length) throw new Error(`That product isn’t listed at ${shop}.`)
  if (rows.length === match.length) return { withdrawn: true, name: withdrawProduct(productId) }
  // Delete from the bottom up so row numbers stay correct.
  match.map((l) => l._row).sort((a, b) => b - a).forEach((r) => sh.deleteRow(r))
  const p = readTab(TABS.products).find((r) => String(r['Product ID']) === String(productId))
  return { withdrawn: false, name: p ? `${p['Brand']} ${p['Product name']}` : productId }
}

function publishedWhen(published) {
  return published ? 'in about 2 minutes' : 'within the hour'
}

/** Admin actions sent from the website's admin mode. */
function handleAdmin(b) {
  const props = PropertiesService.getScriptProperties()
  const expected = props.getProperty('ADMIN_KEY')
  if (!expected) return { ok: false, error: 'Admin mode isn’t set up yet: add ADMIN_KEY in the Apps Script’s Script properties.' }
  const cache = CacheService.getScriptCache()
  const failures = Number(cache.get('admin-failures') || 0)
  if (failures >= 10) return { ok: false, error: 'Too many wrong keys. Try again in an hour.' }
  if (String(b.adminKey || '') !== expected) {
    cache.put('admin-failures', String(failures + 1), 3600)
    return { ok: false, error: 'That admin key isn’t right.' }
  }
  try {
    if (b.action === 'check') return { ok: true, message: 'Admin mode is on.' }
    if (b.action === 'withdraw') {
      const name = withdrawProduct(b.productId)
      return { ok: true, message: `Withdrawn. ${name} will disappear from the site ${publishedWhen(triggerPublish())}.` }
    }
    if (b.action === 'removeListing') {
      const r = removeListing(b.productId, b.shop)
      const when = publishedWhen(triggerPublish())
      return {
        ok: true,
        message: r.withdrawn
          ? `${b.shop} was its only shop, so ${r.name} has been withdrawn. It will disappear from the site ${when}.`
          : `Removed ${b.shop} from ${r.name}. The site updates ${when}.`,
      }
    }
    return { ok: false, error: 'Unknown admin action.' }
  } catch (err) {
    return { ok: false, error: err.message }
  }
}

/** Emails you each problem report with one-tap buttons. */
function notifyReport(reportId, token, product, reason, shop, details) {
  const name = `${product['Brand']} ${product['Product name']}`
  const base = ScriptApp.getService().getUrl()
  const site = (PropertiesService.getScriptProperties().getProperty('SITE_URL') || '').replace(/\/$/, '')
  const link = (decision) =>
    `${base}?action=report&id=${encodeURIComponent(reportId)}&token=${encodeURIComponent(token)}&decision=${decision}`
  const button = (decision, label, colour) =>
    `<a href="${link(decision)}" style="display:inline-block;padding:12px 20px;margin:0 8px 8px 0;border-radius:6px;background:${colour};color:#fff;font-weight:bold;text-decoration:none">${esc(label)}</a>`
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#14302a;max-width:560px">
    <p style="margin:0 0 4px;color:#4b5d57">Problem report</p>
    <h2 style="margin:0 0 12px">${esc(name)}</h2>
    <p><b>${esc(reason)}</b></p>
    ${details ? `<p>${esc(details)}</p>` : ''}
    ${site ? `<p><a href="${site}/#/product/${encodeURIComponent(product['Product ID'])}">See it on the site</a></p>` : ''}
    <p>${button('withdraw', 'Withdraw product', '#b3261e')}${shop ? button('removeListing', `Remove from ${shop}`, '#9a5a00') : ''}${button('dismiss', 'Dismiss report', '#4b5d57')}</p>
    <p style="color:#4b5d57;font-size:13px">Each button opens a page where you confirm.</p>
  </div>`
  MailApp.sendEmail({
    to: Session.getEffectiveUser().getEmail(),
    subject: `palmfree report: ${name}`,
    body: `${name}: ${reason}\n${details}\n\n${SpreadsheetApp.getActive().getUrl()}`,
    htmlBody: html,
  })
}

function findReport(id, token) {
  const expected = PropertiesService.getScriptProperties().getProperty('report_' + id)
  if (!id || !token || !expected || expected !== token)
    return { ok: false, error: 'This link has expired or was already used. Check the Reports tab in the Sheet instead.' }
  const r = readTab(TABS.reports).find((x) => String(x['Report ID']) === String(id))
  if (!r) return { ok: false, error: 'That report is no longer in the Sheet.' }
  return { ok: true, report: r }
}

/** The confirm page that the report email buttons open. */
function reportPage(p) {
  const found = findReport(p.id, p.token)
  const decision = ['withdraw', 'removeListing', 'dismiss'].indexOf(p.decision) >= 0 ? p.decision : 'dismiss'
  let body
  if (!found.ok) {
    body = `<h1>Can’t act on this report</h1><p>${esc(found.error)}</p>`
  } else {
    const r = found.report
    const product = readTab(TABS.products).find((x) => String(x['Product ID']) === String(r['Product ID']))
    const name = product ? `${product['Brand']} ${product['Product name']}` : r['Product ID']
    const shop = (String(r['Details']).match(/^Shop: ([^.]+)\./) || [])[1] || ''
    const verb = decision === 'withdraw' ? 'Withdraw product' : decision === 'removeListing' ? `Remove from ${shop}` : 'Dismiss report'
    body = `<p class="muted">Problem report</p><h1>${esc(name)}</h1>
      <p><b>${esc(r['Reason'])}</b></p>${r['Details'] ? `<p>${esc(r['Details'])}</p>` : ''}
      <button id="go" class="${decision}">${esc(verb)}</button>
      <p id="msg" role="status"></p>
      <script>
        document.getElementById('go').onclick = function () {
          var btn = this; btn.disabled = true; btn.textContent = 'Saving…'
          google.script.run
            .withSuccessHandler(function (m) { btn.remove(); document.getElementById('msg').textContent = m })
            .withFailureHandler(function (e) { btn.disabled = false; btn.textContent = ${JSON.stringify(verb)}; document.getElementById('msg').textContent = e.message })
            .applyReportDecision(${JSON.stringify(String(p.id))}, ${JSON.stringify(String(p.token))}, ${JSON.stringify(decision)})
        }
      </script>`
  }
  const html = `<!doctype html><html><head><style>
    body{font-family:Arial,sans-serif;color:#14302a;background:#f4f6f1;margin:0;padding:24px;font-size:17px;max-width:520px}
    h1{margin:0 0 8px;font-size:26px}.muted{color:#4b5d57;margin:0}
    button{font-size:18px;font-weight:bold;color:#fff;border:0;border-radius:6px;padding:14px 28px;margin-top:8px;background:#4b5d57}
    button.withdraw{background:#b3261e}button.removeListing{background:#9a5a00}#msg{font-weight:bold;margin-top:16px}
  </style></head><body>${body}</body></html>`
  return HtmlService.createHtmlOutput(html).setTitle('palmfree report').addMetaTag('viewport', 'width=device-width, initial-scale=1')
}

/** Called by the report confirm page. */
function applyReportDecision(id, token, decision) {
  const found = findReport(id, token)
  if (!found.ok) throw new Error(found.error)
  const r = found.report
  let message
  if (decision === 'withdraw') {
    const name = withdrawProduct(r['Product ID'])
    message = `Withdrawn. ${name} will disappear from the site ${publishedWhen(triggerPublish())}.`
  } else if (decision === 'removeListing') {
    const shop = (String(r['Details']).match(/^Shop: ([^.]+)\./) || [])[1]
    if (!shop) throw new Error('This report doesn’t name a shop.')
    const res = removeListing(r['Product ID'], shop)
    const when = publishedWhen(triggerPublish())
    message = res.withdrawn
      ? `${shop} was its only shop, so ${res.name} has been withdrawn. It will disappear from the site ${when}.`
      : `Removed ${shop} from ${res.name}. The site updates ${when}.`
  } else if (decision === 'dismiss') {
    message = 'Report dismissed. Nothing on the site has changed.'
  } else {
    throw new Error('Unknown decision.')
  }
  SpreadsheetApp.getActive()
    .getSheetByName(TABS.reports)
    .getRange(r._row, HEADERS.Reports.indexOf('Resolved') + 1)
    .setValue('Yes')
  PropertiesService.getScriptProperties().deleteProperty('report_' + id)
  return message
}

/** Run from the editor to check the GitHub connection. The result shows in the Execution log. */
function testPublish() {
  const ok = triggerPublish()
  Logger.log(ok ? 'Worked: check the Actions tab on GitHub for a new run.' : 'Did not work: see the warnings above for the reason.')
}

// ------------------------------------------ "Seen it in another shop?"

function saveSighting(b) {
  if (!underRateLimit()) return { ok: false, error: 'Lots of updates are arriving right now. Try again in an hour.' }
  const productId = clean(b.productId, 40)
  const product = readTab(TABS.products).find((r) => String(r['Product ID']) === productId && r['Status'] === 'Published')
  if (!product) return { ok: false, error: 'That product is no longer listed.' }
  const lists = getLists()
  if (lists.shops.indexOf(b.shop) < 0 || b.shop === 'Other') return { ok: false, error: 'Choose a shop from the list.' }
  const section = lists.sections.indexOf(b.section) >= 0 ? b.section : ''
  const already = readTab(TABS.listings).some((l) => String(l['Product ID']) === productId && l['Shop'] === b.shop)
  if (already) return { ok: true } // nothing to do
  const id = 'v-' + Date.now()
  const aisle = safe(clean(b.aisleSign, 120))
  const lock = LockService.getScriptLock()
  lock.waitLock(20000)
  try {
    ensureTab(TABS.sightings)
    appendRow(TABS.sightings, {
      'Sighting ID': id,
      'Received at': new Date(),
      'Product ID': productId,
      Shop: b.shop,
      Section: section,
      'Aisle sign': aisle,
      Status: 'Pending',
    })
  } finally {
    lock.releaseLock()
  }
  const token = Utilities.getUuid()
  PropertiesService.getScriptProperties().setProperty('sighting_' + id, token)
  try {
    notifySighting(id, token, product, b.shop, section, aisle)
  } catch (err) {
    console.warn('Sighting email failed', err)
  }
  return { ok: true }
}

function notifySighting(id, token, product, shop, section, aisle) {
  const name = `${product['Brand']} ${product['Product name']}`
  const base = ScriptApp.getService().getUrl()
  const link = (decision) =>
    `${base}?action=sighting&id=${encodeURIComponent(id)}&token=${encodeURIComponent(token)}&decision=${decision}`
  const button = (decision, label, colour) =>
    `<a href="${link(decision)}" style="display:inline-block;padding:12px 20px;margin:0 8px 8px 0;border-radius:6px;background:${colour};color:#fff;font-weight:bold;text-decoration:none">${esc(label)}</a>`
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#14302a;max-width:560px">
    <p style="margin:0 0 4px;color:#4b5d57">Seen in another shop</p>
    <h2 style="margin:0 0 12px">${esc(name)}</h2>
    <p>Spotted at <b>${esc(shop)}</b>${section ? `, ${esc(section)}` : ''}${aisle ? ` (${esc(aisle)})` : ''}.</p>
    <p>${button('add', `Add ${shop}`, '#17453a')}${button('dismiss', 'Dismiss', '#4b5d57')}</p>
    <p style="color:#4b5d57;font-size:13px">Each button opens a page where you confirm.</p>
  </div>`
  MailApp.sendEmail({
    to: Session.getEffectiveUser().getEmail(),
    subject: `palmfree: ${name} seen at ${shop}`,
    body: `${name} was spotted at ${shop}${section ? ', ' + section : ''}.`,
    htmlBody: html,
  })
}

function findSighting(id, token) {
  const expected = PropertiesService.getScriptProperties().getProperty('sighting_' + id)
  if (!id || !token || !expected || expected !== token)
    return { ok: false, error: 'This link has expired or was already used. Check the Sightings tab in the Sheet instead.' }
  const v = readTab(TABS.sightings).find((x) => String(x['Sighting ID']) === String(id))
  if (!v) return { ok: false, error: 'That sighting is no longer in the Sheet.' }
  return { ok: true, sighting: v }
}

function sightingPage(p) {
  const found = findSighting(p.id, p.token)
  const decision = p.decision === 'add' ? 'add' : 'dismiss'
  let body
  if (!found.ok) {
    body = `<h1>Can’t act on this</h1><p>${esc(found.error)}</p>`
  } else {
    const v = found.sighting
    const product = readTab(TABS.products).find((x) => String(x['Product ID']) === String(v['Product ID']))
    const name = product ? `${product['Brand']} ${product['Product name']}` : v['Product ID']
    const verb = decision === 'add' ? `Add ${v['Shop']}` : 'Dismiss'
    body = `<p class="muted">Seen in another shop</p><h1>${esc(name)}</h1>
      <p>Spotted at <b>${esc(v['Shop'])}</b>${v['Section'] ? ', ' + esc(v['Section']) : ''}${v['Aisle sign'] ? ' (' + esc(v['Aisle sign']) + ')' : ''}.</p>
      <button id="go" class="${decision}">${esc(verb)}</button>
      <p id="msg" role="status"></p>
      <script>
        document.getElementById('go').onclick = function () {
          var btn = this; btn.disabled = true; btn.textContent = 'Saving…'
          google.script.run
            .withSuccessHandler(function (m) { btn.remove(); document.getElementById('msg').textContent = m })
            .withFailureHandler(function (e) { btn.disabled = false; btn.textContent = ${JSON.stringify(verb)}; document.getElementById('msg').textContent = e.message })
            .applySightingDecision(${JSON.stringify(String(p.id))}, ${JSON.stringify(String(p.token))}, ${JSON.stringify(decision)})
        }
      </script>`
  }
  const html = `<!doctype html><html><head><style>
    body{font-family:Arial,sans-serif;color:#14302a;background:#f4f6f1;margin:0;padding:24px;font-size:17px;max-width:520px}
    h1{margin:0 0 8px;font-size:26px}.muted{color:#4b5d57;margin:0}
    button{font-size:18px;font-weight:bold;color:#fff;border:0;border-radius:6px;padding:14px 28px;margin-top:8px;background:#4b5d57}
    button.add{background:#17453a}#msg{font-weight:bold;margin-top:16px}
  </style></head><body>${body}</body></html>`
  return HtmlService.createHtmlOutput(html).setTitle('palmfree sighting').addMetaTag('viewport', 'width=device-width, initial-scale=1')
}

/** Called by the sighting confirm page. */
function applySightingDecision(id, token, decision) {
  const found = findSighting(id, token)
  if (!found.ok) throw new Error(found.error)
  const v = found.sighting
  const sh = SpreadsheetApp.getActive().getSheetByName(TABS.sightings)
  const statusCol = HEADERS.Sightings.indexOf('Status') + 1
  let message
  if (decision === 'add') {
    const lock = LockService.getScriptLock()
    lock.waitLock(20000)
    try {
      const listed = readTab(TABS.listings).some((l) => String(l['Product ID']) === String(v['Product ID']) && l['Shop'] === v['Shop'])
      if (!listed) appendRow(TABS.listings, { 'Product ID': v['Product ID'], Shop: v['Shop'], Section: v['Section'], 'Aisle sign': v['Aisle sign'] })
      const p = readTab(TABS.products).find((x) => String(x['Product ID']) === String(v['Product ID']))
      if (p)
        SpreadsheetApp.getActive()
          .getSheetByName(TABS.products)
          .getRange(p._row, HEADERS.Products.indexOf('Last verified') + 1)
          .setValue(new Date())
    } finally {
      lock.releaseLock()
    }
    sh.getRange(v._row, statusCol).setValue('Added')
    message = `Added ${v['Shop']}. The site updates ${publishedWhen(triggerPublish())}.`
  } else {
    sh.getRange(v._row, statusCol).setValue('Dismissed')
    message = 'Dismissed. Nothing on the site has changed.'
  }
  PropertiesService.getScriptProperties().deleteProperty('sighting_' + id)
  return message
}

// --------------------------------- ingredients photos for existing products

function savePhotoUpdate(b) {
  if (!underRateLimit()) return { ok: false, error: 'Lots of photos are arriving right now. Try again in an hour.' }
  const productId = clean(b.productId, 40)
  const product = readTab(TABS.products).find((r) => String(r['Product ID']) === productId && r['Status'] === 'Published')
  if (!product) return { ok: false, error: 'That product is no longer listed.' }
  if (!b.photo || !b.photo.base64) return { ok: false, error: 'A photo of the ingredients is required.' }
  const bytes = Utilities.base64Decode(b.photo.base64)
  if (bytes.length > MAX_PHOTO_BYTES) return { ok: false, error: 'The photo is too large. Try taking it again.' }
  if (!(bytes[0] === -1 && bytes[1] === -40)) return { ok: false, error: 'The photo must be a JPEG.' }
  const ingredients = clean(b.ingredients, 3000)
  if ((ingredients.match(PALM_WORDS) || []).length)
    return { ok: false, error: 'The ingredients now include palm oil. Use “Report a problem” instead so it can be withdrawn.' }
  const caution = ingredients.match(CAUTION_WORDS) || []

  const id = 'u-' + Date.now()
  const folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('PHOTO_FOLDER_ID'))
  const file = folder.createFile(Utilities.newBlob(bytes, 'image/jpeg', id + '.jpg'))
  const lock = LockService.getScriptLock()
  lock.waitLock(20000)
  try {
    ensureTab(TABS.photoUpdates)
    appendRow(TABS.photoUpdates, {
      'Update ID': id,
      'Received at': new Date(),
      'Product ID': productId,
      Photo: `=HYPERLINK("${file.getUrl()}", "Open photo")`,
      'Ingredients text': safe(ingredients),
      'Warning words': unique(caution).join(', '),
      Caution: cautionNotes(caution).join('; '),
      'Photo file ID': file.getId(),
      Status: 'Pending',
    })
  } finally {
    lock.releaseLock()
  }
  const token = Utilities.getUuid()
  PropertiesService.getScriptProperties().setProperty('photo_' + id, token)
  try {
    notifyPhotoUpdate(id, token, product, ingredients, unique(caution).join(', '), file.getBlob())
  } catch (err) {
    console.warn('Photo update email failed', err)
  }
  return { ok: true }
}

function notifyPhotoUpdate(id, token, product, ingredients, warn, blob) {
  const name = `${product['Brand']} ${product['Product name']}`
  const base = ScriptApp.getService().getUrl()
  const link = (decision) =>
    `${base}?action=photoUpdate&id=${encodeURIComponent(id)}&token=${encodeURIComponent(token)}&decision=${decision}`
  const button = (decision, label, colour) =>
    `<a href="${link(decision)}" style="display:inline-block;padding:12px 20px;margin:0 8px 8px 0;border-radius:6px;background:${colour};color:#fff;font-weight:bold;text-decoration:none">${esc(label)}</a>`
  const had = product['Photo file ID'] ? 'a newer ingredients photo' : 'the missing ingredients photo'
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#14302a;max-width:560px">
    <p style="margin:0 0 4px;color:#4b5d57">Someone has sent ${had}</p>
    <h2 style="margin:0 0 12px">${esc(name)}</h2>
    ${ingredients ? `<p><b>Ingredients typed:</b> ${esc(ingredients)}</p>` : ''}
    ${warn ? `<p style="padding:10px;background:#fdf0d5;color:#9a5a00;border-radius:6px"><b>Check carefully:</b> ${esc(warn)}</p>` : ''}
    <p><img src="cid:label" alt="Ingredients photo" style="max-width:100%;border:1px solid #d6d9d2;border-radius:4px"></p>
    <p>${button('approve', 'Approve photo', '#17453a')}${button('dismiss', 'Dismiss', '#4b5d57')}</p>
    <p style="color:#4b5d57;font-size:13px">Each button opens a page where you confirm.</p>
  </div>`
  MailApp.sendEmail({
    to: Session.getEffectiveUser().getEmail(),
    subject: `palmfree photo: ${name}`,
    body: `Someone has sent ${had} for ${name}.`,
    htmlBody: html,
    inlineImages: { label: blob },
  })
}

function findPhotoUpdate(id, token) {
  const expected = PropertiesService.getScriptProperties().getProperty('photo_' + id)
  if (!id || !token || !expected || expected !== token)
    return { ok: false, error: 'This link has expired or was already used. Check the Photo updates tab in the Sheet instead.' }
  const u = readTab(TABS.photoUpdates).find((x) => String(x['Update ID']) === String(id))
  if (!u) return { ok: false, error: 'That photo is no longer in the Sheet.' }
  return { ok: true, update: u }
}

function photoUpdatePage(p) {
  const found = findPhotoUpdate(p.id, p.token)
  const decision = p.decision === 'approve' ? 'approve' : 'dismiss'
  let body
  if (!found.ok) {
    body = `<h1>Can’t act on this</h1><p>${esc(found.error)}</p>`
  } else {
    const u = found.update
    const product = readTab(TABS.products).find((x) => String(x['Product ID']) === String(u['Product ID']))
    const name = product ? `${product['Brand']} ${product['Product name']}` : u['Product ID']
    const verb = decision === 'approve' ? 'Approve photo' : 'Dismiss'
    body = `<p class="muted">Ingredients photo</p><h1>${esc(name)}</h1>
      ${u['Ingredients text'] ? `<p>${esc(u['Ingredients text'])}</p>` : '<p class="muted">No ingredients typed.</p>'}
      <button id="go" class="${decision}">${esc(verb)}</button>
      <p id="msg" role="status"></p>
      <script>
        document.getElementById('go').onclick = function () {
          var btn = this; btn.disabled = true; btn.textContent = 'Saving…'
          google.script.run
            .withSuccessHandler(function (m) { btn.remove(); document.getElementById('msg').textContent = m })
            .withFailureHandler(function (e) { btn.disabled = false; btn.textContent = ${JSON.stringify(verb)}; document.getElementById('msg').textContent = e.message })
            .applyPhotoDecision(${JSON.stringify(String(p.id))}, ${JSON.stringify(String(p.token))}, ${JSON.stringify(decision)})
        }
      </script>`
  }
  const html = `<!doctype html><html><head><style>
    body{font-family:Arial,sans-serif;color:#14302a;background:#f4f6f1;margin:0;padding:24px;font-size:17px;max-width:520px}
    h1{margin:0 0 8px;font-size:26px}.muted{color:#4b5d57;margin:0}
    button{font-size:18px;font-weight:bold;color:#fff;border:0;border-radius:6px;padding:14px 28px;margin-top:8px;background:#4b5d57}
    button.approve{background:#17453a}#msg{font-weight:bold;margin-top:16px}
  </style></head><body>${body}</body></html>`
  return HtmlService.createHtmlOutput(html).setTitle('palmfree photo').addMetaTag('viewport', 'width=device-width, initial-scale=1')
}

/** Called by the photo confirm page. */
function applyPhotoDecision(id, token, decision) {
  const found = findPhotoUpdate(id, token)
  if (!found.ok) throw new Error(found.error)
  const u = found.update
  const sh = SpreadsheetApp.getActive().getSheetByName(TABS.photoUpdates)
  const statusCol = HEADERS['Photo updates'].indexOf('Status') + 1
  let message
  if (decision === 'approve') {
    const lock = LockService.getScriptLock()
    lock.waitLock(20000)
    try {
      const p = readTab(TABS.products).find((x) => String(x['Product ID']) === String(u['Product ID']))
      if (!p) throw new Error('That product isn’t in the Products tab any more.')
      const psh = SpreadsheetApp.getActive().getSheetByName(TABS.products)
      const pc = (h) => HEADERS.Products.indexOf(h) + 1
      psh.getRange(p._row, pc('Photo file ID')).setValue(u['Photo file ID'])
      if (u['Ingredients text']) {
        psh.getRange(p._row, pc('Ingredients text')).setValue(u['Ingredients text'])
        psh.getRange(p._row, pc('Caution')).setValue(u['Caution'])
      }
      psh.getRange(p._row, pc('Last verified')).setValue(new Date())
    } finally {
      lock.releaseLock()
    }
    sh.getRange(u._row, statusCol).setValue('Approved')
    message = `Approved. The photo will be on the site ${publishedWhen(triggerPublish())}.`
  } else {
    try {
      DriveApp.getFileById(u['Photo file ID']).setTrashed(true)
    } catch (err) {
      console.warn('Photo already gone', u['Photo file ID'])
    }
    sh.getRange(u._row, statusCol).setValue('Dismissed')
    message = 'Dismissed. The photo has been deleted and nothing on the site has changed.'
  }
  PropertiesService.getScriptProperties().deleteProperty('photo_' + id)
  return message
}
