# Lookups and integrations

Libaraxia fills in an item's details (title, creator, year, cover, description) from public catalogs, so adding something is usually a scan or a search. All of these are optional except Open Library and MusicBrainz, which need no key and are always on. Each setting goes in `.env` (see [Hosting your own](hosting.md#configure)); restart the app after changing one.

Every lookup runs from your server, never from the visitor's browser, and only sends what's being looked up: an ISBN, a barcode, a title.

## Books

Two sources, Google Books and Open Library. `BOOK_SOURCES` picks which, and in what order:

| `BOOK_SOURCES` | What happens |
|---|---|
| `google,openlibrary` | The default. Google Books first, Open Library for whatever Google lacks. Google has the better covers and descriptions for recent books. |
| `openlibrary,google` | Open Library first, Google only when Open Library has nothing. |
| `openlibrary` | Google is never contacted: searches, ISBNs, covers and Do I Have This? all use Open Library. |

Open Library is open data run by the Internet Archive: no account, no key, and it sees only what you look up. If keeping your catalog away from big tech is why you self-host, use `openlibrary`. You give up some covers and descriptions for newer books.

`GOOGLE_BOOKS_API_KEY` is optional. Without it, Google is still asked anonymously, at a lower quota. Keys are free at [console.cloud.google.com](https://console.cloud.google.com).

## Movies and TV

- **TMDb** (`TMDB_API_KEY`) gives the director, runtime, synopsis and poster, for films and TV seasons. It's free at [themoviedb.org](https://www.themoviedb.org/settings/api). Use the "API Read Access Token" if you can: it's sent as a header, never in a URL.
- **UPCitemdb** turns a barcode into a title, with no key. Without TMDb, that's all a movie lookup gets.

## Music

- **MusicBrainz** is open data, always on, with no key. Set `MUSICBRAINZ_CONTACT` to an email address: MusicBrainz asks every app to say who to contact.
- **Discogs** (`DISCOGS_TOKEN`) adds a better search for records, with pressings and catalog numbers. Make a personal access token at discogs.com → Settings → Developers.

## Collection values

An item can carry its condition, what you paid and an estimated value. You can always type these in. To fetch values instead:

- **Records** are valued by Discogs, through the `DISCOGS_TOKEN` above, once that Discogs account's Seller Settings are filled in on discogs.com.
- **Books and movies** are valued at the median asking price of fixed-price eBay listings for the ISBN or barcode. It's labeled as a rough estimate: eBay's sold prices are open only to approved partners. It needs a Production keyset from [developer.ebay.com](https://developer.ebay.com) in `EBAY_CLIENT_ID` and `EBAY_CLIENT_SECRET`, with `EBAY_MARKETPLACE` (default `EBAY_US`).
- `VALUE_CURRENCY` (default `USD`) is the site's one currency. A price in another currency is refused, never converted.

With a source set up, **Settings → Library → Fetch values** fills in values you haven't typed. It never overwrites one you have.

## Audiobookshelf

If you run [Audiobookshelf](https://www.audiobookshelf.org), Libaraxia can import the audiobooks and ebooks you've finished or started, and show live listening progress on their pages.

- `AUDIOBOOKSHELF_URL` is the address your Libaraxia server uses to reach it. On the same network, use the LAN address (`http://192.168.1.x:13378`).
- `AUDIOBOOKSHELF_PUBLIC_URL` is optional: the address for "Open in Audiobookshelf" links, if your phone reaches it some other way away from home.
- Each user connects their own account in **Settings → Library → Audiobookshelf** by pasting an API key from Audiobookshelf. Keys are stored encrypted under `SECRET_KEY`.

Imports are read-only on the Audiobookshelf side. Each one is reviewed before it's applied, and can be undone.

## Email

Optional. With email set up, new accounts can be asked to verify their address (`EMAIL_VERIFICATION_REQUIRED=True`).

The `MAIL_*` settings take any SMTP provider: your domain's mail host, or a transactional service. `.env.example` has examples for Gmail, SendGrid, Mailgun and Amazon SES. Sending from a mail server of your own is hard to get delivered: it needs SPF, DKIM, DMARC and reverse DNS. A relay is easier.
