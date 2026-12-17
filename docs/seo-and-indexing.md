# SEO implementation and Google indexing handover

## Implemented

- The app's existing `/`, `/en/`, `/es/`, `/fr/` and `/de/` URLs and song/query/hash handling remain available. Initial HTML contains a useful, localized introduction instead of only a loading message. The studio still opens automatically for everyone; there is no user-agent-specific content or bot-only rendering.
- Persistent public `/about/`, `/es/about/`, `/fr/about/` and `/de/about/` pages contain original feature explanations, an original ii–V–I practice example, honest Insights/account limitations, compatibility information and ordinary crawlable links back into the app. They do not load the practice audio engine. `/en/` and `/en/about/` remain supported aliases with English canonical URLs at `/` and `/about/`.
- Root route layouts produce the correct initial `<html lang>` for all supported languages, without client-only language correction. Existing language preferences/picker remain supported. Full reloads between public document roots are intentional and do not change shared-chart URLs.
- Each localized overview page has a descriptive localized title/description, one H1, semantic sections, a self-canonical, reciprocal `hreflang` links including `x-default`, Open Graph and Twitter metadata using the real Jazzbook icon. Client language changes update title/description/canonical/social metadata; the old generic `document.title = Jazzbook` override has been removed.
- `sitemap.xml` contains the fifteen localized overview and legal pages, the Autumn Leaves practice guide, and every visible public chart. On HostGator the Apache rules send the sitemap, song URLs and legacy song queries to `song.php`. PHP combines the seed and database charts and applies the same hidden list used by search. The static sitemap is a seed snapshot. Deploy the root `.htaccess`, PHP files and the exported `song-template` together. A static-only host cannot serve these dynamic routes.
- The public directory at `/charts/` links to every visible global chart in pages of 100. Its HTML and the live sitemap read the same catalog on request. Publishing global charts makes them available in both places. Updating a public playlist to use existing charts keeps those chart URLs in place. Hiding a global chart removes its link and sitemap entry and makes its public URL return 404.
- Chart search titles, descriptions and visible chart headings use readable song names. The chart URL stays stable when a title is edited. The exported chart shell includes the composer, concert key, style and chord progression before JavaScript runs.
- The interactive chart lives at `/songs/autumn-leaves`. The English guide at `/learn/autumn-leaves-chords/` includes the opening changes and practice exercises in the exported HTML. The guide links to the chart and has its own canonical URL.
- Commit `public/data/song-slugs.json` after importing new seed charts. Keep old assignments when updating titles. Database charts retain their first slug in their payload on edits. The sitemap excludes query-string songs, private libraries, users/admin/account APIs and duplicate English aliases. No fabricated `lastmod`, ratings, reviews, prices or testimonials are generated. `robots.txt` allows required public content and JavaScript resources and points to that sitemap.
- Truthful WebSite/AboutPage JSON-LD describes the visible content. It is semantic markup, not a claim of eligibility for ratings, FAQ or software-product rich results. No paid feature content is exposed for crawlers.
- The PHP API sends `X-Robots-Tag: noindex, nofollow`. Authentication/authorization and CSRF remain enforced independently of SEO. Robots rules do not block API/resource requests needed to render the client; robots.txt is not an access-control mechanism.
- Exported 404 HTML is distinct, has `noindex`, and the HostGator package uses `ErrorDocument 404` to preserve missing-page behavior. There is still no SPA catch-all that would turn missing pages into HTTP 200 studio pages.
- Public page typography is responsive, keyboard-focusable and uses the existing theme. Viewport zoom is not disabled. No analytics, tracking service, advertising, dependency or runtime SEO service was added.

The studio is still a client application; its intro is initial/loading HTML, while the public About pages remain persistent crawlable content after rendering. We do not pretend the entire authenticated app is server-rendered, or manufacture thousands of song landing pages. Search Console's rendered-page test should verify the live result after deployment.

## Build configuration

The default canonical origin is `https://jazzcoda.com`. For another deployment, set `NEXT_PUBLIC_SITE_URL` to its **HTTPS origin only**, without a subdirectory, query or fragment. Use the existing `NEXT_PUBLIC_BASE_PATH` for an optional subdirectory. Both must be supplied consistently during build and packaging. Rebuild before changing production hosts; never deploy pages whose canonicals point to an unrelated site. `robots.txt` must be reachable at the host root for Google to use it; if the app is installed under a subdirectory, merge its sitemap reference into the host's real root robots.txt rather than overwriting another site's rules.

An optional `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` build variable adds Google's public verification token to page metadata. This is the verification **content token**, not a password, API key or OAuth secret. No token has been invented or configured. Domain-property DNS verification can be used instead, with no code change.

Build with the existing `npm run build`, then `python3 scripts/package-hostgator.py`. The web ZIP includes the public pages, sitemap, robots, icons and Apache rules; the setup ZIP includes this guide. No SQL migration is needed for these SEO/chart updates. Deploy only to the Jazzbook document root and preserve the private configuration.

## Required hosting and Search Console verification

These are live-service checks; local build tests cannot replace them. No public upload, Search Console property creation, DNS change or indexing request was performed.

1. Upload the regenerated web ZIP using the existing rollout procedure. Check `/`, `/es/`, `/fr/`, `/de/`, `/about/`, `/robots.txt`, `/sitemap.xml`, the OG icon and `_next` assets return HTTP 200 over HTTPS without requiring login. Check a genuinely missing path returns HTTP 404, not 200. The static-preview server does not certify Apache behavior.
2. Earlier automated public requests to the homepage, robots and sitemap received **HTTP 406**. That may be a HostGator/CDN security rule affecting the requester, and does **not** establish that Googlebot is blocked. Use Search Console → URL Inspection → **Test live URL** to check actual Google access. If Google also gets 406, ask HostGator to identify the precise WAF/ModSecurity rule from logs and make a narrowly scoped correction. Do not disable security globally or whitelist a caller solely because it claims a Googlebot user agent. No hosting security setting has been weakened by this implementation.
3. In Google Search Console, verify the URL-prefix property `https://jazzcoda.com/` (or the verified parent-domain property). Use Google's supplied DNS TXT record or HTML verification token. Keep the verification in place.
4. Submit `https://jazzcoda.com/sitemap.xml`. Inspect `/charts/`, a recently published chart, `/songs/autumn-leaves` and `/learn/autumn-leaves-chords/`. Check HTTP access, rendered HTML, selected canonical and mobile layout. Request indexing once the live pages are correct.
5. Monitor **Page indexing**, **Performance**, **Core Web Vitals**, **HTTPS**, **Security issues** and **Manual actions**. Check PageSpeed Insights/Lighthouse on the real deployment, especially mobile LCP/INP/CLS. No field performance scores or Core Web Vitals pass are claimed from local tests. Instrument/audio loading and a large real catalog require real-device measurement.
6. Link to Jazzbook from your public musician website using descriptive text. Add useful original educational content when there is something substantive to teach. Do not buy links, stuff keywords, copy textbook/song content into mass-generated pages, create fake reviews or promise search rankings.

Indexing, rich results and rankings are Google's decisions and are not guaranteed. Ongoing availability, content quality, links and measured page experience matter after deployment; there is no universal “100% SEO” score.

## Chart layout included with this change

Roomy bottom-placement viewports retain the previous compact spacing and fitted paper budget. Only when the measured rail/player leave insufficient vertical room does the sheet get an independent visible-height budget and the remaining controls flow below in the same score area; no new nested vertical scroll panels or separators are introduced. Left/right/foldable placements keep their existing sizing rules. Dots and shared-key/progression lines now live in a local absolute overlay inside the transformed paper canvas, outside measure buttons. Dedicated native-coordinate lanes and duplicate/overlap trimming avoid labels drifting onto chord glyphs during scroll/scale. Popup cards remain viewport-positioned and retain direct chord/dot access and focus behavior.

## Actual checks and limitations

- Production static export, JS regressions and exported-HTML tests check localized visible content, canonical/hreflang consistency, sitemap structure, JSON-LD, OG assets and noindex error pages. Archive tests check deployable assets and dependencies.
- Local Chrome review used the real exported UI and a temporary synthetic account/API fixture: Spanish About content, existing song-link loading, a dense 32-bar chart, direct chord-to-card access, fitted whole sheet, separate annotation lanes, and the continuous scroll to the rail/key/tools/player were checked. The fixture did not use real Google credentials, grant production privileges or modify hosting. It was stopped after review.
- No physical phone/tablet/Safari session, actual Googlebot fetch, live Apache 404/WAF adjustment, Search Console verification, indexing confirmation or production Core Web Vitals measurement was available. Test-generated content/authentication is not evidence of production access or musical expert review.

## Official sources reviewed

- Google Search technical requirements: https://developers.google.com/search/docs/essentials/technical
- Google SEO Starter Guide: https://developers.google.com/search/docs/fundamentals/seo-starter-guide
- JavaScript SEO: https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics
- Canonical URLs: https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- Localized versions/hreflang: https://developers.google.com/search/docs/specialty/international/localized-versions
- Requesting indexing: https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl
- Installed Next.js documentation: metadata, sitemap, robots, static export, root layouts and global not-found conventions in `node_modules/next/dist/docs/`.
