# PWA precache optimization

Baseline: PR #120, GitHub Actions run https://github.com/marcelo-m7/tube-o2/actions/runs/46324451365 — 167 entries, 3535.74 KiB. The build logs list 12 legacy Space Grotesk WOFF files totaling approximately 156.72 decimal kB, alongside equivalent WOFF2 files for all three subsets and four weights.

This change excludes the duplicate legacy WOFF files, brand concept drafts, social-sharing preview and bundle analyzer HTML from Workbox precache. They remain deployed and available online. Modern WOFF2 fonts, application routes, locale chunks, icons, placeholders and navigation fallback remain cached. Older clients without WOFF2 support may use a system fallback font when offline. Font coverage and CSS are unchanged. Remove unused external Google Fonts connection hints; Space Grotesk is served locally.

Do not cache Supabase, Google APIs, authenticated responses, or YouTube video data. Retain legacy API cache cleanup and auto-update. Offline support means the application shell and static code can open; live data and playback still require connectivity. Do not claim full offline video playback.

Compare the Workbox precache entry count and KiB in CI after this change; confirm cold install, offline navigation after successful installation, language switching, and updates in a real browser before more aggressive route-cache reductions. The static exclusion test protects the intended policy, not actual browser behavior. No runtime cache strategy change is introduced.

## Connectivity feedback

Browser online/offline events provide advisory, localized notifications. They do not prove Supabase or YouTube availability, start health polling, resubmit writes, or reload the current page. The persistent offline notice is dismissed on reconnection, with one short restoration notice. The browser lab simulates network loss during a contact draft and checks that the draft and route survive. Service worker auto-update and cache privacy policies are unchanged.
