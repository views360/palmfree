# palmfree

A searchable list of UK products made without palm oil. Each one is checked against a photo of its ingredients label before it appears.

- **Website:** a static React site on GitHub Pages (`https://<your-username>.github.io/palmfree/`).
- **Submissions and approvals:** your Google Sheet and Drive, through a small Google Apps Script. Visitors don't sign in.
- **Publishing:** a GitHub workflow copies published products from the Sheet into `public/data/` every hour and redeploys the site.

Running cost: £0.

---

## Setting it up (about 30 minutes, once)

### 1. Put the code on GitHub

1. Create a **public** repository called `palmfree` on GitHub.
2. Upload everything in this folder to it. The easiest way is GitHub Desktop: clone the empty repo, copy these files into it, then commit and push.
   If you upload through the GitHub website instead, include the hidden `.github` folder. On a Mac, press Cmd + Shift + . in Finder to show it.
3. In the repo, go to **Settings → Pages** and set **Source** to **GitHub Actions**.

The workflow runs straight away and publishes the site with the four starter products. Check it at `https://<your-username>.github.io/palmfree/`.

### 2. Connect your Google Sheet

1. Open your existing palmfree Google Sheet and **make a copy as a backup** (File → Make a copy).
2. In the Sheet, open **Extensions → Apps Script**.
3. Delete what's in `Code.gs` and paste in the contents of `apps-script/Code.gs`.
4. Click the gear icon (**Project Settings**), tick **Show "appsscript.json" manifest file in editor**, then go back to the editor, open `appsscript.json` and replace its contents with `apps-script/appsscript.json`.
5. Choose the `setup` function in the toolbar and click **Run**. Approve the permissions when asked (it's your own script, so Google shows an "unverified app" warning: click **Advanced → Go to palmfree**).
   This adds the Submissions, Products, Listings, Reports, Shops, Sections and Types tabs, creates a private Drive folder for photos, and sets up the daily email.
6. In **Project Settings → Script properties**, add:
   - `SITE_URL` = `https://<your-username>.github.io/palmfree` (used in the "your entry is live" email)
   - `TURNSTILE_SECRET` = your Turnstile secret key (optional, see step 4)
7. Click **Deploy → New deployment**, choose **Web app**, set **Execute as: Me** and **Who has access: Anyone** (it may say "Anyone, even anonymous"), and click **Deploy**. Copy the **Web app URL** (it ends in `/exec`).

### 3. Tell GitHub where the Sheet is

In the repo, go to **Settings → Secrets and variables → Actions → Variables** and add:

- `SUBMIT_URL` = the Web app URL from step 2.7
- `TURNSTILE_SITE_KEY` = your Turnstile site key (optional)

Then go to **Actions → Sync products and deploy → Run workflow**.

### 4. Turn on the bot check (recommended)

1. Create a free Cloudflare account and open **Turnstile → Add site**.
2. Add the domain `<your-username>.github.io` (and `localhost` for testing). Choose the **Managed** widget.
3. Put the **site key** in the GitHub variable `TURNSTILE_SITE_KEY` and the **secret key** in the Apps Script property `TURNSTILE_SECRET`.

### 5. Test it

1. Open the site in a **private browser window** (not signed in to Google) and on your phone with mobile data.
2. Add a test product with a photo. It should appear in the Submissions tab as **Pending**, with the photo in the "palmfree photos (private)" Drive folder.
3. Set its Status to **Approved**. A Products row and a Listings row appear. Run the workflow (or wait up to an hour) and check that it shows on the site.
4. Set the test product's Status in the Products tab to **Withdrawn** to remove it again.

If step 2 fails with a sign-in page or an error, the web app isn't set to "Anyone". Edit the deployment (**Deploy → Manage deployments → Edit**) and check its settings.

### 6. Retire the old form

Once the test works, unlink the Google Form from the Sheet (in the form: **Responses → ⋮ → Unlink form**). Leave the form open for a month with a note pointing to the new site, then close it.

---

## Everyday use

| To | Do this |
| --- | --- |
| Review new products | Use the **Approve**, **Hold** or **Reject** buttons in the email you get for each submission, then press the button on the page that opens. Or open the Submissions tab, filter Status = Pending, and click **Open photo** to read the label. |
| Approve | Set Status to **Approved**. The script creates the product, emails the submitter if they asked, then deletes their email. It's live within the hour. |
| Reject | Set Status to **Rejected** and write why in Admin notes. Its photo is deleted after 30 days. |
| Not sure yet | Set Status to **Hold**. |
| Fix a published product | Edit its row in the Products or Listings tab. Changes go live at the next hourly run. |
| Remove a product | On your phone in admin mode (see below), open the product and tap **Withdraw this product** or **Remove from [shop]**. Or set its Status in the Products tab to **Withdrawn**. |
| Add a shop someone has spotted | Shoppers can tap **Seen it in another shop?** on a product. You get an email with **Add [shop]** and **Dismiss** buttons; Add puts the shop on the product. Sightings are also listed in the Sightings tab. Products seen in four or more shops show **Widely available**. |
| Add a missing or newer ingredients photo | Shoppers can tap **Add the ingredients photo** on a product without one, or **Send a newer photo** if the label has changed. You get an email showing the photo with **Approve photo** and **Dismiss** buttons. Approve puts the photo (and any typed ingredients) on the product; Dismiss deletes the photo. They're also listed in the Photo updates tab. |
| Answer a message | Messages from the site's **Contact** page arrive by email and are saved in the Messages tab. If the sender left an address, just press Reply. Their address is deleted after 90 days. |
| Act on a problem report | Use the **Withdraw product**, **Remove from [shop]** or **Dismiss report** buttons in the email you get for each report. Reports are also listed in the Reports tab. |
| Publish straight away | Happens automatically if `GITHUB_TOKEN` is set (see below). Otherwise GitHub → Actions → Sync products and deploy → **Run workflow**. |

Rows with possible palm-derived ingredients (unspecified vegetable fat, E471, stearates) are tinted red in the Submissions tab, and the words appear in the **Warning words** column. Approving them is fine if the label names no palm oil: the site shows a caution badge.

### Admin mode on your phone

Admin mode adds **Withdraw** and **Remove from shop** buttons to product pages, on your devices only.

1. Make up a long password (for example four random words). In Apps Script, go to **Project Settings → Script properties** and add it as `ADMIN_KEY`.
2. On your phone, open `https://views360.github.io/palmfree/#/admin`, enter the password and tap **Turn on admin mode**. It's remembered on that phone.
3. Repeat on any other device you use. To turn it off on a device, open the same page and tap **Turn off admin mode here**.

Withdrawn products stay in the Sheet. To bring one back, set its Status in the Products tab to **Published**. If someone else ever learns the password, change `ADMIN_KEY` and enter the new one on your devices.

### Publishing approvals straight away (optional)

Create a fine-grained token on GitHub (your profile picture → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**). Give it access to the `palmfree` repository only, with **Actions: Read and write**. Save it in Apps Script under **Project Settings → Script properties** as `GITHUB_TOKEN`. Approvals then go live in about 2 minutes. Tokens expire, so note the date and make a new one before then.

You'll also get a daily email at 8am when submissions or problem reports are waiting.

### Changing the lists

Shops, sections and product types are edited in the Google Sheet only:

| Tab | What to do |
| --- | --- |
| **Shops** | One shop per row in column A. Add or delete rows. "Other" is always offered. |
| **Sections** | One section per row in column A, in the order the site should show them. |
| **Types** | Column A: the product type. Column B: the section or sections it belongs in, separated by semicolons, e.g. `Breakfast Cereals; Pantry, Tins, Pasta, Rice & Spreads`. A section with no types linked offers every type. |

The site picks up changes at the next hourly update (or straight away: Actions → Sync products and deploy → Run workflow). Submissions are checked against the tabs immediately. Spell section names in column B exactly as in the Sections tab; names that don't match are ignored. If a tab is ever empty, the site falls back to its built-in lists in `src/data/lists.ts`.

---

## For developers

```bash
npm install
cp .env.example .env.local   # optionally set VITE_SUBMIT_URL to test submissions
npm run dev                  # http://localhost:5173/palmfree/
npm test                     # unit tests (ingredient rules, search)
npm run build                # production build in dist/
SUBMIT_URL=... node scripts/sync.mjs   # pull products from the Sheet by hand
```

| Path | What it is |
| --- | --- |
| `src/pages/` | Search, product, submit and about pages |
| `src/lib/ingredients.ts` | Palm and caution word rules (mirrored in `Code.gs`) |
| `src/lib/search.ts` | MiniSearch index and filters |
| `src/lib/image.ts` | In-browser photo shrinking (also removes location data) |
| `src/lib/ocr.ts` | "Copy ingredients from photo": reads the label with Tesseract.js on the phone |
| `public/data/products.json` | The product list the site searches; written by the sync job |
| `public/sw.js` | Offline support |
| `apps-script/` | The Google Apps Script back end |
| `scripts/sync.mjs` | Copies published products and photos from the Sheet |
| `.github/workflows/deploy.yml` | Hourly sync, tests, build and deploy |

The site uses hash links (`#/product/p-0001`) so it works on GitHub Pages without server set-up. If you add a custom domain, change `base` in `vite.config.ts` to `'/'`.
