# Libaraxia status

Where things stand, kept current by the agent at the end of every block of
work. Short on purpose: the plan is [ROADMAP.md](ROADMAP.md), finished
phases are in [docs/ROADMAP-ARCHIVE.md](docs/ROADMAP-ARCHIVE.md), what
changed for users is [CHANGELOG.md](CHANGELOG.md). Synced two-way with the
Obsidian vault (`tech-docs/projects/libaraxia/claude-docs/`): edit it there
or here.

No version numbers: what's on `main` is what's live. A push to `main` with
green CI deploys itself to prod within about five minutes (`deploy/`).

Updated 2026-12-19.

## Live on prod

- **`main` = `d297fa1`** (pushed 2026-11-26), same as GitHub. Everything
  through Phase 16.0g, the Cyberpunk style, the home-screen app (manifest,
  icon, launch splash), bare discs, and VOCAB.md.

## Merged, not pushed

- **Local `main` = `12bd4a2`**, 5 commits ahead of GitHub (the
  `showcase-site` branch, merged 2026-12-19). Prod pulls from GitHub, so
  none of it is live until Phil pushes. Prod never builds or serves `site/`.
  - The showcase site for libaraxia.com in `site/` (Astro): the Library
    Catalog heading and cabinet, the bookcase of samples, item pages with
    the 3D view, the appearance box under the top bar, the Docs drawer
    (catalog cards, guide pages, changelog cards), a 404 page and a
    social card. Spec: [docs/SHOWCASE-SPEC.md](docs/SHOWCASE-SPEC.md).
  - The user guide, [docs/guide/](docs/guide/), proofread against the code
    on 2026-12-19, and [CHANGELOG.md](CHANGELOG.md).
  - `deploy.sh`: a push that only touches `site/` fast-forwards prod with
    no restart (`tests/test_deploy.py`).
  - Site dev server: `cd site && npx astro dev --background`,
    http://192.168.1.239:4327.

## Waiting on Phil

- **Photos for the site's samples:** your 3D photos into
  `site/public/items/<slug>/` (`front`, `back`, `spine`...; see
  `site/README.md`, "Changing the items").
- **Story:** the text for the Story drawer, in your own words.
- **Push `main`** when ready. That push deploys prod once, because
  `deploy.sh` itself changed; site-only pushes after that skip the restart.
- **The spec's open questions** (docs/SHOWCASE-SPEC.md section 10): the
  Notes drawer, where to link GitHub, which server hosts libaraxia.com,
  the card wording.

## Next up

- **UI notes from use** (the vault's `tech-docs/projects/libaraxia/STATUS-todo.md`),
  on branch `ui-notes`: the first round committed (`7937303`), the second
  waiting for Phil to look; merge into `main` when he says:
  - The friend request row wraps like the household invite's; Edit and
    Lend side by side from `sm` up; the Shelf cabinet wide enough for its
    sort row; long one-word titles fit; Admin's drawer labels and
    Maintenance rows fit a phone.
  - Admin, Users: New user in the table's heading row and Edit open one
    dialog; names open profiles; a Household section in Edit. Households
    tab: named by owner, Add someone, Start a new household. Only friends
    share one: an admin adds a friend of the owner or pairs two friends
    (`households.admin_add`), so New user has no household field.
  - Signed-out pages are in Shelf; sign in, register and resend
    verification are small catalog cabinets (`_auth_cabinet.html`).
  - From `xl`: the item page in two columns (option A); Rate & review the
    same (heading and reading history left, the form right); a friend's
    or your own profile with the card and Friends left, the shelves right.
    Settings stays narrow.
  - The overflow test, `pytest -m browser` (opt-in).
- Then ROADMAP Phase 16 in order: **16.0h** code review (Phil runs
  `/code-review ultra`), **16.1** README and screenshots from an
  anonymised DB copy, the rest of **16.2** (hosting and the first deploy
  of the site), **16.3** demo server (likely not needed).
- Phase 17 (scrobbling, email on prod, feature switches) after the
  portfolio.

## Loose ends (prod, Phil)

In ROADMAP's Loose ends: old DB files to delete in
`/home/phil/library-catalog`, clearing placeholder covers then fetching
missing ones, the same uploads-symlink move on the dev checkout as prod's,
and optionally rotating the TMDb key.
