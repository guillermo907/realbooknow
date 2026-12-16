# Users, access and first-party usage measurements

## Status and boundaries

This implementation extends the existing `jazzbook_users` table. The existing Google authorization-code/PKCE flow creates or updates one account by verified Google **subject (`sub`)** on first sign-in; changing email/name does not create a second account. No Gmail inbox permissions, passwords or new OAuth scopes are requested. Existing libraries and catalog IDs are preserved.

User management and statistics are a separate **Users and usage** tab, visible only to the online master administrator. Each access edit saves independently of public site settings. Status, role and membership have labeled, theme-colored badges. Edit access opens explicit Free/Premium membership and Member/Administrator role choices, with descriptions; these are independent permissions and only save on Save access. It includes search, active/suspended filtering, 25-user pagination, account creation/last-login times, a per-user report and the latest 20 audited access edits.

The account owner remains configured through `master_admin_subject` / `master_admin_email` (or `JAZZBOOK_MASTER_ADMIN_SUBJECT` / `JAZZBOOK_MASTER_ADMIN_EMAIL` in shared configuration). The pre-existing single-admin fallback remains available. Multiple ambiguous configured administrators do not implicitly become owners. A master cannot be suspended, demoted or replaced through the user API. Granting the ordinary `admin` role never grants master status.

| Account | Private library | Publish/edit public site | Manage users / inspect usage |
| --- | --- | --- | --- |
| Guest | No | No | No |
| Active member, Free/Premium/Unlimited | Own library | No | No |
| Active administrator | Own library | Yes | No |
| Master administrator | Own library | Yes | Yes |
| Suspended account | Denied | Denied | Denied |

Suspension/revocation takes effect on the **next protected API request**, even from an existing PHP session. The client refreshes account status on focus and every 60 seconds, closes account sync on suspension, and removes revoked administrative UI. A suspended person can still sign out, inspect their account status and withdraw usage consent. Restoration offers a reload to restart cloud sync safely. Existing offline copies and publicly accessible charts cannot be revoked by a static website; this is account-service access control, not DRM.

Free/Premium/Unlimited are manual memberships recorded in the database. The current daily Insights policy and activation steps are documented in [insight-allowances.md](insight-allowances.md). Free defaults to one distinct song per UTC day; Premium has an editable allowance, Unlimited and the master have no limit. There is no billing or subscription expiry. Playback remains available after the Insights limit. Future premium server APIs must authorize current account access on every request rather than trusting browser state.

## Database and deployment

Do not apply these files to another application database. No production upload, SQL import, owner-role mutation or Google login was performed during implementation.

1. Back up the Jazzbook database in cPanel/phpMyAdmin.
2. In the existing **Jazzbook database**, import `server/sql/003_users_usage.sql`. Fresh installations import 001, then 002, then 003. The migration is additive/repeatable and advances schema metadata to 3. It does not rename, replace or delete `jazzbook_users` or libraries.
3. Upload the regenerated `jazzbook-hostgator-web.zip` into the Jazzbook document root using the existing HostGator procedure. PHP 8.2+, PDO MySQL and the existing private configuration remain required.
4. If more than one configured administrator exists, explicitly configure the master's stable Google subject (preferred), or verified owner email, in the private configuration. Never put credentials in public files or send them to the browser.
5. Sign in with the master account, open Administration → Users and usage. Verify a new test account appears after first Google login, then test suspension/restoration and ordinary-admin revocation using that disposable account. Check a currently open session as well as a fresh login. Confirm the owner is protected.
6. For retention, place `server/private/prune-usage.php` outside the public document root and configure a daily **cPanel Cron Job**. Example (adjust the PHP binary and the two absolute paths):

   ```sh
   /usr/local/bin/php /home/CPANEL/jazzbook-private/prune-usage.php --bootstrap=/home/CPANEL/jazzbook-site/api/bootstrap.php
   ```

   This removes usage sessions older than 90 days (their events cascade) and access audits older than 365 days. It never deletes users/libraries. **Retention requires this cron job; it is not automatically installed by uploading the ZIP.**

Before migration, existing login/library operations keep working against schema 2; the management API returns an explicit migration instruction. Do not reimport old migration 002 alone on an upgraded database: it resets the metadata version to 2; rerun 003 afterward. Migration rollback is not provided because deleting usage/access tables would discard grants and audit data. Restore the database backup if rollback is required.

## Stored data

| Table | Purpose |
| --- | --- |
| `jazzbook_users` | Existing Google subject, email, display name, creation and last-login times |
| `jazzbook_user_access` | Active/suspended status, member/admin role, Free/Pro plan, nullable usage consent, edit revision/actor |
| `jazzbook_usage_sessions` | Random per-page session ID, authenticated owner, server timestamps, cumulative active/visible-playback seconds, last sequence |
| `jazzbook_usage_events` | Random event ID, session/owner, allowlisted event kind and feature/campaign slug, server timestamp |
| `jazzbook_user_audit` | Master actor, target, previous/new access values, optional reason, server timestamp |

All database connections use UTC. The admin UI labels UTC timestamps explicitly. No chart titles, chords, personal playlists, search strings, URLs, IP addresses, user-agent strings, geographic coordinates or browser fingerprints are sent by the collector. Normal hosting access logs are outside this collector's control.

Usage statistics are **opt-in** for signed-in accounts: an unchosen preference sends no usage batch; the first account visit offers Allow/Not now, and Your account provides a changeable checkbox. Guests/offline users are not measured. Consent is server-checked under a database lock for every usage batch. Withdrawal stops new collection and clears the client queue; previously collected records remain until retention expires. Essential account registration and last-login records are independent of optional analytics.

## Metric definitions and limits

- **Active time:** visible, focused page with interaction within the last two minutes. Hidden/unfocused tabs contribute zero. Long timer/sleep gaps are bounded to 35 seconds per clock advance.
- **Visible playback time:** visible/focused page while the existing engine reports playing; idle listening can contribute playback time without active time. This does not modify or subscribe React renders to audio ticks.
- **Sessions:** random per-page IDs. Successful collection rotates after approximately 23 hours; it is not a deduplicated person/device count.
- **Events:** chart open, playback start, Insights open, mixer/settings/editor/share/import/search open. They count feature activity, not content. Views are best-effort and can be lost on a crash or blocked request.
- **Pro view:** at least 50% intersecting for one continuous second in a visible, focused document. Once per campaign/session in the collector. Intersection does not prove attention or that an overlay did not cover it.
- **Pro click/dismiss:** explicit annotated controls. A click can precede the one-second view threshold, so counts are not an inferred conversion rate.
- **Last 30 days:** sessions that started during the last 30 days and events received during the last 30 days. A session crossing midnight is attributed by session start, not split into calendar days. Reports are not a realtime concurrency monitor.

The client batches on a 30-second interval and flushes on page hide/visibility change with authenticated, CSRF-protected `fetch(..., {keepalive:true})`. No external analytics or paid service is used. In-flight writes are serialized; retries reuse batch sequence/event IDs. The server derives the user ID from the session, validates allowlisted fields, enforces monotonic counters, bounds reported time by server elapsed time, and rejects another account's session ID. Limits: 16 KB/20 events per batch, 100 sessions/user/day, 1,000 events/session, 2,000 events/user/day, 24-hour server session age. Rejected 4xx requests stop the collector; there is no infinite retry queue. The in-memory queue holds at most 100 events and is not persisted across logout or consent withdrawal.

These are self-reported educational/product analytics, **not billing-grade measurements, security audit timestamps or proof of ad attention**. Consent coverage is displayed so unmeasured visitors are not mistaken for non-users. Several tabs usually contribute only from the focused tab, but time is not globally deduplicated across devices.

## Pro promotion integration

No actual Pro promotion was present in the project during this implementation. No ad was invented or counted. The collector automatically discovers approved content annotated as below; a tested reusable `ProPromotion` wrapper provides the campaign attribute:

```jsx
<ProPromotion campaign="practice-pro-2026">
  {/* Approved real offer text */}
  <button data-pro-promotion-action="pro_click" onClick={openRealOffer}>Learn more</button>
  <button data-pro-promotion-action="pro_dismiss" onClick={hideOffer}>Close</button>
</ProPromotion>
```

Campaign IDs use lower-case letters, digits, `_` or `-`, at most 64 characters. Rendering a component does not emit an impression. No Gmail, campaign personalization or payment integration is implied.

## API

Existing `session` responses include current `status`, `role`, `plan`, `masterAdmin`, `managementAvailable`, `analyticsConsent` and `accessRevision`; no Google access token is stored in the browser.

| Action | Method | Authorization |
| --- | --- | --- |
| `admin-users` | GET | Master; optional `q`, `status`, `page`, or `userId` |
| `admin-users` | PUT | Master + CSRF; `userId`, current `revision`, `status`, `role`, `plan`, optional `reason` |
| `privacy` | PUT | Own signed-in account + CSRF; boolean `analyticsConsent`; suspended accounts can only decline |
| `usage` | POST | Active signed-in account + consent + CSRF; cumulative counters and allowlisted events |

Origin validation, same-origin credentials, JSON content type and prepared statements remain enforced. Stale edits return 409. The server does not accept role, plan, email, consent or user ID from telemetry payloads. Personal metrics are never included in the public catalog/site API. Offline cached identities have both administrative flags stripped and cannot authorize management requests.

## Verification

- JavaScript tests cover consent gating/UI, owner-only controls, protected master, filters, explicit access writes/revision/CSRF, all four interface languages, foreground/idle/sleep timing, bounded queue/retries, per-session view deduplication, one-second promotion viewability, cancellation on hide/removal, and network/revocation handling.
- PHP integration exercises real transactions with SQLite and a small, explicitly identified MySQL dialect adapter: stable-subject registration and email changes, existing-session role revocation, stale-edit rollback, protected master, invalid field rejection, pagination/search escaping, audit retrieval, consent, suspension surviving login, restoration, session ownership, idempotency and server time caps. Separate real-bootstrap tests cover unauthenticated endpoints, CSRF and foreign-origin rejection.
- **Native MySQL was not validated here.** The installed Homebrew MySQL 26.7 executable crashed during initialization (`SIGSEGV` in its lock/delegate initialization) before a test instance started. SQLite tests do not certify InnoDB locking, MySQL-specific DDL or hosting behavior. Run the staging checks above on actual MySQL/MariaDB before public rollout.
- Local verification completed: **345 JavaScript tests passed**, the PHP transaction harness passed **60 assertions**, PHP syntax checks passed, the production static-export build passed, and **5 HostGator packaging checks passed**.
- The Spanish administration panel was visually reviewed in desktop Chrome with synthetic account/usage data and the real component/styles. Interactive management and consent were exercised by the React tests. This was not a live authenticated master session; physical phone/tablet/foldable and screen-reader verification remain unavailable.
- No production database, real user permissions or live Google credentials were changed. The updated web/setup archives and standalone migration are in `release/`; uploading/importing them is a separate hosting activation step.

## Primary references reviewed

- Google Identity, *OpenID Connect*, subject identity, verified email, userinfo and authentication/account registration: https://developers.google.com/identity/openid-connect/openid-connect
- MDN, *Timing element visibility with Intersection Observer*, especially the independent visibility-state check: https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API/Timing_element_visibility
- MDN, *Document: visibilitychange*, page-hide lifecycle and best-effort analytics delivery: https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event
- Local Next.js 16.3.5 authentication/static-export documentation was reviewed; the existing PHP backend remains the authorization boundary for this static export.
