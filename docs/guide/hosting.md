# Hosting your own

Libaraxia is a Flask app with a SQLite database: one folder, one database file, a folder of covers and photos. It runs comfortably on a small home server or a cheap VPS. This page sets it up the way the author's own copy runs: gunicorn under systemd, behind something that provides HTTPS.

The Docker files in the repo are old and not maintained. Use them only as a starting point of your own.

## What you need

- Linux with Python 3.12 (what the tests and the author's server run), and `sqlite3`.
- `git`, to get the code and to upgrade it later.
- A domain name and HTTPS if anyone will use it from outside your network. Phones also need HTTPS for the barcode scanner, because browsers only give a page the camera over a secure connection.
- Node.js only if you change the styles; the built CSS is in the repo.

## Install

```shell
git clone https://github.com/philcifone/libaraxia
cd libaraxia
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

## Configure

Settings live in `.env` in the project folder. A real environment variable (for example, one set in a systemd unit) wins over the file.

Make a secret key and paste it into `SECRET_KEY`:

```shell
python3 -c "import secrets; print(secrets.token_hex(32))"
```

| Setting | What it does |
|---|---|
| `SECRET_KEY` | **Required.** Signs sessions and encrypts stored API keys. Changing it signs everyone out and disconnects Audiobookshelf. |
| `FLASK_ENV` | `production` on a real server: cookies are then sent over HTTPS only. |
| `ALLOW_REGISTRATION` | Set to `False` once your accounts exist. The very first account can always register, and becomes the admin. |
| `TRUSTED_PROXY_COUNT` | How many proxies sit in front of the app: `1` behind Caddy, nginx or a Cloudflare tunnel. At `0` behind a proxy, every visitor looks like one address, so one stranger guessing passwords locks the login for everybody. |
| `DATABASE_PATH` | Where the database lives. Default: `library.db` in the project folder. |
| `BACKUP_DIR` | Where site backups go. Default: `backups/` beside the database. |
| `BOOK_SOURCES`, `TMDB_API_KEY`, `DISCOGS_TOKEN`, and more | Lookups and integrations, all optional: see [Lookups and integrations](lookups.md). |

## Create the database

```shell
python3 manage.py migrate
```

On a new install this builds the database. Later, after an upgrade, the same command backs the database up and applies whatever has changed. `python3 manage.py status` lists what's applied.

## Run it

Try it first with the development server:

```shell
python3 app.py
```

Open `http://<server>:5000`. With no users yet, you're sent to registration, and the first account becomes the admin. Stop it with Ctrl-C when you've seen it work.

For real use, run gunicorn under systemd. Save this as `/etc/systemd/system/libaraxia.service`, changing the user and paths to yours:

```ini
[Unit]
Description=Libaraxia
After=network.target

[Service]
User=libaraxia
WorkingDirectory=/srv/libaraxia
ExecStart=/srv/libaraxia/venv/bin/gunicorn -w 2 -k gthread --threads 4 --timeout 120 -b 127.0.0.1:8000 "app:create_app()"
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```shell
sudo systemctl daemon-reload
sudo systemctl enable --now libaraxia
```

Two processes with four threads each handle a household easily. The long timeout lets a photo upload over a weak phone signal finish instead of being cut off.

## HTTPS

Put a reverse proxy in front of gunicorn. Then set `FLASK_ENV=production` and `TRUSTED_PROXY_COUNT=1` in `.env`, and restart the service.

**Caddy** gets and renews certificates by itself. In the `Caddyfile`:

```
library.example.com {
    reverse_proxy 127.0.0.1:8000
    request_body {
        max_size 25MB
    }
}
```

**nginx**, with a certificate from certbot:

```nginx
server {
    listen 443 ssl;
    server_name library.example.com;
    ssl_certificate     /etc/letsencrypt/live/library.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/library.example.com/privkey.pem;
    client_max_body_size 25m;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

**A Cloudflare tunnel** (`cloudflared`) works too, and needs no open port: point it at `http://127.0.0.1:8000`. That's how the author's copy is reached from outside.

On a LAN with no domain, see [the dev server and HTTPS](../HTTPS-SETUP.md) for certificates every browser on the network trusts, using mkcert.

## Backups

Everything that matters is the database and the uploads folder:

- `library.db` and its `library.db-wal` and `library.db-shm` companions. The database runs in SQLite's WAL mode, so recent changes can sit in the `-wal` file, and a plain `cp` of `library.db` alone can miss them.
- `static/uploads/`: covers, photos and avatars.

Ways to take a safe copy:

- `python3 manage.py backup` writes a copy of the database beside it.
- **Settings → Admin → Backups** keeps whole-site backups (database, covers and avatars) that an admin can restore, download or delete from the browser. One is taken automatically before every merge of two records.
- **Settings → Library → Library backups**: each user can back up and restore their own library. One is taken automatically before a Goodreads or Audiobookshelf import.
- A filesystem snapshot (ZFS, LVM, btrfs) that takes all three database files in the same instant.

Keep at least one copy on another machine.

## Upgrading

```shell
cd /srv/libaraxia
git pull
venv/bin/pip install -r requirements.txt
venv/bin/python manage.py migrate
sudo systemctl restart libaraxia
```

`migrate` backs up the database before it changes anything. A migration that fails changes nothing. If you need to go back after one that worked, the backup is next to the database as `library.db.backup-*`.

An install from before `manage.py` existed needs `python3 manage.py migrate --baseline` once, first.

## Before you open it to the internet

- [ ] `SECRET_KEY` is your own random value, not the example.
- [ ] `ALLOW_REGISTRATION=False` once your accounts are made.
- [ ] HTTPS in front, with `FLASK_ENV=production`.
- [ ] `TRUSTED_PROXY_COUNT` matches the number of proxies in front.
- [ ] gunicorn listens on `127.0.0.1`, not on every interface.
- [ ] Backups run, and you've restored one once to see that it works.
