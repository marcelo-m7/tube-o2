# PWA precache optimization

Baseline: PR #120, GitHub Actions run https://github.com/marcelo-m7/tube-o2/actions/runs/46324451365 — 167 entries, 3535.74 KiB. The build logs list 12 legacy Space Grotesk WOFF files totaling approximately 156.72 decimal kB, alongside equivalent WOFF2 files for all three subsets and four weights.

This change excludes the duplicate legacy WOFF files, brand concept drafts, social-sharing preview and bundle analyzer HTML from Workbox precache. They remain deployed and available online. Modern WOFF2 fonts, application routes, locale chunks, icons, placeholders and navigation fallback remain cached. Older clients without WOFF2 support may use a system fallback font when offline. Font coverage and CSS are unchanged. Remove unused external Google Fonts connection hints; Space Grotesk is served locally.

Do not cache Supabase, Google APIs, authenticated responses, or YouTube video data. Retain legacy API cache cleanup. Updates use the waiting lifecycle described below. Offline support means the application shell and static code can open; live data and playback still require connectivity. Do not claim full offline video playback.

Compare the Workbox precache entry count and KiB in CI after this change; confirm cold install, offline navigation after successful installation, language switching, and updates in a real browser before more aggressive route-cache reductions. The static exclusion test protects the intended policy, not actual browser behavior. No runtime cache strategy change is introduced.

## Connectivity feedback

Browser online/offline events provide advisory, localized notifications. They do not prove Supabase or YouTube availability, start health polling, resubmit writes, or reload the current page. The persistent offline notice is dismissed on reconnection, with one short restoration notice. The browser lab simulates network loss during a contact draft and checks that the draft and route survive. Connectivity feedback does not alter the service worker or cache privacy policy.

## Update lifecycle

The app registers the generated /sw.js explicitly in production, using Workbox prompt mode without sending SKIP_WAITING. An installed update remains waiting while existing controlled clients are open; a localized notice asks users to finish their work, close all Tube O2 tabs/windows and reopen. The first install is silent. No automatic reload, activation message, periodic polling or API cache is added. Existing old clients may still follow the behavior of their previously loaded version. A dedicated local Chromium scenario serves two revisions of the generated worker, keeps two contact drafts open, verifies waiting and natural activation after closure. It uses identical app assets and test-only version markers; it does not simulate a full production deployment with changed chunks. The existing browser lab continues to exercise first installation, controller acquisition and offline routes.

## Lightweight fallback assets

The existing PNG placeholder is 127,548 bytes; the existing SVG is 965 bytes and already precached. Three remaining application components now use the SVG. Keep the legacy PNG deployed for stored URLs, external links and documentation, but exclude it from Workbox precache. Expected gross reduction: 127,548 bytes of cached response bodies before changes to JS. Do not remove the legacy URL or any route or locale bundle. The local browser lab now asserts the PNG is absent, verifies the SVG can be fetched offline, and reports the 12 largest same-origin precache responses by body bytes. Production diagnostics report legacy PNG presence without failing older deployments solely on that basis. No increase to the cache budget. Full offline playback remains unsupported.

## Installed application shortcuts

The generated manifest exposes four Portuguese shortcut labels for Videos, TV Tube, Films and Favorites. They use existing canonical in-scope URLs and reuse the precached 192px PNG; no new images or bundles. The public legacy manifest mirrors the active manifest's metadata, supported icon purposes and shortcuts. The browser lab reads the actual linked manifest, verifies shortcut order, labels/icon references and standalone scope, and exercises the TV shell offline in addition to the existing film route. Favorites retains its existing auth gate; installing or launching a shortcut never bypasses it. OS support and menu rendering vary by browser/device. This is a manifest capability, not a claim of native launcher verification. The existing waiting-update and cache privacy policies remain unchanged.

## Contextual installation

Capture the browser's single-use install event at app-provider level and expose a footer action only when supported by an event or when Apple mobile devices may offer a manual Add to Home Screen option. Never auto-prompt, block navigation, poll, force installation or persist a dismissal identifier. Installed/standalone contexts hide the action. Four locales share the existing button styles; a rejected prompt gets a localized inline fallback. Browser-specific native prompt eligibility is not guaranteed. Unit tests use synthetic events, not native OS installation dialogs. No extra image assets, no changes to service-worker updates or authenticated caching.

## Native safe-area preparation

Shared CSS variables expose the browser's safe-area insets with zero defaults. The application shell, sticky header, immersive layout, tab bar, skip link, mobile menu and search dialog respect these insets. The search dialog remains within the usable height in landscape. Chromium tests override the variables to exercise asymmetric safe areas at 390x844 and 844x390; this does not emulate physical notches or OS standalone mode. Keep the existing viewport metadata until all other modal and fixed-overlay surfaces have been audited; do not activate viewport-fit=cover globally yet. No orientation lock or zoom restriction.

## Shared overlay safe areas

Centered Dialog and AlertDialog surfaces use symmetric maximum opposing safe insets, keeping the existing per-feature max-widths. Share Studio, avatar cropping and collection removal retain their specific sizing with the safe limits. Sonner offsets include safe areas on desktop and mobile, reusing the existing default spacing. Chromium share-card tests inject asymmetric insets in portrait and landscape, verify the dialog, focus restoration and offline toast bounds. This is a shared-overlay preparation step, not physical-device or OS launcher verification. Leave viewport-fit unchanged until other fixed surfaces, unused/legacy drawer and sidebar variants, and installed-device behavior have been verified.
