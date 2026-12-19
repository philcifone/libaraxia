"""Layout overflow in a real browser: nothing sticks out of the box it sits in.

Opt-in, because it needs Playwright and a Chromium and takes a few minutes:

    pip install playwright && python -m playwright install chromium
    pytest -m browser                          # every style at every width
    pytest -m browser -k "shelf and 1440"      # one style, one width

(CHROMIUM_PATH=/path/to/chrome uses a Chromium you already have.) A plain
`pytest` deselects it (pytest.ini), so CI and the one-second run stay as
they are.

The app runs on a local port against the test's own database, seeded with
the awkward cases: long titles, a one-word title too wide for a phone, a
pending friend request and household invite, a loan, and the sorts with the
longest labels. Every GET page that answers with HTML (the same routes
test_pages.test_every_page_loads walks) loads at a phone, a tablet and a
desktop width in each style, and tests/overflow.js lists what overflows:
an element reaching outside its nearest visible box, text wider than its
element, or a page that scrolls sideways.
"""
import os
import pathlib
import threading

import pytest

from conftest import PASSWORD, add_book, add_review, add_user

sync_api = pytest.importorskip('playwright.sync_api')

pytestmark = pytest.mark.browser

FINDER = (pathlib.Path(__file__).parent / 'overflow.js').read_text()
WIDTHS = {'phone': 390, 'tablet': 768, 'desktop': 1440}
STYLES = ['house', 'classic', 'outrun', 'cyberpunk', 'shelf']


@pytest.fixture(scope='module')
def browser():
    with sync_api.sync_playwright() as p:
        try:
            b = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        except Exception as e:  # no browser downloaded for this Playwright version
            pytest.skip(f'no Chromium ({e.__class__.__name__}): python -m playwright install chromium')
        yield b
        b.close()


@pytest.fixture
def live_url(app, db_path):
    """The app on a free local port, in a thread, for this test's database."""
    from werkzeug.serving import make_server
    server = make_server('127.0.0.1', 0, app, threaded=True)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    yield f'http://127.0.0.1:{server.server_port}'
    server.shutdown()


def seed(db, people):
    """alice's view of a lived-in library, with the long and awkward cases."""
    alice, bob, carol = people['alice'], people['bob'], people['carol']
    book = add_book(db, alice, 'Dune', 'Frank Herbert')
    add_review(db, bob, book)
    add_book(db, alice, 'Antidisestablishmentarianism', 'A Very Long Author Name Indeed')
    add_book(db, alice, 'The Hitchhiker\'s Guide to the Galaxy: The Original Radio Scripts, '
                        'Collected and Annotated', 'Douglas Adams')
    db.execute("UPDATE books SET description = ? WHERE id = ?", ('A desert planet. ' * 80, book))
    video = db.execute(
        "INSERT INTO books (title, author, runtime_minutes, format, added_by, media_type) VALUES "
        "('Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb', 'Stanley Kubrick', "
        "95, 'VHS', ?, 'video')", (alice,)).lastrowid
    db.execute("INSERT INTO books (title, author, runtime_minutes, format, added_by, media_type) VALUES "
               "('The Fountainhead', 'King Vidor', 112, 'VHS', ?, 'video')", (alice,))
    record = db.execute(
        "INSERT INTO books (title, author, runtime_minutes, format, description, added_by, media_type) "
        "VALUES ('Blue', 'Joni Mitchell', 36, 'LP', 'A1 All I Want\nA2 My Old Man', ?, 'record')",
        (alice,)).lastrowid
    db.execute("INSERT INTO loans (book_id, lent_by, borrower_id, borrower_name, lent_at) "
               "VALUES (?, ?, ?, 'carol', '2026-01-01')", (book, alice, carol))
    # Something waiting on the notifications page (the friend request row
    # once squeezed its text into a one-word column on a phone)
    dave = add_user(db, 'bartholomew_q')
    db.execute("INSERT INTO friend_requests (sender_id, receiver_id, status) VALUES (?, ?, 'pending')",
               (dave, alice))
    db.execute("INSERT INTO household_invites (inviter_id, invitee_id) VALUES (?, ?)", (carol, alice))
    shelf = db.execute("INSERT INTO user_collections (user_id, name) VALUES (?, 'Favourites')", (alice,)).lastrowid
    db.execute('INSERT INTO collection_books (collection_id, book_id) VALUES (?, ?)', (shelf, book))
    db.commit()
    return {'id': book, 'book_id': book, 'collection_id': shelf, 'user_id': bob,
            'username': 'carol', 'status': 'read', 'which': 'mine'}, video, record


def html_pages(app, client, filled, video, record):
    """Every GET page that answers 200 with HTML, found with the test client
    first (the browser would choke on a download)."""
    from test_pages import SKIP
    urls = []
    for rule in app.url_map.iter_rules():
        if 'GET' in rule.methods and rule.endpoint not in SKIP:
            urls.append(rule.build({a: filled[a] for a in rule.arguments})[1])
    urls += [f'/videos/{video}', f'/records/{record}', f'/read/rate_review/{video}',
             # the sorts with the longest labels (the Shelf cabinet's bottom row)
             '/videos/?sort_by=runtime_minutes&sort_order=desc', '/records/?sort_by=runtime_minutes',
             '/books/?sort_by=page_count', '/books/?view=list',
             # tabs other than the first are hidden until chosen: open each
             # (common.js initTabs reads the hash)
             '/user/settings#account', '/user/settings#users', '/user/settings#households',
             '/user/settings#maintenance']
    pages = []
    for url in dict.fromkeys(urls):
        r = client.get(url)
        if r.status_code == 200 and r.mimetype == 'text/html':
            pages.append(url)
    return pages


@pytest.mark.parametrize('width', WIDTHS.values(), ids=WIDTHS.keys())
@pytest.mark.parametrize('style', STYLES)
def test_nothing_overflows(app, client, db, people, live_url, browser, style, width):
    filled, video, record = seed(db, people)
    db.execute('UPDATE users SET theme_style = ? WHERE id = ?', (style, people['alice']))
    db.commit()
    client.post('/auth/login', data={'email': 'alice@example.test', 'password': PASSWORD})
    pages = html_pages(app, client, filled, video, record)
    assert len(pages) > 35

    context = browser.new_context(viewport={'width': width, 'height': 900})
    page = context.new_page()
    page.goto(live_url + '/auth/login')
    page.fill('input[name=email]', 'alice@example.test')
    page.fill('input[name=password]', PASSWORD)
    page.click('button[type=submit]')
    page.wait_for_load_state('networkidle')
    assert '/auth/login' not in page.url, 'login failed'

    problems = []
    for url in pages:
        if '#' in url:                  # a new hash on the same page wouldn't reload it
            page.goto('about:blank')
        page.goto(live_url + url)
        page.wait_for_load_state('networkidle')
        for f in page.evaluate(FINDER):
            problems.append(f"{url}: {f['kind']} by {f['by']}px\n    {f['el']}\n    in {f['box']}")
    context.close()
    assert not problems, f'{len(problems)} overflowing at {width}px in {style}:\n' + '\n'.join(problems)
