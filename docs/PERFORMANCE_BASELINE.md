# Frontend performance baseline

## Observed reference — PR #118 (2026-11-29)

Source: https://github.com/marcelo-m7/tube-o2/actions/runs/46324075039

- Vite build: 4.64 s; dist disk size reported by du: 4.0M.
- Workbox precache: 165 entries, 3532.79 KiB.
- Largest JavaScript files (Vite decimal kB):

| Chunk | Raw kB | Gzip kB |
| --- | ---: | ---: |
| Supabase | 201.86 | 51.51 |
| React core | 178.35 | 56.35 |
| Main entry | 166.66 | 52.65 |
| Radix UI | 158.95 | 48.10 |
| Zod | 90.60 | 26.84 |
| FR locale | 82.79 | 25.78 |

Individual chunks are not equivalent to first-visit bytes. The older du number includes filesystem allocation and is not directly comparable to summed file bytes.

## Repeatable measurement

Run `bun run build && bun run build:report`. CI publishes `bundle-report.json` as the bundle-report artifact. The report measures actual built file bytes, gzip and Brotli estimates for JavaScript/CSS, the static entry dependency closure, and additional route dependencies relative to the entry (not runtime fetches). Shared dependencies are counted once per closure; dynamic imports are excluded until their own entry is inspected. Manifest output is build metadata only; do not add it to Workbox precache.

The initial entry closure does not include dynamically loaded homepage resources, locales, API responses, fonts, third-party embeds, or service-worker requests unless they are static JS/CSS dependencies. Compression values are estimates, not CDN measurements. No arbitrary blocking budget is introduced until real browser measurements are available.

## Next actions

1. Compare cold/warm production navigation with the PWA disabled and enabled, using mobile and desktop.
2. Measure LCP and CLS in the lab; collect INP only during actual interactions, and distinguish field percentiles from lab measurements.
3. Inspect Workbox install traffic before changing caching strategy; preserve offline and update behavior.
4. Compare bundle-report artifacts for regressions; optimize entry and Radix/Supabase only when measurements justify it.

## Bootstrap environment validation

The global Supabase client validates its public URL and publishable key once during initialization using a small explicit parser rather than Zod. HTTP(S) URLs (including local development) are supported; URL credentials and blank keys are rejected. Errors identify the field without printing its contents. Form and domain schema validation continue to use Zod. The provider no longer repeats this validation on every render. Compare the CI static dependency closure to establish whether Zod actually leaves the initial graph; do not infer first-visit savings from the size of the Zod chunk alone.

## Confirmed PWA reference — PR #122

CI run https://github.com/marcelo-m7/tube-o2/actions/runs/46325133343 reports 151 entries / 2281.87 KiB, versus PR #120's 167 entries / 3535.74 KiB: approximately 35.5% less precache volume. Offline browser behavior still requires testing.

## Confirmed bootstrap improvement — PR #125

CI run https://github.com/marcelo-m7/tube-o2/actions/runs/46325512792: static entry 936.6 KiB raw, 268.1 KiB gzip and 229.4 KiB Brotli (PR #121: 1024.5 / 294.2 / 252.4 KiB). This is a build comparison, not a runtime speedup.

## Browser performance lab

The separate Browser performance lab workflow runs on relevant PRs to facodi using a built Vite preview and Chromium. A manually dispatched run with production=true measures the fixed public https://open2.tech origin without credentials or writes. It records cold and warm reloads on mobile and desktop for the homepage, catalog, collections, TV Tube and its film view, with a two-second observation window after the main landmark appears. A separate anonymous context installs the service worker, reports precache body bytes/entries and verifies that the application shell opens offline. API data and YouTube playback are not expected offline.

Metrics are bounded lab observations (LCP, FCP, CLS session windows, TTFB, main-ready and same-origin resource transfer). The mobile profile emulates device dimensions, not a throttled network/CPU. No INP or field percentile claim is made; interactions and production field data need separate measurement. Warm reloads reuse their cold context. Service workers are blocked for timing samples. Production mode uses fresh anonymous contexts. Local build measurements depend on the configured public API; dummy credentials measure the shell only. Cache body bytes are not network bytes. Reports contain aggregates only, no URLs of resources, credentials, response bodies, or user data. No arbitrary latency threshold; navigation/offline-shell failures produce a report and fail the lab.

## First browser lab — PR #126

Source: https://github.com/marcelo-m7/tube-o2/actions/runs/46325913488. Twelve local production-build samples completed, with zero horizontal overflow. Cold LCP mobile/desktop: home 1396/1320 ms, catalog 504/512 ms, collections 480/868 ms. Peak observed CLS: desktop warm home 0.1194 and mobile cold catalog 0.1104. Mobile warm collections LCP was unavailable; null is not zero. PWA: 149 entries, 2343013 cached body bytes, offline shell true. These are one-run lab observations, not field percentiles. The follow-up reserves the hero area (including empty state), stabilizes the category quick-filter strip and result count, and records the three largest shifts per sample using allowlisted UI-region names only. Shift sources describe moved elements, not proven causes. Compare equivalent lab scenarios before claiming improved CLS.

## TV layout baseline — PR #222 (2026-12-03)

Source: https://github.com/marcelo-m7/tube-o2/actions/runs/47207287557 (local production build, not field data). All 20 samples had zero horizontal overflow. Cold mobile CLS: home 0, videos 0, collections 0, shows 0.3540, films 0.0832. Desktop warm CLS: shows 0.3495, films 0.2151. Precache: 174 entries, 2,484,080 bytes of a 2,516,582-byte budget (32,502 bytes remaining); all four offline route/locale pairs passed. Safe update test confirmed two preserved contact drafts and natural activation after closure. The initial static entry was 251.5 KiB gzip, 215.9 KiB Brotli (CI https://github.com/marcelo-m7/tube-o2/actions/runs/47207287566).

The show billboard previously changed minimum height when artwork arrived, and its programme picker appeared only after loading. Reuse the already available stable billboard layout and reserve the picker with an explicitly disabled state until data arrives. Add named allowlisted regions to TV and film lab shift diagnostics. Two delayed-catalogue browser scenarios check billboard height and search position, not overall CLS. Film facet/feature insertion and remaining shifts require separate measurement; no runtime improvement claimed until the lab runs again.

## Search interaction boundary

The command list/input and its cmdk dependency are imported only when the global search opens. The shell retains the trigger, keyboard shortcut, dialog focus management and a localized loading/retry state with public navigation shortcuts. A failed command import does not propagate to the route boundary. Existing search-preview debouncing and public-only query policy are unchanged. Compare the manifest closure and route transfer metrics before claiming a byte reduction: other pages may already use cmdk, and Workbox still precaches the lazy chunk. No automatic route prefetch in this change.

## TV layout follow-up — PR #223

Source: https://github.com/marcelo-m7/tube-o2/actions/runs/47209809058. Both delayed show catalogue geometry scenarios passed. Mobile show cold/warm CLS 0 / 0.1224; desktop show warm CLS 0; desktop film warm CLS 0. Different response timings and a bounded observation window limit attribution. The remaining warm mobile shift was attributed to tv-feature. Cache body bytes 2,482,820 / 2,516,582; all four offline route/locale pairs passed. Follow-up keeps show metadata and action space reserved and uses a stable pending film hero with a single-row horizontally scrollable theme strip. Two additional delayed film geometry scenarios compare feature and filter bounds. Empty/error/filtered views deliberately omit the unneeded hero. No increase to cache budgets.

## Intent navigation measurement

The Browser Lab records six additional desktop SPA samples from /contact to /videos, /playlists and /tv-tube. Each sample has a fresh browser context with service workers blocked, English UI, normal connection hints, and a 350ms pre-click dwell (hover intent versus no hover). Both paths use the same synthetic click to avoid accidental hover in the control. Measure click-to-new-main shell readiness with browser performance.now(), require unchanged document time origin and expected pathname, and record same-origin JS resource counts and transfer sizes started before/after the click. No private routes, query parameters, user data or external resource URLs are logged. One sample per route/mode is diagnostic rather than a statistical performance claim; shell readiness does not mean catalog data is complete, and this is not INP. No hard latency gate until a repeatable baseline exists. Local failures fail the lab; public production samples report availability without forcing a failure for an older deployment.
