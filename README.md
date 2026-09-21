# DigiPan

A mobile-first personal pantry. Add purchases, edit quantities, and see groceries ordered by their estimated freshness dates. Data is stored only in this browser's local storage; there is no account sync or pantry backend. Clearing site data removes the inventory.

## Development

- `npm install`
- `npm run dev`
- `node --test tests/pantry.test.mjs` (Node 22.13+)
- `npx tsc --noEmit`
- `npm run build`

## Behavior

Each purchase is a separate record. Calendar-day countdowns use the device's local date. The use-soon list includes everything due within seven days, including dates already passed. Quantity changes preserve dates. Finished/discarded entries can be restored using the latest Undo action. Storage failures do not update visible inventory; unreadable saved data is retained and editing is disabled. Cross-tab changes are detected to avoid accidental overwrites.

The app supports home-screen launch with a manifest and icons; network access is still needed to load it. No offline service worker, push notifications, recipes, receipt scanning, or automatic opened/frozen adjustments are included.

Shelf-life suggestions are editable starting points under the stated conditions, not food safety guarantees. Refrigerated suggestions use the shorter end of FoodSafety.gov ranges. Green onions use Iowa State Extension guidance. There are no automatic estimates for other storage locations.

Sources:
- https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts
- https://yardandgarden.extension.iastate.edu/how-to/all-about-onions
- Photograph by Markus Spiske: https://unsplash.com/photos/green-chili-and-red-chili-peppers-mvu1-Gzg1tg

Optional WebMCP tools register only in supporting browsers: `list_pantry_items` and `add_pantry_item`. They share the pantry's validation and persistence flow. A supported browser context was unavailable for runtime contract verification; these tools remain unverified in-browser.

Quantity units use a short dropdown with More units and a custom option. Successful saves remember the last unit per food on this device, matching names regardless of capitalization or extra spaces. Remembered units take priority over existing purchases and catalog defaults. Preferences live separately from pantry entries and survive removal of an item. Failed/cancelled item saves do not change preferences.

The pantry opens as a compact list by default. List/Cards choice is saved separately on this device. Storage and freshness filters combine and apply to either view; filters reset when the app reloads. Use soon includes today through seven days ahead; Past estimate includes earlier dates. Tapping a row opens item details and consumption/edit controls. The overview shows In pantry (all purchase entries), Use soon (today through seven days ahead), and Past estimate (before today). Counts describe the entire inventory. Selecting a count resets the storage filter to all locations and applies that freshness group, so the results match the displayed count. Storage and freshness dropdowns can then narrow results together.
