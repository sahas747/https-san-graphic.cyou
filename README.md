# SAN Graphic Store - Premium Edition

Multi-file static website on your **existing Firebase project** (`san-graphic-store`).
Firebase compat SDK stays at **9.17.1** (app + database as before; `auth` and `storage` added at the same version).

## Structure
```
index.html              page shell, icon sprite, SEO meta
css/styles.css          theme (navy/purple/violet/lavender + gold), glass ON/OFF, responsive
js/config.js            Firebase config (unchanged), admin email, WhatsApp number, categories
js/firebase-init.js     initialises the existing Firebase project
js/utils.js             helpers: escaping, modal, toast, image compression
js/store.js             one listener per DB node + all write helpers
js/auth.js              Google sign-in (only slfilepodda1@gmail.com is accepted)
js/pages.js             home, services, reviews, contact, ad slider
js/admin.js             Admin Control Center + dashboard
js/app.js               router, nav, Glass toggle, wiring
database.rules.json     Realtime Database rules (REVIEW, then publish)
storage.rules           Storage rules
firebase.json           optional Firebase Hosting / rules deploy config
backup-original/        your original index.html
```

## Database (backward compatible)
Existing paths are untouched: `gigs/{video|graphic|ai|office}/{id}` (`url,title,price,desc`),
`reviews/{id}` (`name,stars,msg`), `siteSettings` (`fb,yt,tg,bank`).
Optional fields added (old records work without them):
- gigs: `visible` (default true), `featured`, `order`, `createdAt`
- reviews: `rating`, `ts` (old reviews get rating from the stars text and date from the push id)
- siteSettings: `logo`, `whatsapp`, `heroTitle`, `heroSubtitle`, `footerNote`
- new node `ads/{id}`: `title,desc,url,link,active,order,createdAt`

Settings are saved with `update()` (the old code used `set()`, which wiped other keys).

## Firebase console steps (required)
1. **Authentication > Sign-in method**: enable **Google**.
2. **Authentication > Settings > Authorized domains**: add the domain you host on (e.g. `yourname.github.io`).
3. **Realtime Database > Rules**: compare with your current rules, then publish `database.rules.json`.
   Public can read gigs/ads/reviews/settings and *create* (not edit/delete) reviews; only the admin Google account can write the rest.
4. **Storage** (only for image uploads): enable it, then publish `storage.rules`. New Storage buckets may require the Blaze plan.
   Without Storage, paste image URLs instead - everything else works.
5. Recommended: restrict the API key by HTTP referrer in Google Cloud Console, and enable **App Check** for stronger review-spam protection.

## Deploy
- **GitHub Pages**: upload the folder contents (skip `backup-original/`), serve from the repo root.
- **Firebase Hosting**: `firebase deploy` (uses `firebase.json`; also deploys rules).

## Security notes
- The old site had the admin password in plain text in the page source (`Sahas 200834300066/0852`) and anyone could have used it. It has been removed. **Treat it as compromised** and don't reuse it elsewhere.
- Admin UI is hidden for visitors, but real protection is the rules + Google login.
- Removed the "anti-inspect" scripts (a `debugger` loop that blanked the page): they didn't protect anything and hurt usability/performance.

## Test checklist
Sign in using the Google button in the top-right > the owner account opens the Admin Dashboard automatically > add/edit/hide/delete a service > add an ad, reorder, disable > upload logo > change settings > post a review as a visitor > delete it as admin > toggle Glass UI > check on phone.


## Google authentication update
- All visitors must sign in with Google before using the customer-facing site.
- Any Google account can sign in as a customer. Only the verified `slfilepodda1@gmail.com` account receives admin privileges.
- The owner can switch to Customer View for previewing the public experience; this does not grant or revoke Firebase permissions.
- Customer review creation now requires an authenticated Google account.
- Ensure Google provider is enabled in Firebase Authentication and the deployed domain is listed under Authorized domains. Publish the updated Realtime Database and Storage rules from this project.

## Shopping cart, checkout and order management (added)

- Signed-in customers have a private Realtime Database cart at `users/{uid}/cart`.
- Service cards include **Add to cart**. Customers can select/deselect cart items, remove individual items, clear the cart and submit a checkout form.
- Checkout captures name, Google email, phone, WhatsApp, payment method, optional transaction reference and order notes. Orders are saved under `orders/{orderId}`.
- The owner account (`slfilepodda1@gmail.com`) has an **Orders & Customers** dashboard tab with order details, customer contact details, payment status, order status controls and delete action.
- Payment is currently **manual** (bank transfer / pay after confirmation). The website records a payment reference and the admin manually verifies it. No card numbers, CVV, PINs or passwords are collected, and no third-party payment gateway is connected.

### Important Firebase deployment step

Publish the updated `database.rules.json` to Firebase Realtime Database (Firebase Console → Realtime Database → Rules, or `firebase deploy --only database`). The rules keep each customer's cart private and permit customers to create/read only their own orders; only the verified owner account can read all orders, update payment/order status or delete orders. Do not deploy without reviewing that the configured admin email is the intended owner account.


## Firebase API key correction
The `js/config.js` apiKey was updated to exactly match the Firebase Web SDK configuration supplied by the site owner. In Firebase Authentication > Settings > Authorized domains, add the exact hosting hostname (for this project, `san-graphic-store.web.app`) without protocol, path, port, or hash. For local Live Server, also add `127.0.0.1` or `localhost` as applicable.


## Latest media and search update
- Advertisement entries support YouTube video URLs and image banners.
- Admin controls per YouTube ad: mute on/off and captions default on/off.
- Google Drive share links are supported for logo, service images, and image ads. Upload the file to Drive, set General access to 'Anyone with the link', then paste the share link. Firebase Storage upload is not used.
- Admin dashboard includes a Search keywords panel. Add a keyword and optionally map it to a service category. Service names, descriptions, prices, categories, and per-service keywords are searchable; suggestions appear in the search box.
- Publish the included `database.rules.json` to Firebase Realtime Database Rules. Firebase Storage is not configured or required by this build.

### Google Drive note
This build uses Drive share links (no direct browser-to-Drive upload). Direct Drive upload requires a Google Cloud OAuth Client ID, Google Drive API enablement, and consent for Drive file access. Those account-specific credentials are not included in the project.


## Update: admin-only controls, ad manager, cart and checkout
- **Admin-only**: service Edit/Delete, ads, orders and settings run only for `slfilepodda1@gmail.com` (UI hidden for customers + guarded in code + Firebase rules). "Customer view" hides them for the admin too.
- **Advertisement slider** (home): swipe / scroll sideways, drag with the mouse, arrow buttons, dots and an "offers" list. YouTube ads **autoplay** one at a time and move on when they end.
  - Video ads are **locked**: no click, tap, pause, volume or fullscreen. Only **image** ads with a link are clickable.
  - Muted is recommended (browsers block unmuted autoplay); if sound is blocked the ad falls back to muted playback.
- **Ad manager** (Add advertisement / Dashboard > Advertisements): tabs *Upload video* / *Upload image*, paste the link, press **URL Upload**, then **Add to list**.
  The admin list shows every ad with a position number (type 1, 2, 3 to re-order), up/down arrows, an Active/Inactive switch, edit and delete.
- **Cart + checkout**: add-to-cart animation, in-cart state on cards, 3-step checkout (details, payment, review) with **bank transfer** details, amount, reference and optional slip link, success screen with order ID and WhatsApp button.
- **Dashboard**: animated live stats (orders, paid revenue, awaiting payment, customers), orders by status, recent orders.
- **Publish `database.rules.json` again** (it now allows the optional `slip` field on orders).

## Update: orders, offers, packages, notifications (Dec 2026)
- **Cart price fix**: smarter price reader + optional "Cart price in Rs." field on every service/package (exact number, never Rs. 1).
- **Orders**: new orders are **Pending**; admin presses **Accept** or **Reject** (customer is notified automatically) and can open a direct **WhatsApp chat** link. The WhatsApp number is required at checkout, asked once after login, and remembered in `users/{uid}/profile`.
- **Notifications**: bell tab for customers (order updates + announcements, "My orders" status). Admin: Dashboard → Notifications to send to everyone or one customer.
- **Offers** (homepage, animated, countdown, real % discount in cart), **Packages** (new tab + admin builder that picks services), **review replies**, original brand icons (Google, WhatsApp, Facebook, YouTube, Telegram), Google profile photo in header, per-ad **Show for (minutes)** timing with progress bar, deeper glass + animations.
- **Publish the updated `database.rules.json`** (new nodes: packages, offers, announcements, notifications, users/{uid}/profile|notifRead|myOrders; reviews/reply; ads/duration; gigs/amount).

## Update: home page editor, categories, web app (PWA), hero fix

- **Admin > Home page**: edit every homepage text (pill, headline, description, buttons and their links, tick points, floating cards, all section headings, the 4 "Why choose us" cards, call-to-action). Words between `*stars*` in the headline show in the gradient colour. The round centre photo can be replaced with an image URL or Google Drive link. Empty fields fall back to the original text. Stored in `siteSettings/home` (one JSON string).
- **Admin > Categories**: add your own service category (for example "Sale") with name, description, card image and icon, then choose it when adding a service. Built-in categories can also be renamed or given a new image/description. Custom categories use the same animated card as the built-in ones. Also reachable from the Services page.
- **Hero visual**: the four floating cards are placed around the logo for phone, tablet and PC, with Glass UI on or off.
- **Web app (PWA)**: `manifest.webmanifest` + `sw.js`. A "Download app" bar appears when the browser allows installing (Android/Chrome/Edge). On iPhone it shows "How to install". The bar hides once the app is installed and comes back if it is uninstalled. The service worker always fetches the newest files from the network and only uses the cache when offline.
- **Notifications**: "Turn on alerts" asks for permission. While the site or installed app is still running in the background, new customer notifications and announcements appear as phone/PC notifications. **Notifications when the app is completely closed need Firebase Cloud Messaging plus a Cloud Function, which requires the Firebase Blaze plan. Not included in this build.**
- **Database rules**: publish the updated `database.rules.json`. It (1) lets `tabs` store image/blurb/icon, (2) lets cart and orders use custom category ids (before, custom categories could not be checked out), (3) adds `siteSettings/home`.
- **Hosting**: the code is static files. Upload the folder to GitHub Pages (repo root). Admin edits are saved to Firebase, so all visitors see them immediately without re-uploading. Only code changes need a new GitHub upload. Add the GitHub Pages domain to Firebase Authentication > Authorized domains.

## Final update: hero labels and notification sound
- Hero labels sit on fixed points around the orbit (inside the orbit container), so they never overlap at any screen width, with Glass UI on or off. Verified at 360, 390, 430, 768, 961, 1366 and 1920 px.
- Notifications: vibration + sound (the phone's notification sound), `renotify` and `requireInteraction`. A chime plays when the site is open. Sound on iPhone requires the app to be added to the home screen (iOS 16.4+).
- Still not included: notifications for a fully closed app need Firebase Cloud Messaging + a Cloud Function (Blaze plan).
