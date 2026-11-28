# DigiPan

A mobile-first personal pantry. Add purchases, edit quantities, and see groceries ordered by their estimated freshness dates. The pantry is saved on the device and works offline. Signing in with an email code (optional) backs it up to Supabase and syncs it across devices.

## Development

Requires Node 22.13+.

- `npm install`
- `npm run dev` — local dev server at http://localhost:3000
- `npm run check` — lint, type-check, and unit tests
- `npm run build` — production build

CI runs the same checks plus a build on every push to `main` and on pull requests.

## Project layout

- `app/` — Next.js App Router entry (`page.tsx`, `layout.tsx`, global styles)
- `components/pantry/` — the pantry UI: list, cards, details and add/edit sheets, filters
- `components/ui/` — the few shadcn/ui primitives the app uses
- `hooks/use-pantry.ts` — React access to the pantry (items, save/remove/undo)
- `lib/pantry.ts` — pure pantry logic: validation, dates, freshness, filters (unit tested)
- `lib/pantry-store.ts` — browser storage layer; records changed items for sync
- `lib/sync-core.ts` — pure sync logic (what to upload, how to merge downloads), unit tested
- `lib/sync.ts`, `lib/supabase.ts` — sync engine, sign-in and sign-out
- `components/account/` — header sync status and the account sheet
- `supabase/` — database migration and the sign-in email template
- `lib/webmcp.ts` — optional browser agent tools
- `service-worker/sw.js`, `components/pwa/` — offline support, update prompt, connection status

## Sync with Supabase

Sync is optional: without the two environment variables below, DigiPan runs device-only and shows no sign-in.

**One-time setup**

1. Create a project at supabase.com.
2. **Database:** SQL Editor → New query → paste `supabase/migrations/20261128000000_pantry_items.sql` → Run.
3. **Sign-in email:** Authentication → Emails → Templates. In both **Magic link** and **Confirm signup**, set the subject to "Your DigiPan sign-in code" and the body to `supabase/templates/sign-in-code.html`. The app signs in with a typed code rather than a link because, on iPhone, links open in Safari instead of the home-screen app.
4. **Keys:** Project Settings → API Keys. Copy the Project URL and the publishable key into `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (see `.env.example`): in `.env.local` for development, and in Vercel for Production and Preview. Redeploy after adding them.
5. **Email delivery:** Supabase's built-in email only reaches your own team's addresses, a few per hour. Before inviting anyone else, add a custom SMTP provider (for example Resend) under Authentication → Emails → SMTP Settings.

**How it works**

- The device copy is always what the app shows, so everything works offline. Each change marks the item as changed; sync uploads changed items, then downloads anything changed elsewhere since the last sync.
- Sync runs shortly after each change, when the app opens or returns to the foreground, when the connection returns, and every minute while it's open.
- Removed items are kept on the server as tombstones (`deleted_at`) so other devices learn about removals. If two devices edit the same item, the later upload wins.
- On first sign-in, items already on the device are added to the account. Signing out removes the pantry from that device only; it stays in the account. If a different account signs in on a device, the previous account's items are cleared from it rather than merged.
- Row Level Security limits every row to its owner.

## Deploying

The app is a standard Next.js project. On Vercel, import the GitHub repository; the defaults (framework preset Next.js, `npm run build`) need no changes.

## Behavior

Each purchase is a separate record. Calendar-day countdowns use the device's local date. The use-soon list includes everything due within seven days, including dates already passed. Quantity changes preserve dates. Finished/discarded entries can be restored using the latest Undo action. Storage failures do not update visible inventory; unreadable saved data is retained and editing is disabled. Cross-tab changes are detected to avoid accidental overwrites.

The app installs to the home screen and works offline after the first visit. A service worker (`service-worker/sw.js`, served at `/sw.js` by `app/sw.js/route.ts`) caches the page and its assets. Page loads try the network first and fall back to the cached copy when offline or after 3 seconds on a slow connection. Each deploy gets a new worker version; when one is ready, the app offers a Refresh instead of switching code mid-use, and checks for updates whenever it returns to the foreground. The header shows "Offline" when the device has no connection; changes still save on the device. The service worker only registers in production builds, so test it with `npm run build && npm start`.

iPhone launch screens live in `public/splash/`. After changing the app icon, regenerate them with `node scripts/generate-splash-screens.mjs`.

No push notifications, recipes, receipt scanning, or automatic opened/frozen adjustments are included.

Shelf-life suggestions are editable starting points under the stated conditions, not food safety guarantees. Refrigerated suggestions use the shorter end of FoodSafety.gov ranges. Green onions use Iowa State Extension guidance. There are no automatic estimates for other storage locations.

Sources:
- https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts
- https://yardandgarden.extension.iastate.edu/how-to/all-about-onions
- Photograph by Markus Spiske: https://unsplash.com/photos/green-chili-and-red-chili-peppers-mvu1-Gzg1tg

Optional WebMCP tools register only in supporting browsers: `list_pantry_items` and `add_pantry_item`. They share the pantry's validation and persistence flow. A supported browser context was unavailable for runtime contract verification; these tools remain unverified in-browser.

Quantity units use a short dropdown with More units and a custom option. Successful saves remember the last unit per food on this device, matching names regardless of capitalization or extra spaces. Remembered units take priority over existing purchases and catalog defaults. Preferences live separately from pantry entries and survive removal of an item. Failed/cancelled item saves do not change preferences.

The pantry opens as a compact list by default. List/Cards choice is saved separately on this device. Storage and freshness filters combine and apply to either view; filters reset when the app reloads. Use soon includes today through seven days ahead; Past estimate includes earlier dates. Tapping a row opens item details and consumption/edit controls. The overview shows In pantry (all purchase entries), Use soon (today through seven days ahead), and Past estimate (before today). Counts describe the entire inventory. Selecting a count resets the storage filter to all locations and applies that freshness group, so the results match the displayed count. Storage and freshness dropdowns can then narrow results together.
