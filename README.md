# GC Inflatables website

Mobile-first website for gcinflatables.com.au: boat pages built from Jason's price list, a Boat Finder, compare and saved boats, booking with Stripe (pay in full, deposits, payment plans), and a small backend that stores every order and enquiry.

## How it fits together

| Part | Where | What it does |
| --- | --- | --- |
| Boat data | `data/boats.json` | Every boat, size, price and spec. Generated from the price list by `scripts/make-boats-json.py`. |
| Business details | `data/site.json` | Phone, email, address, dealers, deposit rules. |
| Pages | `scripts/build.js` | Builds every page into `dist/` from the data. No framework, no dependencies. |
| Styles and scripts | `src/css`, `src/js` | Mobile-first CSS; small scripts for the finder, booking, compare, saved boats and forms. |
| Images | `src/images` | Drop photos here (see below). |
| Backend | `netlify/functions` | `checkout` (Stripe), `stripe-webhook` (marks orders paid), `enquiry` (all forms), `admin-data` (admin page). |
| Storage | Netlify Blobs | Two stores: `orders` and `enquiries`. Nothing to set up. |
| Admin | `/admin/` | Password-protected list of orders and enquiries, status updates, CSV download. |

## Run it locally

```bash
npm install
npm run build          # writes dist/
npx netlify dev        # serves the site and functions at http://localhost:8888
```

## Deploy on Netlify (from git)

1. Push this folder to a GitHub repo.
2. In Netlify: **Add new site > Import an existing project**, pick the repo. Build command and publish folder come from `netlify.toml`.
3. **Site configuration > Environment variables**: add the values from `.env.example`.
4. Every push to `main` redeploys the site.

## Stripe setup

1. Add `STRIPE_SECRET_KEY` (start with the test key `sk_test_...`).
2. In Stripe, **Settings > Payment methods**: turn on cards, Apple Pay, Google Pay, and the payment plans you want (Zip, Afterpay/Clearpay, Klarna). Checkout shows whichever are on and eligible for the order amount; nothing to change in code.
3. **Developers > Webhooks > Add endpoint**: `https://YOUR-SITE/api/stripe-webhook`, events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`. Put the signing secret in `STRIPE_WEBHOOK_SECRET`.
4. Test with card `4242 4242 4242 4242`, then swap to live keys.

Prices are always re-checked on the server from `data/boats.json`, so nobody can change the price in their browser.

### Booking rules (`data/site.json > booking`)

- In-stock boats: pay in full, or reserve with a deposit.
- Made-to-order boats: pre-book with a deposit (or pay in full).
- Boats over `depositOnlyAbove` ($15,000): deposit only, then GC calls to finalise.
- Deposit = `depositPercent` (20%) of the price, at least `minDeposit` ($500). **Placeholder until Jason confirms.**
- Coming-soon boats (no price yet) show "Register interest" instead.

## Updating prices

1. Edit the rows in `scripts/make-boats-json.py` (one row per boat, straight from the sheet).
2. `python3 scripts/make-boats-json.py`
3. Commit and push. Netlify rebuilds.

## Adding photos

Photos are picked up automatically at build time:

| File | Used for |
| --- | --- |
| `src/images/boats/cadet.jpg`, `stinger.jpg`, `sniper.jpg`, `assault.jpg`, `raptor.jpg`, `paddleboard.jpg` | Range cards, family pages, model cards |
| `src/images/jason-bec.jpg` | Home and About |
| `src/images/og.jpg` (1200 × 630) | Link previews on Facebook, WhatsApp etc. |

Until a photo exists, the page shows a drawn boat with a "Photo:" label so you can see where each image goes. Keep photos under ~300 KB (export at 1600 px wide, JPG quality 75–80).

## Notifications

Set `NOTIFY_WEBHOOK_URL` to a Make or Zapier webhook to get a message for every paid order, enquiry and breakdown report (for example SMS to Jason for breakdowns).

## Still to confirm with Jason

Deposit amount, opening hours, warranty terms, delivery lead times, Cadet max people and engine size, Stinger 340/360 weights, Assault 520 length, Raptor fuel tanks, option prices, and the privacy policy wording carried over from the old site.
