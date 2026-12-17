# Glossary

The words this project uses in one sense. When a word changes, it changes here first.

| Term | Meaning |
|---|---|
| Demo data | The stores, items, and online stock that `populate_shop` creates for a fresh database. |
| Populate | Create the demo data through the owning context's service functions, never by writing models directly. |
| Item | A `catalog.Product` that may be stocked, and may be sold when it is sellable and priced. |
| Catalogue | Every item, sold or not. |
| Sellable | An item marked for the shop. It must carry a price. |
| Online pool | The stock pool that belongs to no store. The only pool the shop sells from. |
| Branch pool | The stock pool of one store. The shop never touches it. |
| Stock row | One item in one pool, holding the current number. |
| Movement | A recorded change with a direction: received, sold, or waste. |
| Delivery | In prose, a synonym for a received movement (direction `RECEIVED`). |
| Count | A recorded observation of the shelf. Absolute, with no direction. |
| Threshold | A product's low stock level. Staff only, never public. |
| Order | One purchase, with its lines embedded. |
| Order line | One item in one order, with its name, unit, and price copied at the moment of the sale. |
| Reference | The order's public 12 character random id. The only key the confirmation page accepts. |
| Staff surface | `/api/`, bearer token based, scoped by role and store. Django admin is session based. |
| Public surface | `/api/public/` and the shop pages, anonymous, with no session. |
| Home | The shop's entry page, served at `/`. Called the landing page in code (`views.landing_page`, `shop/landing.html`). |
| Landing page | The same page as Home. Prefer Home in prose, because the URL is `/`. |
| Plaque | The lit address panel on the counter at the trailer's open hatch. The scene's only outbound link, pointing at the configured shop address. Also called the shop plaque. Supersedes "shop sign". |
| Service window (hatch) | The 1.1 m wide opening in the trailer's front face, with its sill at 1.15 m. The counter interior and the espresso machine are visible through it. Supersedes "order window". |
