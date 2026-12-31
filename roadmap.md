# Roadmap

## Remove remaining intelligent block from title editing
- [x] Remove the research block from both new and existing title dialogs and stop pencil-triggered automatic research; preserve normal title and episode fields.
- [x] Twenty focused tests passed; desktop/mobile new/existing editors show normal fields without research/actors and complete simulated saves. Build OK; no live catalog writes or real administrator session exercised.

## Selected account, comment, notification and analytics protections
- [x] Bind profile emails to account identity, restrict comments to public titles, persist one availability notification per request, and stamp click dates on the server.
- [x] Forty-six focused tests passed, including 23 isolated PostgreSQL cases; live queries confirm canonical emails, four deployed triggers and both comment policies. Three grouped selected issues marked fixed; all other findings unchanged. No real payment, account or comment submitted during checks.

## Remove the actor feature completely
- [x] Remove actor display, editing, queries and provider searches; keep genre and synopsis editing.
- [x] Remove all 47 saved actor records and relations; revoke actor table access, reject actor writes and delete the deployed actor search.
- [x] Live database confirms zero actors/cast and blocked application access. Full suite: 240 passed, two existing skips; five isolated database tests verify retirement and preserved genre/PIN rules. Editor browser verified with simulated responses; real signed-in Details verification unavailable because the temporary session redirected to sign-in.

## Retire Reality Shows completely
- [x] Archive the five active reality titles; confirm BL/GL titles are already archived, preserving history.
- [x] Remove public references and creation/request choices, and block retired categories on shared catalog paths.
- [x] Live query confirms all 35 retired titles archived and zero active; browser confirms seven retired-title searches, three title links and remaining results. Full suite: 241 passed, two skipped; build OK.

## Catalog navigation and visual search
- [x] Remove the Reality Shows shelf/menu without deleting saved titles or history.
- [x] Show search results as organized banner cards, retaining existing search and navigation behavior.
- [x] Eight focused tests pass; desktop/mobile browser checks verify real loaded banners, empty results, exact player navigation and category removal. Banner search retained; subsequent full retirement removes Reality Shows, BL and GL titles from search.

## Research administrator recognition
- [x] Keep account and session-specific PIN protection; offer PIN confirmation directly in the title editor for denied research requests and resume title/actor/genre searches without saving drafts.
- [x] Apply the same recovery to the retained old-title batch search; preserve completed batches and explicit saving.
- [x] Focused access/search/PIN tests pass and Browse verifies denied/correct/incorrect PIN recovery with simulated responses, preserving unsaved genre and actor edits. No owner's private PIN used, real catalog writes or live authenticated provider searches exercised.

## Actor photos in Details
- [x] Connect the player Details cast to reviewed people/title relations, retaining legacy fallback and private-upload restrictions.
- [x] Forty-one focused tests passed; desktop/mobile Details shows the real public Tip Toe cast and loads actual Wikimedia portraits, with simulated membership and no catalog writes. Reload and missing-photo silhouettes checked. Details editing uses the existing reviewed title editor, avoiding the obsolete separate cast source.

## Selected catalog, announcement and creation-date security issues
- [x] Restrict public title, featured-title/episode and paywall reads for retired sections; preserve administrative history.
- [x] Require role and PIN for all announcement writes and reject false-success saves.
- [x] Stamp new comment, wishlist, partnership and profile dates on the server; retain original profile dates on edits without backfilling history.
- [x] Twenty-four focused PostgreSQL/UI/catalog tests passed. Deployed policies and four triggers verified; browser confirms denied/authorized announcement saves with simulated responses. Six grouped selected issues marked fixed; no historical records or real accounts changed.

## Update titles directly from Browse
- [x] Start similarity searches for the clicked title in its pencil editor, show matches first and preserve explicit review/save.
- [x] Remove the old-title shortcut from the dashboard without deleting the batch page or existing data.
- [x] Build OK; 48 focused tests passed for automatic lookup, preservation and no-result/error fallback. Browser verifies the Browse pencil, reviewed suggestions, explicit save and reopening on desktop/mobile with simulated administrator and provider responses. No real catalog data was changed or live provider search exercised.

## Intelligent title registration
- [x] Add genres, people and many-to-many title relations with PIN-protected writes and preservation by default.
- [x] Implement own-key Gemini Flash genre suggestions and Wikidata/Commons/TVmaze searches; configure GEMINI_API_KEY and deploy all three protected functions.
- [x] Add reviewable genres/cast to the title editor and protected old-title batch review page, ten-item batches, progress, explicit confirmation and summary. Preserve old cast and synopsis.
- [x] Build OK; 198 regression tests and 3 source tests pass. Browser verifies desktop/mobile review and mock saves; deployed functions reject unauthenticated callers. Real administrator saves, private uploads and Gemini-key classification were not exercised. Public actor-photo buckets are blocked by workspace policy, so uploads stay private and use authenticated downloads; TVmaze photos without per-image licensing use silhouettes/manual upload.

## Two selected access revocation security alerts
- [x] Replace both manual email-revocation paths with a PIN-verified atomic operation, preserving Stripe's separate subscription scope.
- [x] Require a valid PIN for administrative private-attachment reads; preserve recipient access and denial-driven cache cleanup.
- [x] Build OK; 12 focused tests and 14 read-only database control/case checks passed. Browser confirms unsigned dashboard/reload gates and deployed revocation denial. No real account access was revoked or private attachment downloaded; update only the two selected findings.

## Animation & Anime title saving
- [x] Confirm the failed save and extend the catalog section/type checks without changing existing records or access rules.
- [x] Verify creation for Anime and Animation, category display and existing category compatibility: 27 focused tests, 14 live read-only constraint checks and browser creation/filter checks with mocked administrator/save responses passed. No real titles or account permissions changed.

## Five selected billing/comment security alerts
- [x] Escape literal emails in all seven webhook profile, purchase and referral matches; preserve case-insensitive legacy addresses.
- [x] Reject replies pointing to comments on another title before inbox notifications; keep historical comments/messages untouched.
- [x] Eleven focused tests and eleven read-only PostgreSQL cases passed; applied trigger verified and deployed webhook rejects invalid signatures. Mark only the four selected alerts fixed. No real payment or comment was submitted.
- [ ] Refund access handling awaits owner confirmation: revoke fully refunded subscription access only, preserving other valid entitlements and partial refunds.

## Two selected playback/deletion security alerts
- [x] Require active access for all four title/episode link readers, preserving public metadata and existing subscriptions.
- [x] Require current caller-scoped administrator role and PIN verification before elevated account-deletion operations; keep self-deletion unchanged.
- [x] Deploy account-deletion protection and pass 22 focused tests; live checks confirm four unconditional playback gates, denial without access and preserved title/episode links for an active supporter. No real account was deleted.
- [x] Build OK; browser verifies signed-out playback/admin gates and deployed deletion rejects invalid authentication. Mark only the two selected alerts fixed; five other active findings remain unchanged. Actual deletion with an administrator account was not exercised.

## Administrator PIN sign-in
- [x] Align verification with secure PIN configuration, removing an undocumented minimum without changing the saved secret, administrator roles or the disabled legacy verifier.
- [x] Deploy and pass 32 configured-PIN, wrong-PIN, identity and administrative-access tests; signed-out denial checked in browser. Real administrator entry with the private saved PIN remains untested.
- [x] Correct header-only caller validation to pass the bearer token explicitly, without weakening identity, role or PIN checks.
- [x] Deploy and pass 15 session/PIN/UI regressions; replace the exposed PIN through the secure form. Real administrator entry was not exercised: the available sandbox token has no session identifier and its account is not an administrator.

## Three selected security alerts
- [x] Recheck active access on subtitle owner reads and preserve the administrator PIN gate and historical requests.
- [x] Eight deployed-policy cases and twenty access/public-wishlist tests passed; mark subtitle access fixed and classify the approved public wishlist as not applicable. Leave the PIN alert active pending owner authorization; no real administrator PIN/session was tested.
- [x] Replace the source-seeded administrator PIN using the securely saved owner secret; deploy private verification, disable the legacy verifier and expire previous grants.
- [x] Verify deployed denial for anonymous tokens and missing authentication, signed-out admin/reload and frontend rejection. Focused tests pass; the owner's real account/PIN was not used.
- [x] Build OK, 26 focused tests passed and basic security recheck passed; mark only the selected PIN alert fixed.

## Administrative access protection
- [x] Require verified PIN on sensitive dashboard data and role management, preserving own-account reads.
- [x] Reject public reference clicks carrying identities, payment data, arbitrary metadata or forged timestamps.
- [x] Seventeen access regressions passed; signed-out /admin and reload checked in the browser, applied policies and build verified. The owner’s real account/PIN was not used.

## Selected supporter security alerts
- [x] Require verified admin PIN for pending supporter reads and verify the applied policy.
- [x] Restrict new comments/replies to active access and show only server-verified badges in full comments and previews.
- [x] Deduplicate public ranking by user and title without changing historical click records.
- [x] Four comment tests and the ranking SQL fixture passed; applied policies verified. No real administrator session or paid account was used.

## Recent Updates drag repair
- [x] Add reliable mouse/touch grips in the release editor and public admin cards without changing permissions; check shared ordering, automatic creation, editor mutations and polling.
- [x] Nine focused tests passed; running editor verified with mouse and real touch events, public admin card with mouse, using mocked releases/permissions. No real catalog order changed and the owner's admin session was not tested.

## Selected security fixes
- [x] Protect account deletion identity and revoke deleted accounts' attachment links in both deletion paths; five focused tests passed and both deployed handlers reject invalid sessions.
- [x] Require the server-verified admin PIN for cross-account profile reads; live policy verified, authenticated admin interaction was not tested.
- [x] Verify focused regressions and update only the four selected findings; intentionally public wishlist checked in the browser. No real account was deleted.

## Cancellation feedback survey
- [x] Add the requested English multi-select survey before cancellation portal access, preserving direct renewal.
- [x] Save responses and show their reasons in the existing admin cancellation activity.
- [x] Test validation, signed-in submission and the resulting portal step on desktop and mobile; ten focused tests passed and test events were removed.

## Wishlist admin removal
- [x] Separate admin queue removal from the public wishlist; seven focused tests passed. Live admin removal could not be exercised because the PIN was rejected.
- [x] Restore Willow from preserved notifications as added and hidden only from admin, without resending completion notifications.

## Unavailable series
- [x] Read landing, catalog, search, A–Z, Top 10, My List, Recent Updates, Continue Watching, player, copy/editor flows, notifications, administrative history and catalog functions; unify missing public filters and prevent archived-title copies. Twelve tests passed; old public links verified in browser. Non-admin paid playback was not tested.
- [x] Archive A vida pela frente without deleting episodes or history.
- [x] Block archived player links and exclude unavailable duplicate seasons and recommendations.
- [x] Verify old public player/title links in the browser and denial from all five episode link readers; five regression tests passed.

## Recent Updates release ordering
- [x] Review all feature writes/readers and prevent stale refreshes or overlapping edits from restoring older order; six focused tests passed, live admin checks remain unavailable.
- [x] Diagnose duplicate positions and align editor/public list ordering.
- [x] Make movement assign distinct positions and check save failures; append after highest position.
- [x] Verify tied-position movement and persisted ordering with four tests; live admin interaction remains unavailable with the current non-admin session.

## New seasons in Recent Updates
- [x] Sweep season reads in playback, title details, editors, copies, public Recent Updates and admin previews/analytics; preserve data and permissions.
- [x] Test shared paginated admin reads and existing editing/copying behavior; verify real season metadata in the browser.
- [x] Remove incomplete catalog loading from the title/episode picker and surface loading errors.
- [x] Verify selection/saving beyond the first 1,000 episodes in regression tests and read real Yellow Jackets S3/S4 through the signed-in browser; admin UI verification unavailable with the current non-admin session.

## Automatic Recent Updates
- [x] Automatically feature newly added movies and series without changing old entries.
- [x] Move title/episode selection from Admin to Recent Updates, admin-only.
- [x] Verify automatic inclusion and title/episode switching in the site.

## Episode edits and tab switching
- [x] Sweep other catalog entry points, editors, account screens, live updates and link database functions; preserve drafts in the details editor too.
- [x] Diagnose and fix episode link save errors without restoring old links.
- [x] Keep the current page and unsaved editor state stable when switching browser tabs.
- [x] Verify episode edits and tab switching with tests and the signed-in site.

- [x] Verify existing administrator recognition and remove dashboard loading from the PIN entry path on a fresh notebook session.

- [x] Keep admin entry on /admin and verify signed-out, sign-in and protected access states.

- [x] Fix admin entry on a fresh computer and verify the existing account.
- [x] Restore the Privacy policy page with owner-specific content and verify deep links.

- [x] Update only the requested home hero copy.
- [x] Add Supporter subtitle requests with duplicate prevention and owner/admin access.
- [x] Add the admin request tab and atomic completion notifications in the existing inbox.
- [x] Verify submission, completion, inbox delivery and access restrictions.

- [x] Add Manage subscription link in Profile.
- [x] Create a retention-first subscription management page.
- [x] Link the confirmed exit to the Stripe customer portal.
- [x] Update the cancellation FAQ with clear steps.
- [x] Simplify Support to subscription questions only.
- [x] Verify compilation and the complete flow on desktop and mobile.
- [x] Record each confirmed billing portal opening.
- [x] Show billing portal activity with user details in the admin panel.
- [x] Verify the tracking and admin list.
- [x] Store verified Stripe cancellation records without duplicates.
- [x] Link real cancellations to the matching user and revoke only the ended entitlement.
- [x] Distinguish Stripe-confirmed cancellations in the admin panel.
- [x] Deploy and test the updated Stripe webhook.
- [x] Remove lifetime plans from the admin, account labels, and backend rules.
- [x] Remove inactive historical lifetime entries and verify cancellation behavior.
- [x] Preserve active yearly access when another Stripe subscription is canceled.
- [x] Reactivate expired supporters from the admin toggle with a new monthly validity period.
- [x] Update DOMPurify beyond 3.4.12 and verify the lockfiles.
- [x] Update React Router DOM beyond 6.30.5 and React Router to 7.18.0 or later.
- [x] Scan production dependencies and verify the site build.

## Remove retired drama categories
- [x] Remove category mentions, sections and editor/wishlist options.
- [x] Remove their titles from the public catalog, including duplicate listings.
- [x] Verify remaining catalog and page rendering.

## Saved playback links
- [x] Check shared movie/episode editor and immediate player refresh.
- [x] Check catalog, title page, search, Top 10, Recent Updates, Continue Watching and A-Z navigation for stale URL storage.
- [x] Check database link readers and duplicate-mirroring triggers without changing access rules or historical records.
- [x] Prevent Exclusives copies from reporting success when episode links cannot be loaded.
- [x] Run focused tests and verify replacement/removal and duplicate playback through the signed-in UI.

## Recent Updates drag reordering
- [x] Allow dragging releases in the public Recent Updates row and in the editor list, like catalog titles.
- [x] Test drag reorder persistence in both places; verify in the signed-in browser and restore the previous order.

## Admin supporter total
- [x] Separate the active supporter total from profile pagination and prevent partial list replacement.
- [x] Test full profile loading, failure handling and the dashboard total.

## Dashboard timeout
- [x] Confirm live profile query timeouts and reproduce the zero-user screen.
- [x] Optimize profile read checks without removing role or PIN requirements.
- [x] Verify retry handling, complete loading and access checks.

## Selected security alerts
- [x] Protect deleted-account history and direct entitlement edits without breaking verified grants.
- [x] Replace attachment bearer URLs with authenticated downloads and test revocation.
- [x] Verify the public wishlist contract and update only the four selected findings.
