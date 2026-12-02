# Frontend performance budget

## Measured baseline

PR #171, head `a7e6c68`, 2026-12-02, CI build:
- Static entry JS/CSS closure: 978.8 KiB raw, 279.3 KiB gzip, 235.6 KiB Brotli.
- All built JS/CSS: 2098.5 KiB raw.
- Browser Lab: offline shell passed; zero CLS in 12 samples. The test had fewer resource requests than the preceding run, so compare only equivalent populated scenarios before attributing improvements.

## Budget

`bun run build:report --check` enforces 285 KiB gzip and 240 KiB Brotli for the static entry closure. The initial limits are slightly above the measured baseline to prevent regressions, not a claim that the optimization has reached the longer-term 200 KiB Brotli goal. CI uploads the report even if the budget fails.

The report lists the exact entry assets and the union of entry plus each lazy route, with shared dependencies counted once. Dynamically fetched locale resources and PWA precaching are not included in this static-entry measure. Consult Browser Lab separately for actual network transfer, layout shifts, offline shell and rendering metrics.

## UI chunk experiment

Retain stable core vendor boundaries (React, router, query, Supabase, i18n and Zod), but allow the bundler to partition Radix primitives and Lucide icons by actual dependency usage. Compare static entry and homepage union, total bundle, request count and offline shell against the baseline. Do not equate moving bytes into lazy chunks with reducing the cost of the landing route. Revert or refine the change if the results show a regression.

No API caching, dependency additions, or design changes are part of this experiment.

## PR #172 — measured outcome

Static entry Brotli 211.5 KiB (-10.2%), gzip 246.5 KiB (-11.7%). Cold homepage same-origin transfer 448245 bytes versus 450537 bytes (-0.5%), requests 59 versus 44. Entry plus homepage route 293.8 KiB Brotli. Offline shell passed; precache 190 entries, 2504358 bytes. The budget passed, but the request-count tradeoff and real landing-route cost remain relevant.

## Thumbnail refinement

The existing neutral `public/placeholder.svg` is 965 bytes; the legacy PNG is 127548 bytes (126583 bytes larger, before HTTP compression). Use SVG for generic fallbacks on updated showcase surfaces, retain the legacy PNG file for compatibility, preserve explicit public artwork URLs, and request smaller responsive YouTube thumbnails where supported. This does not imply a measured reduction in cold-load transfer or precache size: the PNG still exists and external image traffic varies. Validate on populated routes.
