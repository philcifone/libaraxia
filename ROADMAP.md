# Roadmap

The single list of **open** work for Libaraxia, in the order to do it. Tick items (`[x]`) as they land; when a phase is finished, move it to [docs/ROADMAP-ARCHIVE.md](docs/ROADMAP-ARCHIVE.md) with its date and keep only its line in the table below.

Finished phases (0–8F, 10, 11–13b, 14a, 14b, 14c and 15) are in the archive, verbatim and with their original numbers, because code comments cite them ("ROADMAP 7.2b", "8B.3", "10.1"). Grep the archive for those.

Priority key: 🔴 do soon · 🟠 important · 🟢 nice to have

## Phases at a glance

| # | Phase | Status |
|---|---|---|
| 0–8F | Design refresh, prod upkeep, data foundations and correctness, access, Goodreads import, page structure, design polish, physical media (movies, music), ownership and formats, collections, Do I have this?, cover quality | Done 2026-11-02 to 2026-11-08, [archive](docs/ROADMAP-ARCHIVE.md) |
| 10 | More styles: Shelf (with the movie rack), Outrun, font choice; Shelf polish | Done 2026-11-08 (polish 2026-11-11), [archive](docs/ROADMAP-ARCHIVE.md#phase-10-more-styles) |
| 11–13b | Shelves hub and Friends page, profile and stats, reading goals, Reviews section, Do I have this? across all types | Done 2026-11-08 to 2026-11-09, [archive](docs/ROADMAP-ARCHIVE.md#phase-11-shelves-one-home-for-every-section) |
| 14a | Bulk edit: select on every grid, eight actions, review, undo | Done 2026-11-11, [archive](docs/ROADMAP-ARCHIVE.md#phase-14a-bulk-edit) |
| 14b | Granular Goodreads import, site and personal backups, "Unshelved" | Done 2026-11-12, [archive](docs/ROADMAP-ARCHIVE.md#phase-14b-granular-goodreads-import) |
| 14c | Tweaks after 14b: CSRF, undated sessions, Settings for everyone, profile tabs, cyclers, Shelf bookcases and boxed covers, username collisions | Done 2026-11-12, [archive](docs/ROADMAP-ARCHIVE.md#phase-14c-tweaks-after-14b) |
| 15 | Movies & TV (a Kind and Season on videos, TMDb TV lookup), free-form cover crop | Done 2026-11-12 (15.3 on 2026-11-10), [archive](docs/ROADMAP-ARCHIVE.md#phase-15-movies--tv-cover-crop). Lending moved to 17.1 |
| 16 | [Portfolio: README, showcase site, demo](#phase-16-portfolio-readme-showcase-site-demo) | Photos, condition and value (16.0a) done 2026-11-15; faces and placeholders (16.0c) 2026-11-16; lending and Audiobookshelf (16.0d, 16.0e) and the layout walk (16.0) 2026-11-19; left: manual reading progress and the merge tool (16.0f), backend polish (16.0g), a code review (16.0h), then README, screenshots and the showcase site |
| 17 | [Future roadmap](#phase-17-future-roadmap) | After the portfolio; shown on the showcase site as what's next |

**Numbering:** the old Phase 9 is now 14 (2026-11-08), so the open phases run in order after the finished ones. 11 was once the archive fork (dropped, see Not planned); the number is reused. On 2026-11-09 the portfolio phase moved from 15 to 16 so it stays last.

**Why this order:** 14's select mode lives on the grids that 11 built. 15 is Movies & TV (a migration and the section rename) plus the finished cover crop. 16 photographs the result, so the app is feature-complete before it (the README was already deferred to after bulk edit). 17 is after the portfolio on purpose: ideas worth doing that the showcase site lists as the future roadmap.

---

## Loose ends

Housekeeping that doesn't belong to a phase. Tick and remove as done.

- [x] **Cyberpunk style** (Phil, 2026-11-18; branch `cyberpunk`): a fifth style forked from Outrun (its fonts, dark only, accent selectable) with a Gruvbox CRT palette, HUD corners (filled on cards, cut on header bars, buttons, chips, avatars), segmented stats bars, a CRT layer and a boot screen once per login. Pass 2: boot readouts from the user's counts, a timed glitch (page title on load, a random cover or heading every 10 s), status lights, cover brackets, terminal flash messages, NO SIGNAL empty states, selection, scrollbars and caret; login flashes now wait for the boot screen. Also fixed for every style: the sort row painted over the open filter panel on shelf pages.
- [ ] **Prod, Phil, from about 2026-11-09:** in `/home/phil/library-catalog`, delete `library-prod.db`, `libaraxia.db`, `library.db.backup-20251104` and the `library.db.backup-20261102-*` files from the Phase 2 deploy.
- [ ] **Prod, Phil:** Admin → placeholder covers → clear them, then fetch missing covers (the October blank strips, 8F).
- [ ] **Dev DB provenance:** `library.db` in the repo may be an old Goodreads import test rather than a prod copy (Phil, 2026-11-08). Before using it as evidence about prod, or for the 16.1 screenshots, take a fresh anonymised copy of prod's DB.
- [x] **Prod: keep uploads outside the repo folder** (Phil, 2026-11-11; done on prod 2026-11-11). Git treats ignored files as disposable: on 2026-11-11 a fast-forward replaced the dev checkout's ignored `static/uploads` with a committed symlink and deleted every cover in it. Prod's deploy fast-forwards in the same folder as its real covers.
  **Decided 2026-11-11: a symlink, no code change.** Covers move to `/var/lib/libaraxia/uploads` and `static/uploads` becomes a symlink to it. Checked against the code: the delete and crop guards (`image_utils.delete_image_file`, `cover_crop._source_file`) `realpath` both the uploads root and the file, so both resolve through the link; Flask serves static files through it; `.gitignore`'s `static/uploads` (no trailing slash) matches a symlink, so `deploy.sh` still sees a clean tree. If git ever replaces the link, the covers are untouched. Runbook, in `/home/phil/library-catalog`:
  1. `systemctl show -p User library-catalog.service` (the new folder must be writable by that user).
  2. `sudo systemctl stop libaraxia-deploy.timer`
  3. `sudo mkdir -p /var/lib/libaraxia/uploads && sudo chown -R <user>: /var/lib/libaraxia`, then `rsync -a static/uploads/ /var/lib/libaraxia/uploads/` (trailing slashes matter).
  4. `sudo systemctl stop library-catalog.service`, the same `rsync` again, `mv static/uploads ~/uploads.pre-move-20261111` (outside `static/`, so it isn't served), `ln -s /var/lib/libaraxia/uploads static/uploads`, `sudo systemctl start library-catalog.service`.
  5. Check: `ls -l static/uploads` shows the link; `git status --short` is empty; covers show; a new cover or avatar lands in `/var/lib/libaraxia/uploads`. If a reverse proxy serves `/static/` itself, it must follow symlinks (nginx does unless `disable_symlinks` is set).
  6. `sudo systemctl start libaraxia-deploy.timer`. Back up `/var/lib/libaraxia` (ZFS snapshot or nightly rsync). Delete `~/uploads.pre-move-20261111` after a week.
  Rollback: stop the service, `rm static/uploads` (no trailing slash: removes the link only), `mv ~/uploads.pre-move-20261111 static/uploads`, start.
- [ ] **Dev, Phil: the same move on the dev checkout.** Today `static/uploads` is still a real folder (backup copy in `~/Pictures/libaraxia/static/uploads`). Same steps with `~/.local/share/libaraxia/uploads` (stop the dev server, `mv` the folder there, `ln -s` it back, keep Pictures as the rsync'd backup). Give the `../libaraxia-bulk` worktree the same link, or remove it (its branch is merged).
- [ ] **Later, optional: `UPLOAD_FOLDER` as an env setting** instead of the symlink. `app.py` hard-codes `static/uploads`, and the image helpers assume it (`is_safe_upload_path`, `delete_image_file`, `image_utils.STATIC_ROOT` / `cover_missing`, orphan cleanup, cover crop staging, exports); it would also need a route to serve the files. Only worth doing if the symlink ever gets in the way. `DATABASE_PATH` already lets the DB live outside the repo. Also: `test_clear_placeholder_covers` writes two temporary files into the real `static/uploads` (and removes them); point it at a temp folder.
- [ ] **TMDb key in dev logs** (found 2026-11-12; low risk, optional: a free, read-only key that only reached local dev logs and a Claude transcript. Step 3 is done, so nothing new leaks; 1 and 2 whenever convenient). `TMDB_API_KEY` is a v3 key, which `media_lookup._tmdb` has to send as `?api_key=` in the URL. In dev, `app.py` sets the root logger to DEBUG when Flask's DEBUG is on, and urllib3 logs every request URL at DEBUG, so the key ends up in dev server logs (and it was printed in a Claude session). Prod runs at INFO, so prod's logs should be clean; worth a `grep api_key` on prod's journal to be sure. Fix, all three cheap:
  1. Rotate the v3 key on themoviedb.org (Settings → API) since it has been in logs.
  2. Put the v4 **API Read Access Token** in `TMDB_API_KEY` instead (same settings page). The code already sends a value longer than 40 characters as an `Authorization: Bearer` header, never in a URL, so nothing else changes. Do it in `.env` on dev and prod.
  3. Done 2026-11-15 (16.0a step 7): in `app.py`'s logging setup, `logging.getLogger('urllib3').setLevel(logging.INFO)`, so no third-party query string reaches a log even at DEBUG (Discogs' token is a header already; UPCitemdb has no key).

---

## Phase 14: Bulk edit and granular import

From Phil, 2026-11-08 (was Phase 9, then 13). Its own phase: a whole selection-and-actions UI, not a tweak.
**Spec: [docs/BULK-EDIT-SPEC.md](docs/BULK-EDIT-SPEC.md)** (approved 2026-11-10). Built on branch `phase-14-bulk-edit` in the worktree `../libaraxia-bulk`, one step at a time; Phil commits and merges (spec section 14).

14a (bulk edit) is done: [archive](docs/ROADMAP-ARCHIVE.md#phase-14a-bulk-edit).

14b (Goodreads import, backups, Unshelved) is done: [archive](docs/ROADMAP-ARCHIVE.md#phase-14b-granular-goodreads-import).

---

14c (tweaks after 14b) is done: [archive](docs/ROADMAP-ARCHIVE.md#phase-14c-tweaks-after-14b).

15 (Movies & TV, cover crop) is done: [archive](docs/ROADMAP-ARCHIVE.md#phase-15-movies--tv-cover-crop).

---

## Phase 16: Portfolio: README, showcase site, demo

From Phil, 2026-11-08: for a portfolio, not commercial or public use.

**Working order** (2026-11-20): 16.0, 16.0a, 16.0c, 16.0d and 16.0e are done. Left, in order: **16.0f** manual reading progress and the merge tool, **16.0g** backend polish, **16.0h** the code review, then **16.1** README and screenshots, **16.2** the showcase site (spec first), **16.3** the demo server (only if 16.2 wants it). Suggested cutoff (Claude, not yet agreed): nothing new joins Phase 16 unless it fixes something that would look wrong in a screenshot; the rest goes to Phase 17.

### 16.0 Final layout pass 🟢 (done 2026-11-19, merged to main)
Before the screenshots (Phil, 2026-11-12). Layout only, no new features: go app- and style-wide over the pages that grew piece by piece and still read as stacked cards: Activity Feed, Notifications, Friends, Wishlist, Settings and Admin, the review pages, Do I Have This?. Spacing, widths (the 4xl / 7xl mix), card nesting, headings, phone layouts, and the Shelf bookcase look where it belongs (in Shelf it's on headings, the feed, notifications and the item page so far). Check all four styles in both modes.
**Spec: [docs/STYLE-TWEAKS-SPEC.md](docs/STYLE-TWEAKS-SPEC.md)** (approved 2026-11-12, from Phil's style-tweaks brief): the bookcase rule, a refactor to shared tokens and one cover component, Shelf tweaks, Friends and profile changes, cover glare. Branch `phase-16-style-pass`, one commit per step (spec section 10).
- [x] Walk every page at phone and desktop width in each style; list what's off; fix in one pass. After 16.0d and 16.0e, so it covers their pages too. Done 2026-11-19 (spec steps 1 to 7; Stats got the drawers too); Phil's answers and phone checks after: W4 to W11 in the spec's section 8 (a book's review lands on its page, one 16 px gap under every heading and catalog, no counts or All on the drawers, bold drawer labels, covers on shelf rows are links, the household's empty state, the cover in the item heading). **Spec: [docs/LAYOUT-WALK-SPEC.md](docs/LAYOUT-WALK-SPEC.md)** (drafted 2026-11-19 from Phil's list: the catalog cabinet on every tab row, one cover box everywhere, the Reviews pages, rate & review on a phone, Cancel buttons, Do I Have This? cards). Branch `phase-16-layout-walk`.
- [x] Feed: the dismiss X and the like/comment row sit in fixed corners; give them a place in the layout. Done 2026-11-13: the feed card is the Reviews list's card, the like in its own row (style pass steps 5 and the taste pass).

### 16.0a Photos, condition and value 🟢 (done 2026-11-15, merged to main)
Built on branch `phase-16a-photos-value` (migrations 036 to 040); the full list is in [docs/ROADMAP-ARCHIVE.md](docs/ROADMAP-ARCHIVE.md#phase-160a-photos-condition-and-value). Still open:
- [ ] Later, low priority: a cover-shape override for sets that aren't the standard shape (non-square disc sets), which the 3D box would take its proportions from; until then such a set is right as soon as its own photos are (the box follows the cover photo's shape).
- [ ] Later, low priority: the Disney clamshell's own shape (white plastic, rounded, opens like a book). Coloured tapes and plastic clamshells are placeholders in 16.0c.
- [ ] Phil's setup (spec section 7): Discogs seller settings (done 2026-11-17, price suggestions verified); an eBay developer account and production keys. The same steps go in the README at 16.1.

### 16.0c Faces and placeholders 🟢 (done 2026-11-16)
From Phil, 2026-11-15. **Spec: [docs/FACES-SPEC.md](docs/FACES-SPEC.md).** Every face of every type takes a photo (a bottom too), and the plain faces become admin-chosen placeholder images, grouped into sets (White clamshell, Nickelodeon, clear or black DVD case) that an owner picks per item. A VHS with a top photo is a sleeve, without one a clamshell. Branch `phase-16c-faces`.
- [x] Before it: the crop tool opens in Perspective everywhere; the Shelf style's heading bookcase is taller and its books stand most of its height.
- [x] 1. Bottom kind; every face for every type; the 3D bottom face; flat box faces for every type.
- [x] 2. Admin → Placeholders: library and sets (a default set per body at first; dropped, see below).
- [x] 3. Choosing on the edit page and the add form; face resolution; sleeve or clamshell.
- [x] 4. Docs, screenshots.
- [x] Then: VHS tapes on the Movies heading, as the books on the Shelves one (same seed, your own Movies page).
- [x] Then (Phil, 2026-11-16): Admin → Placeholders as one tab per medium (VHS sleeves and clamshells together; the set names say which); no default sets, nothing automatic (an item shows a placeholder only where its owner picked one); a top or bottom uploaded upright is turned to lie wide, a spine or side to stand tall. Bulk edit's More menu applies a set to the selection (undoable). Shelf's flat box: a vinyl sleeve is 1px in its cover's edge colour; a CD shows its spine on its right side; a book's plain top and side are lined pages, as in 3D and on the heading.

### 16.0d Lend an item 🟢 (done 2026-11-19, merged to main)
Moved up from 17.1 (Phil, 2026-11-18; originally 15.2). Record who has a physical copy, for any type.
**Spec: [docs/LENDING-SPEC.md](docs/LENDING-SPEC.md)** (approved 2026-11-18). Decided: the owner or any household member lends and marks returned; a borrower who's a user is in the lender's circle, anyone else is a typed name; loans show to the shelf's people and the borrower only; the borrower is notified on lending, the owner when someone else lends or returns their item; the Lent badge sits top centre (open to change). Branch `phase-16d-lending-abs`, shared with 16.0e, lending first.
- [x] 1. `loans` table (migration 042), `utils/loans.py`.
- [x] 2. Item page: banner, Lend, Mark returned, history; `can_view_book` for borrowers; the notification.
- [x] 3. Grid badge, Show: Lent out, the Collections row, the profile's Borrowed row.
- [x] 4. Do I have this?, exports.
- [x] 5. Docs, screenshots (item page, grids and Collections in every style; the 16.0 walk covers the rest).

### 16.0e Audiobookshelf connection 🟢 (done 2026-11-19, merged to main)
Moved up from 17.2 (Phil, 2026-11-18). Read-only from Phil's Audiobookshelf server: an import of finished and in-progress audiobooks (unowned Audiobook books with a status and a session, after a review, undoable) and a live progress line on imported items.
**Spec: [docs/AUDIOBOOKSHELF-SPEC.md](docs/AUDIOBOOKSHELF-SPEC.md)** (approved 2026-11-18; the API was probed on Phil's server). Decided: one server for the site (`AUDIOBOOKSHELF_URL`, the LAN address), each user's own API key in Settings, encrypted at rest; review, then apply; started books by default (an option for the rest); ebooks too (a new `Ebook` format); a narrator and a length for audiobooks, and hours listened in Stats; podcasts and books at 0 % stay out; nothing from ABS is owned unless the catalogue already says so. Same branch, after 16.0d.
- [x] 1. Migration 043; the Ebook format, narrator and length on the forms and item page.
- [x] 1b. An Audiobooks block in the Books stats (hours listened).
- [x] 2. The client and key encryption.
- [x] 3. Settings card: connect, disconnect.
- [x] 4. Sync and the review page.
- [x] 5. Apply, undo, covers.
- [x] 6. Live progress line, provenance note.
- [x] 7. Docs, a real sync on dev, screenshots.
- [x] Then (Phil, 2026-11-19): the progress ring on every cover of an item in progress (saved on `abs_links.progress`, migration 045).

### 16.0f Manual reading progress 🟢 (done 2026-11-20, merged to main)
From Phil, 2026-11-19: a progress tracker you fill in yourself for books you're Currently Reading that Audiobookshelf doesn't track (paper books, ebooks read elsewhere), before the code review and the portfolio. Needs a short spec first. Open questions: page number, percent, or both (a page needs the book's page count, which not every book has); one value per book or per reading session (a re-read starts again at 0); where you set it (the item page's reading history, Rate & review, a quick control on the Currently Reading row); whether it shows the same ring on covers as Audiobookshelf's, and which wins when a book has both; whether it shows in the feed or to friends.
**Spec: [docs/PROGRESS-MERGE-SPEC.md](docs/PROGRESS-MERGE-SPEC.md)** (approved 2026-11-20). Branch `phase-16f-progress-merge`.
- [x] Spec, then build. Done 2026-11-20: progress per open session (type a page, the app does the percent), one ring from manual and Audiobookshelf progress (the newer wins), Mark as Read at the end, Page and Progress in the export.
- [x] **Merge two records into one (Admin → Maintenance)** Done 2026-11-20: `/merge/`, from Book tools and Admin → Maintenance; admins any two, users their own or unowned; a choice per clash; backup first; undo; suggested pairs., in the same phase (Phil, 2026-11-19). Two cases found on dev, likely on prod too: (1) books from before ownership (2025-10, `added_by IS NULL`: Infinite Jest #10, Dune #9, Cat's Cradle #4, In Cold Blood #14, The Perks of Being a Wallflower #6) hold Phil's reviews, statuses and sessions, while his later copy of the same book (another edition, so no match) is the one on his shelf; (2) an Audiobookshelf listen imported as its own Audiobook because the match missed (Blood in the Machine, a dash subtitle, fixed 2026-11-19), where it should have attached to the paper copy. The tool: pick the record to keep and the one to fold into it; move every user's `read_data`, `collections`, `reading_sessions`, tags, collection entries, wishlist rows, photos, `goodreads_rows`, `abs_links`, loans and notifications across (a clash, such as two reviews by one user, asked about, not overwritten); delete the folded record. A preview first, a personal or site backup before, undo through the bulk journal. Suggest pairs (same title and author, or an unowned record someone has data on beside their own copy). The spec decides whether an owner may merge their own two records too, or admins only.
- [x] **Dash subtitles match** (Phil, 2026-11-19; done the same day, 263562c): `book_matching` splits a subtitle at a spaced dash as at a colon, so an Audiobookshelf title like "Blood in the Machine - The Origins of the Rebellion Against Big Tech" attaches to the paper copy instead of becoming its own audiobook. Left for the merge tool: listens imported before the fix sit as separate Audiobook rows beside a paper copy; its suggested pairs should include them (an `abs_links` outcome `created` whose title now matches a copy on your shelf).

### 16.0g Backend polish 🟢 (done 2026-11-20, merged to main)
From Phil, 2026-11-20: before the code review, so the review sees the finished backend. Findings from a read of the code the same day; nothing built yet. **Spec: [docs/BACKEND-POLISH-SPEC.md](docs/BACKEND-POLISH-SPEC.md)** (approved 2026-11-20). Branch `phase-16g-backend-polish`. Each part is small and separate, so it can be done in any order or one at a time.
- [x] **Performance.** Done 2026-11-20 (steps 1 to 5, below). Measure first: log each request's time and query count on dev, walk the pages, and fix what's slow. With about 500 items, guessing tends to fix the wrong thing. Cheap wins already found:
  - Minify the CSS: `tailwindcss --minify` in `build:css`. `output.css` is 326 KB, 77 KB gzipped; minified it's 188 KB, 34 KB gzipped (measured). One flag.
  - Cache static files properly. Flask sends no `max-age` today, so every page load asks again for each script, stylesheet and cover (a 304, but still a round trip each). Version the URLs of `static/*.js` and `output.css` (a content hash in the query string, from a small `url_for` wrapper) and send them `Cache-Control: max-age=31536000, immutable`. Covers and photos already have random file names that are never reused, so `uploads/` can have the same header with no URL change. If the reverse proxy serves `/static/` itself, set the headers there instead.
  - Compression: answered 2026-11-20. No reverse proxy; a Cloudflare tunnel, which compresses at its edge (spec 1.6).
  - SQLite in WAL mode (`PRAGMA journal_mode=WAL`, set once, it persists in the file) with `synchronous=NORMAL`: readers stop blocking the writer across gunicorn's 4 workers. The standard setting for a web app; backups already use the online backup API, which is WAL-safe. Two extra files (`-wal`, `-shm`) sit beside the DB, and ZFS snapshots must catch all three together.
  - Load `cyberpunk.js` only in Cyberpunk and `shelf.js` only in Shelf (both load in `<head>`, blocking the page, in every style today), and `defer` what can be deferred.
  - Not a problem: the JS. 96 KB gzipped across every page script together, and each page loads only its own.
  - Done 2026-11-20: minified CSS (step 2, 35 KB gzipped from 77); versioned static URLs and a year's caching (step 3, `utils/static_cache.py`; uploads `private` so Cloudflare's edge doesn't keep personal photos). WAL with `synchronous=NORMAL` and a 5 s busy timeout (step 4; `manage.py migrate` sets it, so prod switches on the next deploy). Scripts per style (step 5): left as they are, since both are now cached and deferring them risks a flashed rack or a stuck boot screen (spec 1.5).
  - Measured 2026-11-20 (step 1, spec appendix A): every page under 40 ms but one. Fixed: the wishlist, Reviews and profile ran two face queries per cover (514 statements on the wishlist, now 9); the feed one like query and one friendship query per activity; Admin → Placeholder covers decoded every cover at full size (1.3 s, now about 0.5 s). No index was needed.
- [x] **Routing: one shape for every type.** Done 2026-11-20 (step 7): Books at `/books/`, `/books/shared`, `/books/user/<name>`, `/books/<id>` with the old URLs 301ing; every Book tools action lands on the item's own page in one hop; every "go back" through `utils/landing.back` (same-site only); new POST routes held to `/<thing>/<id>/<verb>` by a test; spec appendix B lists where each POST lands. Found so far:
  - A book's page is `/books/book/<id>`, a movie's `/videos/<id>`, an album's `/records/<id>`. The Books shelf is `/base/`, the others `/videos/` and `/records/`. Make books match: `/books/<id>`, the shelf at `/books/`, the old URLs redirecting (bookmarks, links in notifications).
  - Remove, Restore, Ownership and Delete are shared `/books/...` routes for every type, and Remove and Restore send a movie to `/books/book/<id>`, which redirects again to `/videos/<id>`. Send each to its own type's page directly.
  - Action URLs mix shapes: `/books/remove/<id>`, `/loans/<id>/lend`, `/photos/photo/<id>/delete`, `/read/delete_reading_session/<id>`. Pick one shape (`/<thing>/<id>/<verb>`) for new routes. Renaming the old POST routes is cheap because only the app's own forms use them, but it's optional.
  - Redirect targets: several actions go back to `request.referrer` (wishlist quick add and notes, transfer). That works, but returns somewhere different depending on where you came from. List where each action lands; same action, same landing, for every type.
  - Do it as a spec-sized audit: a table of every route (method, URL, where it lands afterwards) per type, then the fixes. `test_every_page_loads` already lists every GET route.
- [x] **Covers: no orphans in the first place.** Done 2026-11-20 (step 8): fetched covers are staged and moved into place on save, the rest swept after a day; a form can no longer name another item's cover (it could before, and deleting your item then deleted their file); a bad upload on Edit no longer deletes the cover; uploads get random names. Today each lookup's cover and every "Find a better cover" candidate is saved straight into `static/uploads/`, so each candidate you don't pick and each add you abandon leaves a file for the manual cleanup. Instead: save candidates to a staging folder (the crop tool already has one, with `sweep_staged`), move the one you keep into `uploads/` when the item is saved, and sweep staged files older than a day. The manual cleanup stays, as a second line.
- [x] **AVIF.** Done 2026-11-20 (step 9): every new cover, photo, face and avatar is AVIF (quality 60), transparent discs too; uploads take AVIF and WebP for covers as for avatars; an upload is re-encoded (it used to be saved as sent, EXIF included); the export has a README saying what's in it and that photos are AVIF. Pillow 13 (installed) writes AVIF natively, and every current browser shows it (Safari since 16, 2022). On 40 of the current covers, re-encoded: JPEG 1755 KB, WebP 1085 KB, AVIF 855 KB (about half), at 40 ms per cover to encode against WebP's 12; that's fine for one cover at a time. The earlier "fewer tools open it" is mostly gone on desktops. Plan: new covers, photos and placeholder faces saved as AVIF; no WebP fallback (the `<picture>` markup isn't worth it for browsers from before 2022); existing JPEGs left as they are (re-encoding a JPEG loses quality and saves less), or converted once by a script if the disk matters. Check: the crop tool, 3D faces, exports and the Goodreads and personal backups all read AVIF (Pillow does); the export's photos may not open in older Windows tools.
- [x] **Better uploads.** Done 2026-11-20 (step 10): covers up to 800 px wide (800x1600, was 500x1000); photos stay 2000 px. Covers are resized to 500x1000 at JPEG quality 85, photos to 2000 px at 85. With AVIF the same files are about half the size at the same look, so it's a choice: keep the sizes and save the bytes, or raise covers to about 800 px tall (sharper on phones and high-DPI screens) for about what they cost now. Decided 2026-11-20: 800 px tall.
- [x] **Book sources: Google, Open Library or both** Done 2026-11-20 (step 11): `BOOK_SOURCES` (default `google,openlibrary`, prod unchanged); `openlibrary` alone never calls Google (tested); the README and `.env.example` explain the three choices for anyone hosting their own. The tunnel and `TRUSTED_PROXY_COUNT=1` are in `deploy/README.md` (step 12). (Phil, 2026-11-20). Open Library is still used, but only as Google's fallback, and nothing stops a self-hosted install calling Google. A `BOOK_SOURCES` setting (`google,openlibrary`, `openlibrary,google`, or `openlibrary` alone). Spec section 6.

### 16.0h Code review 🟠
Was 16.0b; renumbered 2026-11-20 so the letters run in working order (`docs/PHOTOS-VALUE-SPEC.md` still says 16.0b). The last step before the portfolio, after 16.0f and 16.0g, once Phil calls the app feature-complete enough: spend one of the free Claude Code multi-agent cloud reviews on it. Phil runs it (it's user-triggered and billed; Claude can't start it): `/code-review ultra` on the branch, or `/code-review ultra <PR#>`. Triage the findings into fixes before 16.1, so the screenshots show the fixed app.
- [ ] Run the review, triage, fix.

### 16.1 README and screenshots 🟠
- [ ] README: the optional value sources' setup (Discogs seller settings, eBay keys), from docs/PHOTOS-VALUE-SPEC.md section 7.
- [ ] Retake the README screenshots in every style (Negative Earth, OG, Shelf, Outrun, Cyberpunk) and both modes, from an **anonymised copy** of the DB (rename other users, clear their emails, bios, avatars and review text), never the live one. Bring the README up to date (sections, Do I Have This?, reviews, styles).

### 16.2 Showcase site spec 🟠 (medium)
- [ ] Write `docs/SHOWCASE-SPEC.md` first; build after it's agreed. **Draft written 2026-12-03** (the mock was built first, then moved into this repo as `site/`), with the guide drafted in `docs/guide/` and a `CHANGELOG.md`; open questions in its section 10. A static site (Hugo or Astro, which Phil already uses) showing the project's progress as a **timeline**: a fancy changelog.
  - Sources: the git history, the archived phases and their dates (`docs/ROADMAP-ARCHIVE.md`), `docs/DEVLOG.md`, and before/after screenshots per phase (the 2026-11-02 set, the Phase 0 refresh, styles, sections).
  - A "What's next" page from Phase 17 (scrobbling, email, the fediverse idea).
  - A feature tour and a short "how it's built" page (raw SQLite with tracked migrations, CSP with no inline JS, the SSRF guard, the access model, auto-deploy on green CI).
  - Same privacy rule as 16.1: anonymised data only. No tracking scripts, self-hosted fonts, Phil's house style.
  - Where it lives: a subpath or subdomain of philcifone.com; decide in the spec.
  - **Book sources** (Phil, 2026-11-20): the setup docs and `.env.example` spell out `BOOK_SOURCES` (16.0g) and its three options, and say why someone might pick Open Library only: tracking your books your own way, away from big tech, is the project's point. Phil's own install keeps Google first.
  - **Public docs: setup and usage** (Phil, 2026-11-20), for someone who finds the site and wants to run it. This shifts the phase from "portfolio only" toward "others may self-host", so the docs must be true and kept true:
    - One source: the site renders the repo's own Markdown (README install section, `deploy/README.md`, `docs/HTTPS-SETUP.md`, `migrations/README.md`, a new `docs/guide/`) at build time, never a copy that drifts. Hugo mounts and Astro content collections both read files outside the site folder.
    - Setup documents the path prod actually runs: venv, `.env`, `manage.py migrate`, gunicorn under a systemd unit, a reverse proxy (Caddy and nginx examples) for HTTPS, backups (the DB file plus `static/uploads`), upgrading (`git pull`, `migrate`). The Docker files are unmaintained: fix and test them, or say plainly that they're unsupported. Optional integrations each get a short page: Google Books key, TMDb, Discogs (seller settings), eBay, Audiobookshelf, email.
    - Usage guide, task-shaped, with anonymised screenshots: add an item (scan, search, by hand), statuses and reading sessions, shelves vs collections, wishlist, households and friends (who sees what: the access table in plain words), lending, Goodreads import and undo, bulk edit, Do I Have This?, styles, exports.
    - Say what it isn't: a hobby project, no support promise, GPL-3.0, issues welcome. A "check before you expose it" list: `ALLOW_REGISTRATION=False`, `SECRET_KEY`, HTTPS, `TRUSTED_PROXY_COUNT`.
  - **Diagrams** (Phil, 2026-11-20): Phil leads the visuals. Split: Claude drafts each diagram's content (boxes and arrows checked against the code, a short caption) and Phil decides the look and has the final say. Proposed tooling, decide in the spec:
    - **D2** (MPL-2.0, single binary) for flow and architecture diagrams: text in the repo, editable in vim, a custom theme maps to the Gruvbox palette, renders to static SVG at build time (no JS on the page). Mermaid is the fallback; it styles less precisely and usually renders in the browser.
    - **Inkscape or Excalidraw** for the one or two hero graphics where hand layout beats auto-layout (the access-model rings), possibly starting from a D2 export.
    - Candidates, Phil picks: (1) the stack: browser, reverse proxy, gunicorn, Flask blueprints, SQLite, the metadata APIs behind the public-IP guard; (2) deploy: push, CI, systemd timer, `deploy.sh`, migrate with backup, restart; (3) the access model as rings: you, household, friends, admins, with what each ring sees; (4) user flow: adding an item (scan or search, lookup, `book_matching`, on the shelf); (5) user flow: Goodreads import (upload, review, apply, undo); (6) the data model: one `books` table, three media types, the views over it; (7) an item's life: wishlist, owned, reading sessions, lent, removed.
    - Process: Phil picks which diagrams and the style first (one sample diagram drawn in two or three looks to choose from), then Claude drafts the rest in that style for Phil to adjust.

### 16.3 Open demo server 🟢 (low)
- [ ] Only if the showcase (16.2) wants a live link. Best practice for a public demo:
  - a separate instance, user and systemd unit, its own `SECRET_KEY` and DB, no prod secrets (no API keys, or separate rate-limited ones);
  - seeded fake data, reset on a timer (copy a seed DB nightly or hourly);
  - a shared demo login, or per-visitor throwaway accounts that expire; registration, email and password change off;
  - uploads off or tightly capped, outbound lookups off or stubbed, rate limits on;
  - behind the existing reverse proxy, `noindex`, a banner saying data resets.

---

## Phase 17: Future roadmap

From Phil, 2026-11-12: after the portfolio (16), and listed on the showcase site (16.2) as the project's future roadmap. Not scheduled; each item gets a short spec or a prompt with its open questions before it's built. 17.1 (lending) and 17.2 (Audiobookshelf) moved up to 16.0d and 16.0e on 2026-11-18; the numbers aren't reused.

### 17.3 Scrobble listens to Last.fm / ListenBrainz 🟢
When you log a listen of a record (a reading session on a vinyl or CD, the album's Listening History), send it as scrobbles.
- [ ] Per-user opt-in in Settings, one or both services: ListenBrainz with a user token (simple, open, preferred); Last.fm needs an API key app-wide plus each user's session key (web auth flow).
- [ ] What gets sent: the album's tracks from its track list (Discogs / MusicBrainz data already stored), timestamps working back from the session's date, or one "album listened" if there's no track list. Only dated sessions; never back-fill old ones without asking.
- [ ] Sent in the background with retries; a failure never blocks saving the session. A note on the item page of what was sent, and no double scrobble when a session is edited.

### 17.4 Email on prod 🟢
The code is there (Flask-Mail, `utils/email_utils.py`: verification emails, `EMAIL_VERIFICATION_REQUIRED`, the `MAIL_*` settings in `.env.example`), but prod has no mail set up, so verification is off.
- [ ] Choose the sender: an SMTP relay (Phil's own domain mail provider, or a transactional service) rather than running a mail server on the container, which needs SPF, DKIM, DMARC and reverse DNS to be delivered at all. Prod sits behind a Cloudflare tunnel, which only matters for inbound; outbound SMTP on 587 must be allowed from the container.
- [ ] Set SPF / DKIM / DMARC for the sending domain; send a test; turn `EMAIL_VERIFICATION_REQUIRED` on.
- [ ] Write the steps in the README (a "Email (optional)" section: provider settings, DNS records, the `.env` lines, how to test, what users see) and in `deploy/README.md` for prod.
- [ ] While there: password reset by email, which needs the same setup.

### 17.5 Fediverse integration? 🟢 (low priority, low likelihood)
Added 2026-11-12 (Phil). Unsure it's possible or wanted; an idea to look into, not a plan. Low priority and unlikely to happen; do it last, if at all. BookWyrm (ActivityPub, books and reviews) is the nearest existing thing, so this would be a small slice of what it does, not a new protocol.
- [ ] Spec first. Decide before building: what, if anything, goes public (a finished book, a review, a status line), and whether that fits the access model, which has no per-item privacy and shows things only to your circle. Anything federated is public and can't be recalled, so it would need to be opt-in per user and per post.
- [ ] The smallest useful version: each opted-in user gets an ActivityPub actor (WebFinger, an actor document, an outbox, HTTP signatures) that publishes reviews or "finished" posts to followers on Mastodon and the like. Read-only first; no inbox, replies or boosts.
- [ ] Open questions: needs a public hostname and HTTPS (prod has that), a background queue for delivery with retries, and moderation (blocking a domain or actor) once anything comes in. Check whether a bridge or an existing tool (a feed-to-fediverse bridge over an RSS feed of public reviews) gets most of the value with none of this.

### 17.6 Feature switches and modes 🟢 (big; after the portfolio)
From Phil, 2026-11-20: let an instance's admin choose what the app is for, either with granular switches in Admin or by picking a mode when setting it up (Core, House, Social, Full). A feasibility read only; nothing decided.
- **Both, layered.** Build the switches; a mode is a named preset of switches, chosen at first run and changeable later. Never vary the schema: every install keeps every table, and a switch hides the UI and 404s the routes. Then going down a mode is as safe as going up: switching off lending hides the loans, it doesn't delete them, and switching it back on brings them back. That removes the "additive only" worry. Why not just fork: a fork is for changing what the app does; switches are for someone who wants a supported install that's smaller.
- **It's less tangled than it looks**, because a solo user already sees the app with no household and no friends. `circle_ids` is the one place access is decided: with friends off it returns you plus your household; with households off as well, just you. The access rules collapse cleanly. Most of the work is hiding doors that would lead to empty rooms: nav entries, buttons, tabs, the feed.
- **How hard each one is to switch off:**
  - Easy (hide the UI, 404 the routes, one test each): tags, custom collections, lending, photos / condition / value, Audiobookshelf, Goodreads import, bulk edit, Do I Have This?, the wishlist, individual styles.
  - Medium: a media type. Most of it is central (`utils/media.py`, `SHELF_ENDPOINTS`), but types also appear in stats, reviews, the feed, search, exports and the section switches. Items of a switched-off type stay in the DB, hidden.
  - Medium: friends (social). The access side is one function; the UI side is the Friends page, profiles, the feed, Reviews' friends tab, notifications, friends' shelves and wishlists, and lending to a friend (a typed name still works).
  - Medium to hard: households. 29 Python files and 21 templates mention them (the Mine / Household toggle, member chips, the shared library, loans by household, transfer).
  - Hard, and a different idea: "reviewing only, no cataloguing". The shelf is "what you own" throughout. A review-only instance is closer to a different default (`owned = 0`, shelves hidden, Reviews and Stats as home) than a switch. Worth its own short spec.
- **Your Core questions:** Core doesn't need a single catalogue. Each user already has their own (`added_by`), and without friends or households nobody sees anyone else's. A single shared catalogue *is* a household; "everyone in one household" could be a Core option ("one library for the whole site"), which is how a family or a small club would want it. Core isn't linked to social; it's what's left with social off.
- **What the modes might miss:**
  - A single-user mode: no registration, no user lists, the first account is the only one.
  - A small lending library (a club, an office, a little free library): catalogue plus lending to typed names, no reviews.
  - Per-user switches beside the site's ("I don't use tags"), which are cheaper and less risky than site-wide ones.
  - Registration as part of the mode: open, invite-only, closed.
- **Cost:** a `site_settings` table (none exists today; site config is env vars), a `feature('lending')` helper and template global, a `@requires_feature` decorator, a first-run setup page, and the tests: every switch off on its own plus each preset, not every combination. Bulk-edit sized: its own spec and phase. It fits the public setup docs (16.2): a mode is what makes a stranger's install their own.

---

## Parked

Not scheduled; pick up only when Phil asks.
- Outrun: angled card and button corners via `clip-path` (it also clips borders and focus outlines, so draw those inside the shape). Animations: none yet; any added must respect `prefers-reduced-motion`. Cyberpunk now does this (styles.css "Cyberpunk shapes": filled corners on an overlay for cards, `clip-path` plus a gradient edge for the rest); Outrun could reuse it.

## Not planned

- **The archive fork** ([FORK-SPEC.md](FORK-SPEC.md)): out of scope (Phil, 2026-11-08). It was Phase 11, parked; the spec stays for the record.
- **Docker** is reference-only, since prod runs gunicorn directly. If it's ever revived: move off `python:3.11-slim-bullseye` (Debian 11 is EOL), add a non-root `USER`, drop `gcc`, use `--log-level info`, and the consolidated schema from Phase 2.1.
