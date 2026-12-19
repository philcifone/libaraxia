# Showcase site spec (ROADMAP 16.2)

Status: **draft, 2026-12-03.** The site was mocked up before this spec was written (2026-12-02 and 12-03). So this spec records what the mock settled, what Phil has decided since, and what's still open. The open questions are in section 10.

The site lives in this repo, in `site/` (Astro 7), and builds from the app's own files (section 5). It was mocked up in a separate folder, `~/coding/libaraxia-site`, and moved in on 2026-12-03.

## 1. Purpose and audience

- **Portfolio first.** A visitor sees what Libaraxia is and how it looks without an account, and can try a catalog that behaves like the app.
- **Then self-hosters.** Someone who wants to run their own copy finds true, current setup and usage docs. This widens Phase 16 from "portfolio only" to "others may self-host" (ROADMAP 16.2, 2026-11-20). The docs must therefore stay true, which is why they have one source (section 5).
- **Not:** a product site, a sign-up, or a support channel. No tracking, no analytics, no cookies, no third-party requests.

## 2. Decisions so far

| Date | Decision | By |
|---|---|---|
| 2026-12-02 | Astro. | Phil |
| 2026-12-03 | **In this repo, in `site/`** (reversing 2026-12-02's separate repo). The site is built out of the app's files (stylesheet, scripts, fonts, guide, changelog), so in one repo the same commit changes both, with no copies to sync. The cost that argued for a separate repo, a prod deploy on every site edit, is handled in `deploy.sh`: a `site/`-only push fast-forwards prod without a restart (`tests/test_deploy.py`). | Phil, Claude's recommendation |
| 2026-12-02 | **Look: the app's own stylesheet.** The built `output.css`, fonts, `common.js` and `cyberpunk.js` (read from `static/` since 2026-12-03; copied by a sync script before). Pages use the app's markup and class names, so the site matches the app exactly and keeps matching. | Phil |
| 2026-12-02 | **Layout:** the Library Catalog heading (books on its ledge), the catalog cabinet with three drawers (Story, Docs, Notes), and a bookcase of sample items. | Phil |
| 2026-12-02 | **Sample items** open the app's item page (heading, catalog card, library card, 3D), with sample data. Chips press but nothing is saved. | Phil |
| 2026-12-03 | 15 samples: 9 books, 3 VHS, 2 LPs, 1 CD, mixed on one shelf in a fixed order. Each format has a 3D placeholder; Phil's photos replace placeholders face by face (`public/items/<slug>/`). | Phil |
| 2026-12-03 | **Appearance:** every style, accent and font, plus light and dark mode, chosen with the app's sidebar cyclers (Lucide icons) in a box under the top bar. The cyclers sit in brass label holders in Shelf, centred at every width. | Phil |
| 2026-12-03 | **The appearance box opens from the top bar** (under the drawers it was jarring): a sliders button at the top bar's right (the app's own toggle for its cycler row) eases the page down and shows the cyclers in a small cabinet of their own; closed by default, open or closed lasts the tab's session. | Phil |
| 2026-12-03 | Appearance lasts for the tab's session: refreshes and other pages keep it, and a closed tab forgets it (`sessionStorage`). | Phil |
| 2026-12-03 | The Style cycler steps to Cyberpunk, unlike the app's sidebar, because the site has no Appearance page to find it in. Its boot screen plays once when it comes up. | Claude, Phil to confirm |
| 2026-12-03 | No header button; the top bar is the name only. | Phil |
| 2026-12-03 | **Samples are the feature tour;** no separate tour page. | Phil |
| 2026-12-03 | No search on the sample shelf for now: too few items for it to mean anything. | Phil |
| 2026-12-03 | **No separate timeline.** Story may serve as one once Phil's text is written. The changelog goes in Docs. | Phil |
| 2026-12-03 | **Docs holds the project:** what it is, hosting it, using it, friends and households, how it's built, the changelog. Docs come from this repo (section 5). | Phil |
| 2026-12-03 | Docs reuse the app's paper: guide pages are indexed on **catalog cards** and the changelog is stamped on **library cards** (section 6). | Phil's direction, Claude's layout |
| 2026-12-03 | A **social card** (Open Graph image) for shared links, and a **404 page** in the style. | Phil |
| 2026-12-03 | **The address is `libaraxia.com`** (in use for something else today; Phil will move it). A root domain, so the site's root-relative URLs need no `base`. | Phil |
| 2026-12-03 | **Docs cards laid out for reading**, not as a main entry: the card's heading word in bold above the rule, the sections as a list of links, the whole card a link on the index. | Phil |
| 2026-12-03 | The house icon beside "Library Catalog" stays as a picture, not a button: in the app it switches Mine / Household, here a link could only go home, which the top bar's name already does. | Phil |

## 3. Pages

| URL | What | Source |
|---|---|---|
| `/` | Heading, cabinet, the bookcase of samples (the appearance box is on every page, under the top bar) | `src/data/items.ts` |
| `/books/<slug>/`, `/movies/<slug>/`, `/music/<slug>/` | A sample's item page | the same |
| `/story/` | Phil's story, lorem ipsum until written | `src/pages/story.astro` |
| `/docs/` | The card catalog: one catalog card per guide page, plus the changelog's | `docs/guide/` here |
| `/docs/<page>/` | One guide page | `docs/guide/<page>.md` here |
| `/docs/changelog/` | The changelog on library cards, one per year | `CHANGELOG.md` here |
| `/notes/` | Placeholder; contents open (section 10) | `src/pages/notes.astro` |
| `/404.html` | Not found, in the style | `src/pages/404.astro` |
| `/social-card/` | The page the social card image is shot from; not linked, `noindex` | `src/pages/social-card.astro` |

## 4. Sample items

- One entry per item in `src/data/items.ts`, which holds the type and format, facts, status, history, review and collections. The list's order is the shelf's order.
- The wording per type follows `media.media_labels()` ("Viewing Info", "directed by", Watched / Want to Watch). Catalog cards follow `utils/catalog_card.py` (CART, LP and CD classes, cutters, physical descriptions). If either changes in the app, change `src/lib/items.ts` too.
- 3D placeholders are drawn SVGs per face. A photo in `public/items/<slug>/` (`front`, `back`, `spine`, `side`) replaces its face, and the proportions come from the photos as in the app.
- Data rule (as in 16.1): sample data only, never anything from a real user.

## 5. Docs: one source

The guide and changelog are written **here**, in this repo, where they're next to the code they describe and readable on GitHub:

```
docs/guide/about.md          About Libaraxia: what it does, what it isn't
docs/guide/hosting.md        Hosting your own: install, configure, run, HTTPS, backups, upgrades
docs/guide/lookups.md        Lookups and integrations: book sources, TMDb, Discogs, values, Audiobookshelf, email
docs/guide/using.md          Using it: adding, tracking, collections, wishlist, Do I Have This?, bulk edit, imports, lending
docs/guide/sharing.md        Friends and households: who sees what
docs/guide/built.md          How it's built: stack, data, security, tests, deploys
CHANGELOG.md                 What changed, dated
```

- **Read where they are.** The site's guide loader reads `docs/guide/*.md` and `docs.ts` reads `CHANGELOG.md`, from this repo, at build time and on every dev-server reload. Nothing is copied. Links are rewritten as they're read (`site/src/lib/repo.mjs`):
  - links between guide pages (`hosting.md#backups`) become site URLs (`/docs/hosting/#backups`);
  - links to other files in this repo (`../../deploy/README.md`) become GitHub links.
- **No front matter** in the guide files, so they read cleanly on GitHub. The site takes each page's title from its `#` heading and its summary from its first paragraph. Its sections, which become the catalog card's tracings, come from its `##` headings. The page order is set in the site (`src/lib/docs.ts`).
- **README.** Once the guide is agreed, 16.1 trims the README's install section to a pointer into `docs/guide/hosting.md`, so there's one install guide.
- **Keeping them true:** a change to setup, env vars, access rules or a user-visible feature updates its guide page in the same commit. CLAUDE.md gets a line saying so when the guide is approved.
- **Changelog format**, so GitHub and the site both read it:

  ```
  ## 2026
  - **2026-11-19** Lend an item: who has it, since when, and back again.
  ```

  One `##` per year, and one line per entry: a bold ISO date, then a sentence. Newest first. It's written for users, not developers: what you can now do, not how it was built.

## 6. The look of Docs

Everything reuses the app's paper and its classes, the way the item page does.

- **`/docs/` is a card catalog.** Each guide page gets a catalog card on the app's card stock (`.catalog-card.entry-card`: the margin, the red rules, the hole), laid out for reading rather than as a library's main entry (Phil, 2026-12-03):
  - call number `DOC` over a three-letter cutter (HOS, USI, SHA...), bold in the margin;
  - above the red rule, what the card is, bold and larger ("About", "Hosting"; set in `site/src/lib/docs.ts`), not "Libaraxia.";
  - the summary as a sentence, then the length ("N sections · about M min. read");
  - the page's sections, a numbered list, each a link to its heading;
  - the accession number is the page's place in the order.
  Anywhere else on the card opens the page (the heading's link is stretched over the card; the section links sit above it).
  The changelog's card is last, with call number `LOG`.
- **A guide page** keeps the reading card from the mock, with:
  - the crumbs (Docs / page);
  - its catalog card on top, whose section list is its table of contents;
  - Previous and Next at the foot;
  - tables, code and notes styled from the app's tokens.
  Long text stays in the body font: typing a whole page in Courier would be tiring to read.
- **The changelog** is one library card per year (the Friends page's card, with its pocket). It has a Date column of violet stamps and the entry beside each stamp, wrapping onto the ruled lines, with the year as the card's title.
- **Other styles:** catalog cards and library cards only exist in Shelf. Elsewhere the same content renders as the app's ordinary cards and a dated list, as the item page does with its facts badge.
- **404:** the bookcase heading and cabinet, then a catalog card for the missing page: "The page you asked for isn't on the shelf". It ends with a link back to the catalog.
- **Social card:** 1200 x 630, the Shelf style in light mode: the name, one line ("A self-hosted library catalog for books, movies and music") and a shelf of samples. It's shot from `/social-card/` by a script, committed as `public/social-card.png`, and named in `og:image` / `twitter:image` on every page.

## 7. Technical rules

- Static output only (`astro build` → `dist/`). The only client scripts are the app's `common.js` and `cyberpunk.js` plus the site's `appearance.js` and `site.js`.
- No CDNs, no external fonts, no analytics.
- Inline scripts are allowed (the CSP rule is the app's, not the site's), but the site follows the app's habit anyway: behaviour through `data-click` and `registerActions`.
- Budget: a page under about 1 MB on first load. Today the CSS is about 190 KB, fonts load as used, and a 3D photo is about 100 KB.
- The app's static files reach the site through an allowlist (`APP_FILES` in `site/src/lib/repo.mjs`): the dev server serves only those from `static/`, and the build copies only those. `static/uploads` and the rest of the repo are never reachable, even with the dev server open to the LAN.

## 8. Hosting

At **`libaraxia.com`** (decided 2026-12-03). The domain serves something else today; Phil moves that first.
- A root domain keeps the site's root-relative URLs (`/static/...`, `/docs/...`) as they are; no Astro `base` needed.
- `astro.config.mjs` has `site: 'https://libaraxia.com'`, so the social card and canonical links are absolute (`SITE_URL` overrides it for a test build).
- Deploy: build locally or in CI and `rsync` `dist/` to the web server. It's a static site, so there's no service to run. The server sends `404.html` for unknown addresses (nginx: `error_page 404 /404.html;`).
- Still to decide: which box serves it, and whether CI builds it on push. Prod's app checkout carries `site/` but never builds or serves it.

## 9. Slices

1. ✅ The mock: heading, cabinet, bookcase, item pages, 3D, appearance (2026-12-02, 12-03).
2. ✅ This spec, and the guide and changelog drafted here (2026-12-03).
3. ✅ The Docs drawer: the guide read in place with link rewriting, the card catalog, guide pages, the changelog cards (2026-12-03).
4. ✅ The 404 page and the social card (2026-12-03).
4b. ✅ Into this repo as `site/` (2026-12-03).
5. Phil's 3D photos in `public/items/`.
6. Story, once Phil's text is written.
7. Screenshots for the guide, from the anonymised copy (16.1).
8. Hosting and the first deploy.
9. Diagrams (ROADMAP 16.2's D2 list), if wanted.

## 10. Open questions

1. ~~**Hosting:** a subdomain or a subpath?~~ `libaraxia.com` (2026-12-03). Left: which box serves it, and whether CI builds it (section 8).
2. **Notes drawer:** what goes in it? Candidates: the What's Next list from Phase 17, a devlog, or the design notes. Or drop the drawer and have two.
3. **The guide's wording.** These are Claude's drafts, checked against the code on 2026-12-03 but not walked through in the app. Phil reads them before they're linked anywhere.
4. **Screenshots in the guide:** they come from 16.1's anonymised set. Until then the guide has none.
5. **GitHub link:** where should the site link to the repo? In the top bar, in the About page, or both?
6. **Demo server (16.3):** the samples may make it unnecessary. Recommended: no demo server unless the site's visitors ask for one.
7. **Card wording:** "DOC" and "LOG" call numbers, "Date / Entry" column heads on the changelog. Phil's call.
