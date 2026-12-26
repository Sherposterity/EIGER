# Routing

The site uses real path URLs (`https://eiger014.com/giveaway`) through
react-router's `BrowserRouter`. Until September 2026 it used `HashRouter`
(`https://eiger014.com/#/giveaway`). Every old `#/` link still works: it is
rewritten on load, with its query string kept exactly.

## Routes

Listed in `src/lib/routes.js` and rendered in `src/App.jsx` (pages are lazy
loaded as before):

| Path | Page |
| --- | --- |
| `/` | Home. `?section=<id>` scrolls to that section after load (unchanged). |
| `/mission` | MissionPage |
| `/about` | AboutPage |
| `/pricing` | PricingPage. Static; plans and the compare table come from `src/data/plans.json` |
| `/giveaway` | GiveawayPage. Reads `?ref=`, `?entry=`, `?unsubscribed=` |
| `/giveaway/rules` | GiveawayRulesPage. Reads `?ref=` |
| `/kickstarter`, `/request` | KickstarterPage (copy pending; button disabled until `kickstarter` is set in `src/data/store-links.json`) |
| anything else | NotFound (placeholder copy, to be replaced by the founder) |

Matching is case insensitive and ignores a trailing slash (react-router default).

### MISSION_REDIRECT flag

`src/lib/routes.js` exports `MISSION_REDIRECT = false`. The Mission and About
pages are being merged; until the merge lands both render. Flip the flag to
`true` and `/mission` redirects to `/about` (replace, query kept). Also drop
`/mission` from `public/sitemap.xml` at that point.

## Emergency contact page (outside the app)

`/contact-confirm` is a second Vite entry (`contact-confirm/index.html`, wired
in `vite.config.js`), built to `dist/contact-confirm/index.html`. It is plain
HTML plus `src/contact/main.js`: no React, no app shell, no tracking, because
its links carry a one-time token. The check-in timer emails (hike edge function
`check-in-notify`, migration 172) link to it in three forms:

| Link | Button | rpc (anon, `{ p_token }`) |
| --- | --- | --- |
| `?token=<hex>` | Confirm / Decline | `confirm_emergency_contact` / `decline_emergency_contact` |
| `?token=<hex>&action=decline` | same, Decline first | same |
| `?action=stop&token=<hex>` | Stop being an emergency contact | `withdraw_emergency_contact` |

On load the page makes one read-only call, `preview_emergency_contact_token`
(names the climber, answers expired or used links before any button; falls
back to unnamed copy if it fails or is rate limited). Every action waits for a
click, so a mail scanner that opens the link changes nothing. The page strips the token from
the address bar once read. Logic and copy: `src/lib/contactConsent.js`, tested
in `tests/contactConsent.test.js`.

## How a URL reaches the app

GitHub Pages only has real files for `/` (`index.html`) and the static pages
(`/privacy.html` and so on). For any other path it serves `public/404.html`
with HTTP status 404.

1. **404.html hand-off.** Its inline script redirects (with
   `location.replace`, so no extra history entry) to `/` with the original
   path and query encoded in the query string, using the spa-github-pages
   encoding:

   ```
   /giveaway?ref=abc&utm=1   ->   /?/giveaway&ref=abc~and~utm=1
   ```

   The path follows `?/`; the original query follows the first `&`; any `&`
   inside the path or query is written as `~and~`. A trailing `#anchor` is
   carried along. Paths whose last segment contains a dot (`/old.html`,
   `/videos/x.mp4`) are treated as missing files: no redirect, the static
   "That page does not exist" text is shown. The page stays `noindex`, and the
   static text is also what a visitor without JavaScript sees.

2. **Startup rewrite.** `src/main.jsx` calls `applyHashRedirect()` from
   `src/lib/hashRedirect.js` before rendering. It runs the pure function
   `resolveHashUrl({ pathname, search, hash })` and, when that returns a URL,
   applies it with `history.replaceState` (no reload). Then the router reads
   the clean URL.

## resolveHashUrl rules

Returns the replacement URL, or `null` when nothing should change.

1. A query starting with `?/` is the 404 hand-off: decode it back to
   `path?query` (undoing `~and~`), keep any `#anchor`.
2. A hash starting with `#/` is a legacy hash route: `#/path?query` becomes
   `/path?query`. The query is copied byte for byte (no decoding or
   re-encoding), so `?entry=`, `?ref=`, `?unsubscribed=`, `?section=` arrive
   unchanged.
   - A query before the hash is merged after the hash's own query:
     `/?ref=abc#/giveaway` becomes `/giveaway?ref=abc`;
     `/?utm=1#/giveaway?ref=abc` becomes `/giveaway?ref=abc&utm=1` (the hash
     query comes first, so it wins if a name appears twice).
   - Repeated slashes collapse and a trailing slash is dropped:
     `#/mission/` becomes `/mission`, `#//` becomes `/`.
   - `#/` and `#/?` become `/`; `#/?ref=abc` becomes `/?ref=abc`.
   - The pathname before the hash is ignored (the old site only ever had `/`).
   - Unknown hash paths are passed through (`#/unknown?x=1` becomes
     `/unknown?x=1`) and show NotFound.
3. Anything else, including plain in-page anchors (`#platforms`,
   `#waitlist`), returns `null`.

## Links inside the app

All internal links are react-router `<Link to="/path">` values, which now
produce path URLs. Changed in this migration:

- `src/lib/giveaway.js` `referralLink()` now builds
  `https://eiger014.com/giveaway?ref=CODE` (was `/#/giveaway?ref=CODE`).
- `src/pages/GiveawayPage.jsx` review mode links now `<Link>` to
  `/giveaway?entry=...` (were `<a href="/#/giveaway?entry=...">`).

Pages read query parameters from the router location
(`new URLSearchParams(useLocation().search)`), which works the same under
both routers. Parameter names and values are unchanged.

## Email links sent by the giveaway edge function

The function (`supabase/functions/giveaway/index.ts`, not changed by this
migration) still emits hash URLs. They keep working through rule 2 above, so
there is no deadline to change them; switching them to path URLs saves one
client side rewrite and is a founder decision:

- line 99: ``const dashboardLink = (magic: string) => `${SITE_URL}/#/giveaway?entry=${magic}`;``
  (activation and dashboard link in every entry email)
- line 124: `Official rules: ${SITE_URL}/#/giveaway/rules` (email footer text)
- line 203: ``Response.redirect(`${SITE_URL}/#/giveaway?unsubscribed=1`, 303)``
  (after a browser unsubscribe form post)

`SITE_URL` is `GIVEAWAY_SITE_URL`, default `https://eiger014.com` (line 36;
also in `supabase/GIVEAWAY_RUNBOOK.md` line 13). The unsubscribe link itself
points at the function URL, not the site, so it is unaffected.

## SEO caveat

Because Pages answers `/about`, `/mission`, `/giveaway` and `/giveaway/rules`
with status 404 before the hand-off, crawlers may treat the sitemap entries
as missing. The fix is a build step that copies `dist/index.html` to
`dist/about/index.html` (and the other routes) so Pages serves them with 200;
that needs a change to `vite.config.js`, `package.json` or the workflow and is
left for a follow-up.

## Tests

Unit tests: `node --test tests/*.test.js` (Node's built-in runner, no extra
dependency). They cover `resolveHashUrl`, `applyHashRedirect`, and a round
trip that runs the real `public/404.html` script against a fake location and
decodes the result.

Manual matrix (headless Chrome over the DevTools protocol, 2026-09-25). Run
against (a) a local static server that mimics Pages (real files, else
`404.html` with status 404) serving a production build with
`VITE_GIVEAWAY_BACKEND=local`, and (b) `npm run dev`. Both gave the same
results. No giveaway or waitlist form was submitted.

| Loaded URL | Landed on | Result |
| --- | --- | --- |
| `/about` | `/about` | About page |
| `/mission` | `/mission` | Mission page |
| `/giveaway/rules` | `/giveaway/rules` | Rules page |
| `/giveaway?ref=test123` | `/giveaway?ref=test123` | Referral notice shown |
| `/giveaway/rules?ref=test123` | `/giveaway/rules?ref=test123` | Rules page |
| `/#/giveaway?ref=test123` | `/giveaway?ref=test123` | Referral notice shown |
| `/?ref=test123#/giveaway` | `/giveaway?ref=test123` | Referral notice shown |
| `/#/giveaway/rules?ref=x` | `/giveaway/rules?ref=x` | Rules page |
| `/#/giveaway?unsubscribed=1` | `/giveaway?unsubscribed=1` | Unsubscribed notice shown |
| `/giveaway?unsubscribed=1` | `/giveaway?unsubscribed=1` | Unsubscribed notice shown |
| `/#/giveaway?entry=abc123` | `/giveaway?entry=abc123` | Token read (fake token rejected by the local backend, as expected) |
| `/#/mission/` | `/mission` | Mission page |
| `/#/` | `/` | Home |
| `/#platforms` | `/#platforms` | Home, anchor untouched |
| `/?section=platforms` | `/?section=platforms` | Home, scrolled to Platforms |
| `/#/unknown/path?x=1` | `/unknown/path?x=1` | NotFound |
| `/nope/deeper?x=1` | `/nope/deeper?x=1` | NotFound (through 404.html) |
| `/Giveaway/?ref=AbC` | `/Giveaway?ref=AbC` | Giveaway page (case insensitive) |
| `/giveaway?ref=test123`, click Official rules, back, forward | `/giveaway/rules?ref=test123`, `/giveaway?ref=test123`, `/giveaway/rules?ref=test123` | Correct page each step |
| `/about`, click the Get the app link | `/?section=platforms` | Home, scrolled to Platforms |

Not verified: the real GitHub Pages host (only a local imitation), and
whether a direct load of `/#platforms` scrolls to the section (the anchor is
kept but the section renders after the browser's own anchor jump).

## Update 2026-09-25 (assembly)
- `/mission` now redirects to `/about` (`MISSION_REDIRECT = true`); `/mission` removed from the sitemap.
- New route `/verification` (Verification process page), in `routes.js`, `copy-routes.mjs` and the sitemap.
- Old in-page anchors `#platforms` and `#waitlist` map to `#get-the-app` and `#updates`.
- The edge function still emits `#/giveaway` links; they keep working through the hash redirect. Switching them is a separate change.

## Update 2026-09-29 (reviewer portal)
- New routes under `/review` (layout `src/pages/review/ReviewShell.jsx`): `/review` (email code sign in + board), `/review/m/:trailId` (review one mountain), `/review/admin` (admins only), `/review/apply` (public application form).
- All `/review` routes add `<meta name="robots" content="noindex">` while mounted. They are deliberately NOT in `copy-routes.mjs` or the sitemap and are not linked from the nav or footer; they load through the 404.html hand-off. The only public link is the Verification page's "Open the application" button (`verifier_form` in `src/data/apply-links.json` = `/review/apply`, opened in the same tab).
- Slot and season logic is pure and tested: `src/lib/reviewSlots.js`, `tests/reviewSlots.test.js`.

## Update 2026-09-30 (mountain gear pages)
- REMOVED 2026-09-30 by Rishav's decision: `/mountains` and `/mountains/*` now redirect to `/` (`REMOVED_REDIRECTS` in `routes.js`, `<Navigate to="/" replace />` in `App.jsx`, reached on GitHub Pages through the 404.html hand-off; `tests/removedRoutes.test.js`). `/disclosure` and the per-route heads in `src/lib/routeHeads.js` stay. The entries below are history.
- New routes `/mountains` (index with search and filters), `/mountains/:slug` (one gear list per app mountain) and `/disclosure` (product link disclosure), in `routes.js` and `App.jsx`.
- `scripts/copy-routes.mjs` writes a prerendered folder for `/mountains`, `/disclosure` and every slug in `src/data/mountains/index.json`, each with its own `<title>`, meta description, canonical URL and share tags in the static HTML (`htmlWithHead` in `src/lib/mountains.js`). It also appends every `/mountains/<slug>` URL to `dist/sitemap.xml`; `public/sitemap.xml` lists only `/mountains` and `/disclosure` by hand.
- Data: `python scripts/export-mountain-gear.py` (read only) rewrites `src/data/mountains/`. Each mountain's JSON is its own lazy chunk (`import.meta.glob`). Unknown slugs show an in-page "not in EIGER yet" message.
- Every prerendered folder (static routes too) now carries its own title, description, canonical and share tags; the table is `src/lib/routeHeads.js`, used by `copy-routes.mjs` and by each page through `usePageHead`. `/mission` (redirect) points its canonical at `/about`. `tests/routeHeads.test.js` checks the generated HTML and, when `dist/` exists, the built folders.

## Update 2026-12-26 (product review)
- New route `/review/products` (`src/pages/review/ReviewProducts.jsx`): approved reviewers answer one question per product. Reached from a card on the reviewer board; results are the "Products" tab in `/review/admin`. Needs hike migrations 217 and 218. Until they are live the card is hidden and the tab says so.
