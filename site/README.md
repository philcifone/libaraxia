# The showcase site

Libaraxia's own website, for [libaraxia.com](https://libaraxia.com): a static site built with Astro, in the app's Shelf style. It lives in the app's repo, in `site/`, and builds from the app's own files:

- **Home:** the Library Catalog heading (sample books on its ledge), the catalog cabinet with its drawers, and the bookcase: books, VHS tapes, records and a CD, mixed.
- **An item** (`/books/<slug>/`, `/movies/<slug>/`, `/music/<slug>/`): the app's item page with sample data: the heading, the catalog card, the library card, and the item in 3D (tap the cover): a book, a VHS sleeve, a record sleeve or a CD case.
- **Appearance:** every style (Shelf, Negative Earth, OG, Outrun, Cyberpunk with its boot screen), accent, font, light and dark, from the appearance box that the top bar's sliders button opens (it eases the page down to make room, a small cabinet of its own in Shelf): the app's sidebar cyclers (palette, paint, type icons; each click steps to the next choice) and its sun / moon. Choices, and whether the box is open, last while the tab is open (refreshes and other pages included) and are gone when it's closed: `sessionStorage`, read back before each page paints by `public/appearance.js`.
- **Docs** (`/docs/`): the app's guide, indexed on catalog cards (`/docs/<page>/`), and its changelog on library cards, a card per year (`/docs/changelog/`). Story and Notes are placeholders.
- **404 and social card:** `404.html` in the style; `public/social-card.png` for shared links.

The plan, the decisions made so far and the open questions are in [docs/SHOWCASE-SPEC.md](../docs/SHOWCASE-SPEC.md).

## Running it

Needs Node 22.12 or newer (`.nvmrc` says 24). Everything runs from `site/`:

```shell
cd site
nvm use
npm install
npx astro dev --background    # http://192.168.1.239:4327, over the LAN (stop: npx astro dev stop)
npm run build                 # static files in dist/
npm run social-card           # remake public/social-card.png (dev server running; needs Playwright)
```

The dev server's port is fixed at 4327 in `astro.config.mjs` (4321-4326 are other projects' dev servers). `SITE_URL` sets the site's public address at build time (default `https://libaraxia.com`), for the social card's and canonical links.

## Built from the app's own files

Nothing of the app's is copied into `site/`. The site reads it where it is (`src/lib/repo.mjs` names the paths):

- **The look:** the app's built stylesheet (every style, accent and font), its fonts, `common.js` (the `data-click` dispatcher, tabs, `fitTitle`), `cyberpunk.js` and the icon, all under `../static/`. The dev server serves exactly those files at `/static/...`, and the build copies them into `dist/static/`. Nothing else under `static/` is reachable (it holds everyone's uploads). The pages use the app's markup and class names, so with the same CSS they look exactly like the app. After a style change, the app's `npm run build:css` is all it takes.
- **The Docs:** the guide is `../docs/guide/*.md` and the changelog `../CHANGELOG.md`, written beside the code they describe and readable on GitHub. As the site renders them, a link to another guide page becomes its page here (`/docs/<page>/`) and a link to any other repo file becomes that file on GitHub.

What a catalog card says comes from the Markdown: its section links from the `##` headings, the reading time from the length. Only the order, each card's cutter (HOS, USI...), its heading word ("About", "Hosting") and its short subtitle are set here, in `src/lib/docs.ts`. A new guide page needs a line there too.

The showcase's own styles are in `public/site.css`, its own scripts in `public/appearance.js` (the tab's appearance, before the page paints) and `public/site.js` (the appearance cyclers, the 3D item, the sample chips).

## Deploying

Not set up yet (spec section 8): `npm run build`, then copy `dist/` to the server for libaraxia.com. The app's own deploy (`deploy/deploy.sh`) leaves a push that only changes `site/` alone: prod fast-forwards and doesn't restart.

## Changing the items

Each sample item is one entry in `src/data/items.ts`: its type and format, facts, status, history, review and collections. The list's order is the shelf's order.

Until there are photos, each item has drawn placeholder faces (`src/pages/covers/`). To use your own, put them in `public/items/<slug>/`, named for the face:

```
public/items/infinite-jest/front.jpg     a book: front, back, spine
public/items/hackers/front.jpg           a VHS: front, back, spine (side for the right, else the spine does both)
public/items/thick-as-a-brick/front.jpg  an LP: front, back (spine for a gatefold's)
public/items/hoist/front.jpg             a CD: front (the whole case, hinge and all), back, spine
```

Any of `.jpg`, `.jpeg`, `.png`, `.webp` or `.avif`, cropped to the edges like the app's 3D photos. Each one found replaces its placeholder, and the proportions come from the photos (aspect from the front, depth from the spine), as the app works them out.

## Layout

```
src/data/items.ts            the sample items
src/lib/items.ts             wording, photos or placeholders, 3D shapes, the catalog card
src/pages/index.astro        home
src/pages/[section]/[slug].astro  an item's page (books, movies, music)
src/pages/covers/            the placeholder faces (SVG, built per book)
src/pages/{story,notes}.astro
src/pages/docs/              the card catalog, a guide page, the changelog
src/pages/404.astro          not found
src/pages/social-card.astro  the page the social card is shot from
src/lib/docs.ts              the guide's order and catalog cards, the changelog's entries
src/lib/repo.mjs             where the app's files are, the app files served, the link rewriting
src/content.config.ts        the guide as a content collection (its loader reads ../docs/guide/)
src/layouts/                 Base (every page), Drawer (Story, Docs, Notes)
src/components/              the heading, the cabinet, the appearance box, a cover box, a 3D box, a doc's catalog card
public/appearance.js         the tab's appearance, before the page paints
public/site.css, site.js     the showcase's own style and script
public/social-card.png       what a shared link shows (npm run social-card)
scripts/social-card.mjs      makes the social card
astro.config.mjs             the site's address, and the app's static files (dev and build)
```
