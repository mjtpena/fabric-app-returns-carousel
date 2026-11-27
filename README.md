# Returns Carousel

Grade each post-holiday return at the bench and let Returns Carousel rank the disposition options by net recovery — Restock, Refurbish, Liquidate, Donate, Recycle, or Scrap — with the arithmetic shown and hard safety rules applied first.

![Screenshot](apps/returns-carousel/docs/screenshot.png)


## This repository

```text
apps/returns-carousel/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem & rules

After Christmas, reverse-logistics benches treat every return the same way: back on the shelf or straight into the skip. Sealed seasonal stock that could liquidate at 30+ cents on the dollar gets scrapped, while opened food hampers risk unsafe restocking. Returns Carousel enforces hard safety blocks first (opened food-gift never restocked or donated; defective electronics never restocked without refurbishing; damaged battery electronics routed to e-waste recycling), then ranks every surviving option by net dollar recovery using `P(sale) = 1 − exp(−λ × sellDays)` with seasonal `sellDays = 0` after 26 December.

## What it looks like

The home centrepiece is **the sorting turntable** (lazy-loaded Canvas with deterministic SVG fallback): a top-down rotating brass-and-oak baggage carousel lit by warm warehouse spots where ungraded parcels ride the outer ring (shape by category, size by original price, scuffed corners past 14 days) and four mechanical brass diverter arms sweep graded items into Restock, Refurbish, Salvage, or Scrap chutes.

- **Lenses (`1`–`5`):** Disposition, Net recovery, Age, Category, Grader.
- **Tools:** Carousel, Bench, Pallet builder, Approvals, Bid sheet, Recovery ledger, About.
- **Fallbacks:** `?nowebgl` and reduced-motion render a deterministic SVG carousel with identical parcels and chute totals; `L` toggles a filterable list view with matching recovery breakdowns.

## Prerequisites

- Microsoft Fabric Apps workload enabled in your workspace on an active capacity.
- Workspace Edit permission to deploy the app and database schema.
- Node.js 20+.

## Run locally

```bash
npm install
npm run dev --workspace=@x10/returns-carousel
```

`npm run dev` starts demo mode on port `5255` with deterministic seed data and the persona switcher (Returns manager and two Graders). Use `npm run dev:fabric --workspace=@x10/returns-carousel` to run against a local Rayfin backend.

## Deploy

```bash
cd apps/returns-carousel
npx rayfin up --workspace-id <your-workspace-id>
```

## Seed & admin setup

```bash
npm run seed:fabric --workspace=@x10/returns-carousel -- --admin-email you@org.com
```

The seed script populates 90 returns across six categories (40 dispositioned, 6 aged beyond 14 days, 3 write-offs over $150 awaiting manager approval, a sealed seasonal item, and an opened food-gift hamper) plus 4 standing liquidation bids (one expiring within 48 hours). Grant manager privileges by setting `isAdmin = 1` on the user's `Person` row.

## How it works

| Entity | Purpose | Row security |
| --- | --- | --- |
| `ReturnItem` | Return metadata, grade, disposition, net recovered value, approval fields | Authenticated read/create; claim, grader ownership, and SoD write-off approval in domain |
| `Bid` | Standing buyer liquidation rate (`centsOnDollar`) and expiry per category | Authenticated read; admin writes enforced in domain |
| `DispositionLog` | Append-only status transition audit log | Authenticated read; `create` requires `claims.sub.eq(item.bySub)`; no update/delete |

Pure rules in `src/domain/rules.ts` enforce `GRADE_FACTOR`, `HANDLING`, `REFURB_COST`, `PALLET_HANDLING = $2.50`, `DONATION_CREDIT = 30%`, `WRITE_OFF_LIMIT = $150`, `HOLDING_RATE_PER_DAY = 0.1%`, and `AGED_DAYS = 14`.

## Known limits

- Admin-only `Bid` writes, `ReturnItem` grader claiming, and separation-of-duties write-off approval (`actor.sub !== item.gradedBy`) are enforced in `src/domain/returns.ts` because Rayfin DAB row policies cannot join `Person.isAdmin` or compare nullable grader columns before claim.
- Demand rates (`λ`) and markdown windows are configured in `src/domain/config.ts` rather than live POS demand feeds.

## Later

- Barcode RMA intake scanner and automated liquidation manifest CSV export.
- Multi-warehouse chute routing with carrier pick-up scheduling.

## Gallery

**Title:** 12 Days of Fabric Apps: Day 3.3 – Returns Carousel

**Blurb:** Turn the post-holiday returns mountain into measurable net recovery. Returns Carousel is a Microsoft Fabric Apps reverse-logistics workbench built for AI at Work that grades returns on a rotating brass-and-oak sorting turntable, enforces food-safety and battery-recycling blocks first, and ranks Restock, Refurbish, Liquidate, Donate, Recycle, and Scrap with full arithmetic shown. Track aged stock holding cost, enforce two-person approval on write-offs over $150, build liquidation pallets against live buyer bids, and reconcile every chute in an append-only ledger.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
