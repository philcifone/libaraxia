# How it's built

A short tour for the curious, and for anyone thinking of changing it. The full module map is [ARCHITECTURE.md](../ARCHITECTURE.md), and the conventions are in [CLAUDE.md](../../CLAUDE.md).

## The stack

- **Flask** on Python 3.12, served by **gunicorn**, with about two dozen blueprints (one per area: books, movies, music, loans, imports, admin...).
- **SQLite** through Python's own `sqlite3` module: hand-written SQL, no ORM. One file holds everything, and it runs in WAL mode so pages can read while something writes.
- **Jinja** templates, **Tailwind** CSS and plain JavaScript, with no front-end framework and no build step except the CSS.
- Metadata from Google Books, Open Library, TMDb, UPCitemdb, Discogs and MusicBrainz, fetched by the server.

## The data

- **One table for every item.** Books, movies and records are all rows in `books`, told apart by `media_type`. Views (`library_books`, `library_videos`, `library_records`) give each section its own shelf.
- **Lookups, not hard-coded lists.** Media types and statuses are rows in their own tables, so adding one is a migration, not a code change.
- **Leaving is not deleting.** An item that leaves the shelf is marked removed, and its reviews and history stay. Foreign keys are enforced, and deleting a user never deletes a book.
- **Migrations** are numbered SQL files, applied in order by `manage.py`. It backs the database up first and runs each migration in a transaction. A migration that would break a foreign key is rolled back.

## Security

- **A strict Content Security Policy:** no inline JavaScript anywhere, scripts only from the app itself, no CDNs. A test fails the build if a template slips one in.
- **CSRF tokens** on every form and every script request. Every state change is a POST.
- **Server-side fetches are guarded:** before fetching a cover from a URL, the server checks that every hop of every redirect is a public address. A crafted URL can't reach the server's own network.
- **Uploads are re-encoded**, which strips metadata such as a photo's GPS position. They can only be written and deleted inside the uploads folder.
- **Passwords** are hashed with bcrypt, logins are rate-limited, and API keys stored for a user (Audiobookshelf) are encrypted.
- **Access is checked in the SQL:** a query for a user's data says whose it is, so a forgotten check fails closed. Tests check each rule of who can see what.

## Tests and deploys

- About 1,400 tests run with **pytest** in under 20 seconds. Each one gets its own copy of the database, with the network blocked.
- **GitHub Actions** runs them on every push and pull request to `main`.
- **Production deploys itself.** A systemd timer checks every five minutes for a new commit on `main` whose tests have passed. It then fast-forwards, installs anything new, migrates (with a backup), restarts, and checks the app answers. If any step fails, it puts the old version back. There are no deploy keys or secrets: the repo is public, so checking CI needs no login.

## How it was made

Libaraxia started in December 2024 as a first Flask project. It has been built with AI assistance (Claude) along the way, and most recent work was done with Claude Code. Every change is planned in the open in the roadmap, often with a written spec first, and the archive keeps every finished phase with its date.
