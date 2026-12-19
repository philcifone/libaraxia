from flask import Flask, redirect, request, session, url_for
from werkzeug.middleware.proxy_fix import ProxyFix
from flask_login import LoginManager, current_user as _current_user
from flask_wtf.csrf import CSRFProtect, CSRFError
from flask_mail import Mail
import os, logging
from dotenv import load_dotenv

# Load .env before anything below reads the environment (config.py reads it at
# import time). Real environment variables (e.g. from systemd) still win.
load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), '.env'))

# Custom imports
from utils.database import get_db, database_path, close_db
from utils.errors import unauthorized, csrf_error
from blueprints.auth import auth_blueprint
from blueprints.base import base_blueprint
from blueprints.books import books_blueprint
from blueprints.collections import collections_blueprint
from blueprints.user import user_blueprint
from blueprints.read import read_blueprint
from blueprints.tags import tags_blueprint
from blueprints.admin import admin_blueprint
from blueprints.feed import feed_blueprint
from blueprints.have import have_blueprint
from blueprints.wishlist import wishlist_blueprint
from blueprints.friends import friends_blueprint
from blueprints.covers import covers_blueprint
from blueprints.videos import videos_blueprint
from blueprints.records import records_blueprint
from blueprints.reviews import reviews_blueprint
from blueprints.bulk import bulk_blueprint
from blueprints.photos import photos_blueprint
from blueprints.values import values_blueprint
from blueprints.faces import faces_blueprint
from blueprints.loans import loans_blueprint
from blueprints.audiobookshelf import abs_blueprint
from blueprints.merge import merge_blueprint
from config import DevelopmentConfig, ProductionConfig
from models import User, SIGNED_OUT_THEME_STYLE, DEFAULT_THEME_MODE, THEME_STYLES, THEME_MODES, ACCENTS, DEFAULT_ACCENT, FONTS, HEADING_FONTS, DEFAULT_FONT, PALETTES, DEFAULT_PALETTE
from utils.rate_limiting import limiter

def create_app():
    # Create the Flask app instance
    app = Flask(__name__)

    env = os.getenv('FLASK_ENV', 'development')

    # Load environment-specific configuration
    if env == 'production':
        app.config.from_object(ProductionConfig)
    else:
        app.config.from_object(DevelopmentConfig)

    # Get SECRET_KEY - REQUIRE it in production
    secret_key = os.environ.get('SECRET_KEY')

    if env == 'production' and not secret_key:
        raise RuntimeError("SECRET_KEY must be set in production! Add it to your .env file.")

    if not secret_key:
        print("WARNING: No SECRET_KEY set, using fallback (dev only)")
        secret_key = 'fallback-secret-key'
    elif 'CHANGE-ME' in secret_key:
        print("WARNING: SECRET_KEY is still the placeholder from .env.example - generate a real one!")

    app.config['SECRET_KEY'] = secret_key

    # Open self-registration (the very first account can always register)
    app.config['ALLOW_REGISTRATION'] = os.getenv('ALLOW_REGISTRATION', 'True').lower() == 'true'

    # Behind a reverse proxy (nginx etc.), trust X-Forwarded-* from this many proxies
    # so rate limiting and logs see the real client IP instead of the proxy's
    trusted_proxies = int(os.getenv('TRUSTED_PROXY_COUNT', '0') or 0)
    if trusted_proxies > 0:
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=trusted_proxies, x_proto=trusted_proxies,
                                x_host=trusted_proxies, x_prefix=trusted_proxies)

    # Initialize CSRF Protection
    CSRFProtect(app)

    # Configure CSRF to accept tokens from headers (for AJAX requests)
    app.config['WTF_CSRF_CHECK_DEFAULT'] = True
    app.config['WTF_CSRF_HEADERS'] = ['X-CSRFToken', 'X-CSRF-Token']
    # Tokens live as long as the session instead of an hour, so a page left
    # open (a book page, a reading session) still posts (ROADMAP 14c). They
    # stay bound to the session, which is what stops cross-site posts.
    app.config['WTF_CSRF_TIME_LIMIT'] = None
    # A stale token flashes and goes back instead of a bare 400 (utils/errors.py)
    app.register_error_handler(CSRFError, csrf_error)

    # Content-Security-Policy: scripts only from our own files (no inline
    # <script> or onclick=; page scripts are in static/ and markup uses the
    # data-click/data-change hooks from static/common.js). Inline style=""
    # attributes are still allowed: there are a handful, and injected CSS is
    # far less dangerous than injected script. Images are ours too: remote
    # search-result covers go through /books/thumbnail. data: is for upload
    # previews. No worker-src blob: the barcode scanner (static/scanner.js)
    # decodes on the main thread, so it starts no workers.
    # CSP_REPORT_ONLY=true sends it as Report-Only (logged in the browser
    # console, not enforced), an escape hatch if something turns out blocked.
    csp = '; '.join([
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self'",
        "connect-src 'self'",
        "worker-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'self'",
    ])
    csp_header = ('Content-Security-Policy-Report-Only'
                  if os.getenv('CSP_REPORT_ONLY', '').lower() in ('1', 'true', 'yes')
                  else 'Content-Security-Policy')

    @app.after_request
    def remember_shelf_section(response):
        """The sidebar's Shelves link (base.shelves) returns you to the
        section you used last: each Shelves page sets this cookie. Only a
        section name, so no secrets; it never decides access."""
        kind = media.SHELF_SECTION_OF.get(request.endpoint)
        if kind and response.status_code == 200:
            response.set_cookie('shelf_section', kind, max_age=365 * 24 * 3600,
                                httponly=True, samesite='Lax',
                                secure=app.config.get('SESSION_COOKIE_SECURE', False))
        return response

    @app.after_request
    def set_security_headers(response):
        response.headers.setdefault(csp_header, csp)
        response.headers.setdefault('X-Content-Type-Options', 'nosniff')
        response.headers.setdefault('X-Frame-Options', 'SAMEORIGIN')
        response.headers.setdefault('Referrer-Policy', 'same-origin')
        return response

    # Initialize Rate Limiter (shared instance from utils/rate_limiting.py)
    limiter.init_app(app)

    # Initialize Flask-Mail
    mail = Mail(app)
    app.mail = mail

    # Initialize Flask-Login
    login_manager = LoginManager()
    login_manager.init_app(app)

    # Define the login view to redirect unauthenticated users
    login_manager.login_view = 'auth.login'  # 'auth.login' is the login route name

    @login_manager.user_loader
    def load_user(user_id):
        logging.debug(f"Loading user with ID: {user_id}")
        conn = get_db()
        logging.debug("Database connections successful")
        user = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
        if user and not user['is_active']:
            # Deactivated: end any existing session / remember-me login too
            return None
        if user:
            user_dict = dict(user)
            return User(
                id=user_dict['id'],
                username=user_dict['username'],
                email=user_dict['email'],
                is_active=user_dict.get('is_active', 0) == 1,
                is_admin=user_dict.get('is_admin', 0) == 1,
                avatar_url=user_dict.get('avatar_url'),
                email_verified=user_dict.get('email_verified', 1) == 1,
                bio=user_dict.get('bio'),
                theme_style=user_dict.get('theme_style'),
                theme_mode=user_dict.get('color_mode'),
                accent=user_dict.get('accent'),
                font=user_dict.get('font'),
                palette=user_dict.get('palette'),
                heading_font=user_dict.get('heading_font'),
            )
        return None

    # FOR HOME PAGE LANDING & REDIRECTS
    @app.route("/")
    def root():
        # Check if any users exist in the database
        conn = get_db()
        user_count = conn.execute('SELECT COUNT(*) FROM users').fetchone()[0]
        
        # If no users exist, redirect to registration page for first-time setup
        if user_count == 0:
            return redirect(url_for("auth.register"))
        
        # Otherwise, proceed to normal home page
        return redirect(url_for("base.home"))

    # Image upload configuration
    UPLOAD_FOLDER = os.path.join('static', 'uploads')
    app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

    # Close the per-request connection from utils.database.get_db()
    app.teardown_appcontext(close_db)
    # Dev only: per-request time and SQL count (PROFILE_REQUESTS=1, ROADMAP 16.0g)
    from utils import profiling
    profiling.init_app(app)
    # Versioned static URLs and a year's caching (ROADMAP 16.0g)
    from utils import static_cache
    static_cache.init_app(app)
    # Images are saved as AVIF (16.0g); a Pillow build without it falls back to JPEG
    from utils import image_utils
    if not image_utils.AVIF:
        app.logger.warning('Pillow has no AVIF support: new images are saved as JPEG. '
                           'Install the Pillow wheel from PyPI to get it.')

    # Say which database this process opens (the "which library.db?" trap).
    db_path = database_path()
    if os.path.exists(db_path):
        app.logger.info("Database: %s", db_path)
    else:
        app.logger.warning("Database %s does not exist yet; run `python3 manage.py migrate`", db_path)

    # Audiobookshelf (16.0e): a bad URL, or plain HTTP to a public host
    from utils import audiobookshelf
    for warning in audiobookshelf.config_warnings():
        app.logger.warning(warning)
    
    # Register Blueprints
    app.register_blueprint(auth_blueprint, url_prefix='/auth')
    app.register_blueprint(base_blueprint)        # its own paths: /base/... and the Books shelves at /books/...
    app.register_blueprint(books_blueprint, url_prefix='/books')
    app.register_blueprint(collections_blueprint, url_prefix='/collections')
    app.register_blueprint(user_blueprint, url_prefix='/user')
    app.register_blueprint(read_blueprint, url_prefix='/read')
    app.register_blueprint(tags_blueprint, url_prefix='/tags')
    app.register_blueprint(admin_blueprint, url_prefix='/admin')
    app.register_blueprint(feed_blueprint, url_prefix='/feed')
    app.register_blueprint(have_blueprint, url_prefix='/have')
    app.register_blueprint(wishlist_blueprint, url_prefix='/wishlist')
    app.register_blueprint(friends_blueprint, url_prefix='/friends')
    app.register_blueprint(covers_blueprint, url_prefix='/covers')
    app.register_blueprint(videos_blueprint, url_prefix='/videos')
    app.register_blueprint(records_blueprint, url_prefix='/records')
    app.register_blueprint(reviews_blueprint, url_prefix='/reviews')
    app.register_blueprint(bulk_blueprint, url_prefix='/bulk')
    app.register_blueprint(photos_blueprint, url_prefix='/photos')
    app.register_blueprint(values_blueprint, url_prefix='/values')
    app.register_blueprint(faces_blueprint, url_prefix='/faces')
    app.register_blueprint(loans_blueprint, url_prefix='/loans')
    app.register_blueprint(abs_blueprint, url_prefix='/abs')
    app.register_blueprint(merge_blueprint, url_prefix='/merge')

    # "VHS" is shown as "Cartridge" (utils/media.py)
    from utils import media
    app.add_template_filter(media.format_label, 'format_label')
    app.add_template_filter(media.format_icon, 'format_icon')
    app.add_template_filter(media.shown_format, 'item_format')
    # Avatars: a link whose file is gone shows the letter instead
    from utils.image_utils import upload_exists
    app.add_template_filter(upload_exists, 'upload_exists')

    # Pages that list several media types (feed, wishlist, collections) word
    # and link each row by its own type: labels_for(row).by, item_url(row).
    def item_url(row, action='show'):
        return url_for(media.item_endpoint(media.media_type_of(row), action), id=row['id'])
    app.add_template_global(item_url, 'item_url')
    app.add_template_global(media.buy_links, 'buy_links')
    app.add_template_global(media.STATUS_LABELS, 'STATUS_LABELS')   # status menus and filters on any page
    from utils.sorting import BY_TYPE as sort_options
    app.add_template_global(sort_options, 'SORT_OPTIONS')          # the grids' sort menu (_view_bar.html)
    # The library pages' Show choice (8B.3): on the shelf / not owned / removed / everything
    from utils.book_utils import SHOW_CHOICES, show_choice, is_narrowed
    app.add_template_global(is_narrowed, 'is_narrowed')
    app.add_template_global(SHOW_CHOICES, 'SHOW_CHOICES')
    app.add_template_global(show_choice, 'show_choice')

    def url_with(**changes):
        """This page's URL with some query args changed (None or an empty
        list drops one; a list sets a repeated arg, as ?member= on the
        household pages); other repeated args such as tags[] are kept."""
        args = request.args.to_dict(flat=False)
        for key, value in changes.items():
            args.pop(key, None)
            if isinstance(value, (list, tuple)):
                if value:
                    args[key] = list(value)
            elif value is not None:
                args[key] = [value]
        return url_for(request.endpoint, **(request.view_args or {}), **args)
    app.add_template_global(url_with, 'url_with')

    def shelf_url(media_type, scope='mine', username=None):
        """A Shelves page: one section (book/video/record) in one scope
        (mine, shared, friends, or friend with `username`)."""
        endpoint = media.SHELF_ENDPOINTS[media_type][scope]
        return url_for(endpoint, username=username) if scope == 'friend' else url_for(endpoint)
    app.add_template_global(shelf_url, 'shelf_url')
    app.add_template_global(media.SECTION_NAMES, 'SECTION_NAMES')
    app.add_template_global(media.length_parts, 'length_parts')    # an audiobook's length on the form (16.0e)
    # The Books filter's From Audiobookshelf box shows only on a site with a server
    from utils import audiobookshelf
    app.add_template_global(audiobookshelf.enabled, 'abs_enabled')
    app.add_template_global(media.SECTION_WORDS, 'SECTION_WORDS')
    app.add_template_filter(media.season_short, 'season_short')

    # Photos, condition and value (ROADMAP 16.0a): the "This copy" fields'
    # grades and currency (_copy_fields.html), money for reading
    from utils import condition as condition_grades, money
    app.add_template_global(condition_grades.grades_for, 'grades_for')
    app.add_template_global(condition_grades.sleeve_grades, 'sleeve_grade_list')
    app.add_template_global(money.currency, 'value_currency')
    app.add_template_filter(money.show, 'money')
    # A library date stamp, "NOV 13 2026" (the paper cards, Shelf style)
    from utils import catalog_card
    app.add_template_filter(catalog_card.stamp_date, 'stamp_date')
    # Loans (16.0d): "3 Mar 2026"
    from utils.loans import human_date
    app.add_template_filter(human_date, 'human_date')
    from utils import valuation
    app.add_template_global(lambda: valuation.discogs_enabled() or valuation.ebay_enabled(),
                            'value_sources_ready')
    app.add_template_global(media.item_labels, 'labels_for')

    # List view's status and rating columns (_book_grid.html, ROADMAP 7.2b):
    # the viewer's own, for a page of items in one query
    # (or, on a friend's shelf, the friend's: marks_user, 11.3)
    def viewer_marks(rows, user_id=None):
        from utils.book_utils import viewer_marks as marks_for
        if not _current_user.is_authenticated:
            return {}
        return marks_for(get_db(), user_id or _current_user.id, [row['id'] for row in rows])
    app.add_template_global(viewer_marks, 'viewer_marks')

    # A cover's box (layout walk step 1, docs/LAYOUT-WALK-SPEC.md section 2):
    # the Shelf style draws every cover as its item's box, a book with its
    # pages, a vinyl sleeve as card, a DVD thinner than a VHS, with the
    # item's top and side photos on the faces. So cover_img(item=) and
    # _no_cover.html put the item's media type, format and faces on the box
    # itself, wherever it's shown. Any row with the book's id will do: a
    # feed, review or loan row's own `id` isn't the book's, so `book_id`
    # wins when the row has one.
    def _box_item(row):
        from utils import media
        keys = row.keys()
        return {
            'id': row['book_id'] if 'book_id' in keys else row['id'],
            'media_type': media.media_type_of(row),
            'format': row['format'] if 'format' in keys else None,
            'owned': row['owned'] if 'owned' in keys else None,
            # A bare disc draws no box (utils/faces.is_disc_item)
            'cover_image_url': row['cover_image_url'] if 'cover_image_url' in keys else None,
        }

    # The ids of every item with a face to draw: a top, side or spine photo,
    # or a placeholder its owner picked (utils/photos.box_faces reads only
    # these). Once per request: two small queries, however many covers.
    def _faced_ids():
        from flask import g
        if 'faced_ids' not in g:
            from utils.photos import SIDE, SPINE, TOP
            g.faced_ids = {r[0] for r in get_db().execute(
                'SELECT book_id FROM item_photos WHERE kind IN (?, ?, ?) UNION SELECT book_id FROM item_faces',
                (TOP, SIDE, SPINE))}
        return g.faced_ids

    # A bare disc (utils/faces.disc_box, Phil 2026-11-26): no box in Shelf,
    # just the disc. The Disc fronts picked for items with no cover photo
    # are read once per request.
    def _disc(item):
        from flask import g
        from utils import faces
        if 'disc_fronts' not in g:
            g.disc_fronts = faces.disc_fronts(get_db())
        return faces.disc_box(item, g.disc_fronts)

    def _face_cache():
        from flask import g
        if 'box_face_cache' not in g:
            g.box_face_cache = {}       # {book_id: style, '' for none}
        return g.box_face_cache

    # The top and side faces (utils/photos.box_faces) for a page of items at
    # once: {book_id: style}. Kept on g, so the page's covers (cover_box
    # below) find them there: a list calls this once with its rows, and a
    # cover it missed still gets its faces, one lookup for itself.
    def box_faces(rows):
        from utils.photos import box_faces as faces_for
        if not rows:
            return {}
        items = [_box_item(r) for r in rows]
        got = faces_for(get_db(), items)
        cache = _face_cache()
        for item in items:
            cache[item['id']] = got.get(item['id'], '')
        return got
    app.add_template_global(box_faces, 'box_faces')

    # What one cover's box carries: {media, format, faces, ring, shape,
    # disc_front}, or {} for
    # no item (a picture that stays a plain box). format is the shown one
    # (none for an unshelved movie or album, as the grid has it); ring is
    # the viewer's own reading progress (cover_ring below).
    def cover_box(row):
        from utils import media
        if not row:
            return {}
        item = _box_item(row)
        cache = _face_cache()
        if item['id'] not in cache:
            # Most items have no face at all: answer those without a query
            # (ROADMAP 16.0g: the wishlist and Reviews ran two per cover)
            if item['id'] in _faced_ids():
                box_faces([item])
            else:
                cache[item['id']] = ''
        shape, front = _disc(item)
        return {
            'media': item['media_type'],
            'format': media.shown_format(item) or '',
            'faces': cache[item['id']],
            'ring': cover_ring(item['id']),
            'shape': shape,             # 'disc' for a bare disc, else ''
            'disc_front': front,        # a coverless disc's picked front, or None
        }
    app.add_template_global(cover_box, 'cover_box')

    # The grids' Lent badge (16.0d, utils/loans.lent_map): {book_id: borrower}
    # for the open loans on the viewer's or their household's shelf only, so
    # a friend's grid never shows one
    def lent_map(rows):
        from utils.loans import lent_map as lent_for
        if not rows or not _current_user.is_authenticated:
            return {}
        return lent_for(get_db(), _current_user.id, [row['id'] for row in rows])
    app.add_template_global(lent_map, 'lent_map')

    # The progress ring on a cover: the viewer's own progress on a book id,
    # 0 to 1, or None. Audiobookshelf's (Phil, 2026-11-19) and manual
    # progress (16.0f), the newer of the two (utils/reading_progress.ring_map).
    # One query per request, kept on g.
    def cover_ring(book_id):
        from flask import g
        from utils import reading_progress
        if not _current_user.is_authenticated:
            return None
        if 'cover_rings' not in g:
            g.cover_rings = reading_progress.ring_map(get_db(), _current_user.id)
        return g.cover_rings.get(book_id)
    app.add_template_global(cover_ring, 'cover_ring')

    # The placeholder sets an add form offers for a media type (16.0c,
    # utils/faces.sets_for_type): [(body label, [set rows])]
    def face_sets_for(media_type):
        from utils.faces import sets_for_type
        return sets_for_type(get_db(), media_type)
    app.add_template_global(face_sets_for, 'face_sets_for')

    # The sidebar's count next to Notifications: a function, so it's only
    # queried on pages that draw the sidebar
    def notification_count():
        from utils.notifications import unread_counts
        if not getattr(_current_user, 'is_authenticated', False):
            return 0
        return unread_counts(get_db(), _current_user.id)['count']
    app.add_template_global(notification_count, 'notification_count')

    # The Cyberpunk boot screen's counts (utils/stats.boot_counts): asked by
    # base.html only in that style, and only once per login: login sets the
    # flag, the first full page takes it. A later page, a fetch or another
    # style never pays for it. None when there's nothing to send; the screen
    # then says OK instead of numbers.
    def boot_stats():
        if not getattr(_current_user, 'is_authenticated', False):
            return None
        if _current_user.theme_style != 'cyberpunk' or not session.pop('boot_stats', None):
            return None
        from utils.stats import boot_counts
        return boot_counts(get_db(), _current_user.id)
    app.add_template_global(boot_stats, 'boot_stats')

    # Register Error Handlers
    app.register_error_handler(401, unauthorized)

    # Appearance: every template puts these on <html data-style data-mode>
    @app.context_processor
    def inject_theme():
        user = _current_user
        signed_in = getattr(user, 'is_authenticated', False)
        return {
            'theme_style': user.theme_style if signed_in else SIGNED_OUT_THEME_STYLE,
            'theme_mode': user.theme_mode if signed_in else DEFAULT_THEME_MODE,
            'theme_styles': THEME_STYLES,
            'theme_accent': user.accent if signed_in else DEFAULT_ACCENT,
            'theme_accents': ACCENTS,
            'theme_font': user.font if signed_in else DEFAULT_FONT,
            'theme_fonts': FONTS,
            'theme_heading': user.heading_font if signed_in else DEFAULT_FONT,
            'theme_headings': HEADING_FONTS,
            'theme_palette': user.palette if signed_in else DEFAULT_PALETTE,
            'theme_palettes': PALETTES,
            'theme_modes': THEME_MODES,
        }

    @app.context_processor
    def inject_cover_job():
        # The cover-fetch progress panel in _sidebar.html renders only when
        # the user has a job to show, so nobody else pays for polling.
        user = _current_user
        if not getattr(user, 'is_authenticated', False):
            return {'cover_job': None}
        from utils import cover_jobs
        return {'cover_job': cover_jobs.as_dict(cover_jobs.current_job(get_db(), user.id))}
    
    # Configure Logging
    logging.basicConfig(level=logging.DEBUG if app.config.get('DEBUG') else logging.INFO)
    # Never log third-party request URLs, even at DEBUG: urllib3 prints each
    # one, and some APIs (TMDb's v3 key) take a key in the query string
    # (ROADMAP loose end, 2026-11-12; 16.0a's value sources)
    logging.getLogger('urllib3').setLevel(logging.INFO)
    
    return app

if __name__ == "__main__":
    import sys
    app = create_app()

    # Check for SSL certificate arguments
    use_ssl = False
    ssl_context = None

    # Simple command-line SSL support
    if '--cert' in sys.argv and '--key' in sys.argv:
        cert_idx = sys.argv.index('--cert')
        key_idx = sys.argv.index('--key')

        if cert_idx + 1 < len(sys.argv) and key_idx + 1 < len(sys.argv):
            cert_file = sys.argv[cert_idx + 1]
            key_file = sys.argv[key_idx + 1]
            ssl_context = (cert_file, key_file)
            use_ssl = True
            print(f"🔒 Running with HTTPS using cert: {cert_file}")

    # Get port from environment variable or default to 5000
    port = int(os.environ.get('PORT', 5000))

    if use_ssl:
        app.run(host="0.0.0.0", port=port, debug=app.config['DEBUG'], ssl_context=ssl_context)
    else:
        print("⚠️  Running without HTTPS - camera features may not work on mobile")
        print("   To enable HTTPS, generate certificates and run:")
        print("   python3 app.py --cert certs/cert.pem --key certs/key.pem")
        app.run(host="0.0.0.0", port=port, debug=app.config['DEBUG'])