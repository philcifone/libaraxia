// The showcase's own behaviour, on the app's common.js (registerActions and
// the data-click / data-change dispatcher, tabs, fitTitle, coverEdge):
//   - the appearance box: opening it, the style, accent and font cyclers,
//     light or dark
//   - an item page's 3D dialog, the app's book_detail.js "The item in 3D",
//     unchanged but for the gallery fallback (the showcase has none)
//   - the library card's chips, which press and unpress but save nothing

// --- Appearance (the cabinet's bottom row, Appearance.astro) ----------------
// Each choice goes straight onto <html> (the app's stylesheet does the rest)
// and into sessionStorage, which public/appearance.js reads back before the
// next page paints: it lasts while the tab is open, then it's gone. Picking
// Cyberpunk from another style plays its boot screen there and then, as the
// app's Appearance settings do (the app's cyberpunk.js).
const root = document.documentElement;
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

function saveAppearance(changes) {
    Object.assign(root.dataset, changes);
    try {
        const saved = JSON.parse(sessionStorage.getItem('appearance') || '{}');
        sessionStorage.setItem('appearance', JSON.stringify({ ...saved, ...changes }));
    } catch { /* storage blocked: this page only */ }
    syncThemeColor();                       // common.js: the phone's status bar
    showAppearance();
}

// Each cycler's title and label name what's on now, as the app's sidebar
// cyclers do (sidebar.js cycleLabel)
function cycleLabel(button) {
    const values = button.dataset.cycleValues.split(',');
    const names = button.dataset.cycleNames.split(',');
    const now = names[values.indexOf(root.dataset[button.dataset.cycle])] || names[0];
    const label = `${button.dataset.cycleWhat}: ${now}. Click for the next one`;
    button.title = label;
    button.setAttribute('aria-label', label);
    return now;
}
function showAppearance() {
    document.querySelectorAll('[data-cycle]').forEach(cycleLabel);
    fitHeadingBooks();
    document.fonts?.ready.then(fitHeadingBooks);   // a new font may still be loading
}

// The heading's books: as many as fit beside the title. "Library Catalog"
// is longer than the app's "Shelves", and its width changes with the font
// and the screen, so the books are placed one at a time, in the samples'
// order, on the side with more room left (each row filling from the case's
// side in toward the title). A book that would come within a gap of the
// title on both sides is left off, and a thinner one after it may still
// fit. Again on every appearance change and resize.
let headingBooks = null;            // every book, in the samples' order
function fitHeadingBooks() {
    const title = document.querySelector('.page-heading h1 > .page-title');
    const left = document.querySelector('.heading-books-left');
    const right = document.querySelector('.heading-books-right');
    if (!title || !left || !right) return;
    headingBooks ??= [...left.children, ...right.children];
    const GAP = 10;
    const edgeL = (title.previousElementSibling || title).getBoundingClientRect().left - GAP;
    const edgeR = title.getBoundingClientRect().right + GAP;
    headingBooks.forEach(b => { b.classList.remove('is-crowded'); b.remove(); });
    const roomL = () => edgeL - (left.children.length ? left.getBoundingClientRect().right : left.getBoundingClientRect().left);
    const roomR = () => (right.children.length ? right.getBoundingClientRect().left : right.getBoundingClientRect().right) - edgeR;
    // the left row grows rightward (append); the right row grows leftward
    // from the wall (prepend), so its first-placed book stays against it
    const tryOn = (group, book) => {
        if (group === left) left.append(book); else right.prepend(book);
        if ((group === left ? roomL() : roomR()) >= 0) return true;
        book.remove();
        return false;
    };
    for (const book of headingBooks) {
        // not the Shelf style: no shelf, so the rows take no room; stand them all
        if (left.getBoundingClientRect().height === 0) { tryOn(left, book) || left.append(book); continue; }
        const [first, second] = roomL() >= roomR() ? [left, right] : [right, left];
        if (!tryOn(first, book) && !tryOn(second, book)) {
            book.classList.add('is-crowded');
            left.append(book);
        }
    }
}
window.addEventListener('resize', fitHeadingBooks);
showAppearance();

// The appearance box under the top bar, opened and closed by the top bar's
// sliders button. Closed, its buttons are inert (out of the tab order and
// hidden from screen readers). Open or closed lasts for the tab's session,
// like the appearance itself; public/appearance.js puts an open box back
// before the page paints, so only a click eases it open or shut.
const drawer = document.getElementById('appearance-drawer');
const drawerToggle = document.querySelector('[data-click="toggleAppearance"]');
function showDrawer() {
    const open = 'appearanceOpen' in root.dataset;
    if (drawer) drawer.inert = !open;
    if (drawerToggle) {
        drawerToggle.setAttribute('aria-expanded', String(open));
        drawerToggle.setAttribute('aria-label', `${open ? 'Hide' : 'Show'} the appearance buttons`);
    }
}
showDrawer();

registerActions({
    toggleAppearance: () => {
        root.classList.add('appearance-animate');
        if ('appearanceOpen' in root.dataset) delete root.dataset.appearanceOpen;
        else root.dataset.appearanceOpen = '';
        try { sessionStorage.setItem('appearanceOpen', 'appearanceOpen' in root.dataset ? '1' : '0'); } catch { /* this page only */ }
        showDrawer();
    },
    // Step to the choice after the one in effect. The font cycler sets the
    // headings to the same, one font for the page, as the app's does.
    cycle: button => {
        const kind = button.dataset.cycle;
        const values = button.dataset.cycleValues.split(',');
        const was = root.dataset[kind];
        const next = values[(values.indexOf(was) + 1) % values.length];
        saveAppearance(kind === 'font' ? { font: next, heading: next } : { [kind]: next });
        const status = document.getElementById('cycle-status');
        if (status) status.textContent = `${button.dataset.cycleWhat}: ${cycleLabel(button)}`;
        if (kind === 'style' && next === 'cyberpunk') window.cyberpunkStart?.();
    },
    // The sun / moon: the other mode from the one in effect (while following
    // the system, the device's), as the app's sidebar toggle
    toggleMode: () => {
        const mode = root.dataset.mode;
        const effective = mode === 'system' ? (darkQuery.matches ? 'dark' : 'light') : mode;
        saveAppearance({ mode: effective === 'dark' ? 'light' : 'dark' });
    },
});

// --- The item in 3D (#item-3d) -------------------------------------------------
// Turned by dragging (with a little momentum), the arrow keys or the Front /
// Spine / Back buttons. Pure CSS 3D: the box's proportions are on it (--a,
// --dr) and its size comes from CSS; this sets the turn (--rx, --ry) and
// each face's light (--shade).

// A face's normal after the box's turn, dotted with the light: how lit it
// is (CSS: transform rotateX(rx) rotateY(ry), x right, y down, z to you).
function faceLight(normal, rxDeg, ryDeg) {
    const rx = rxDeg * Math.PI / 180, ry = ryDeg * Math.PI / 180;
    const [x, y, z] = normal;
    // rotateY, then rotateX
    const x1 = x * Math.cos(ry) + z * Math.sin(ry);
    const z1 = -x * Math.sin(ry) + z * Math.cos(ry);
    const y2 = y * Math.cos(rx) - z1 * Math.sin(rx);
    const z2 = y * Math.sin(rx) + z1 * Math.cos(rx);
    const L = [-0.35, -0.55, 1];
    const len = Math.hypot(...L);
    return (x1 * L[0] + y2 * L[1] + z2 * L[2]) / len;
}

// spine is the left side, side the right
const ITEM3D_FACES = {
    front: [0, 0, 1], back: [0, 0, -1], spine: [-1, 0, 0],
    side: [1, 0, 0], top: [0, -1, 0], bottom: [0, 1, 0],
};

const item3d = {
    rx: -8, ry: 28, vx: 0, vy: 0, target: null, frame: null, ready: false,
    reduced: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    dialog: () => document.getElementById('item-3d'),
    box: () => document.querySelector('#item-3d [data-item3d-box]'),

    // A record sleeve's four edges, and a VHS sleeve's top, are card in the
    // cover's own colour (common.js coverEdge reads it from the picture;
    // the box starts with the item's colour from the data file)
    colour() {
        const box = this.box();
        const cover = box.querySelector('[data-item3d-cover]');
        if (!box.matches('.item3d-sleeve, .item3d-tape, .item3d-paper') || !cover?.naturalWidth) return;
        const edge = coverEdge(cover);
        if (edge) box.style.setProperty('--edge', edge);
    },

    render() {
        const box = this.box();
        box.style.setProperty('--rx', `${this.rx}deg`);
        box.style.setProperty('--ry', `${this.ry}deg`);
        for (const [face, normal] of Object.entries(ITEM3D_FACES)) {
            const lit = Math.max(0, faceLight(normal, this.rx, this.ry));
            box.querySelector(`.item3d-${face}`).style.setProperty('--shade', (1 - (0.35 + 0.65 * lit)).toFixed(3));
        }
    },

    // Momentum after a drag, or easing to a Front / Spine / Back target
    tick() {
        this.frame = null;
        if (this.target !== null) {
            const gap = this.target - this.ry;
            const rgap = -6 - this.rx;
            if (Math.abs(gap) < 0.3 && Math.abs(rgap) < 0.3) {
                this.ry = this.target; this.target = null;
            } else {
                this.ry += gap * 0.14; this.rx += rgap * 0.14;
            }
        } else {
            this.ry += this.vy; this.rx = Math.max(-45, Math.min(45, this.rx + this.vx));
            this.vy *= 0.94; this.vx *= 0.9;
            if (Math.abs(this.vy) < 0.02 && Math.abs(this.vx) < 0.02) { this.vy = this.vx = 0; }
        }
        this.render();
        if (this.target !== null || this.vy || this.vx) this.frame = requestAnimationFrame(() => this.tick());
    },
    run() { if (!this.frame) this.frame = requestAnimationFrame(() => this.tick()); },

    turnTo(angle) {
        // The nearest way round to that face
        const target = angle + 360 * Math.round((this.ry - angle) / 360);
        this.vx = this.vy = 0;
        if (this.reduced()) { this.ry = target; this.rx = -6; this.render(); return; }
        this.target = target;
        this.run();
    },

    open() {
        const dialog = this.dialog();
        if (!this.ready) { this.setup(); this.ready = true; }
        this.colour();
        this.rx = -8; this.ry = 28;
        this.render();
        dialog.showModal();
        if (!this.reduced()) {        // a short turn to say "I move"
            this.ry = 70; this.render();
            this.turnTo(28);
        }
    },

    setup() {
        const dialog = this.dialog();
        const stage = dialog.querySelector('[data-item3d-stage]');
        let last = null, moved = 0;
        stage.addEventListener('pointerdown', event => {
            stage.setPointerCapture(event.pointerId);
            stage.classList.add('dragging');
            last = { x: event.clientX, y: event.clientY, t: performance.now() };
            moved = 0;
            this.target = null; this.vx = this.vy = 0;
        });
        stage.addEventListener('pointermove', event => {
            if (!last) return;
            const dx = event.clientX - last.x, dy = event.clientY - last.y;
            const dt = Math.max(1, performance.now() - last.t);
            moved += Math.abs(dx) + Math.abs(dy);
            this.ry += dx * 0.45;
            this.rx = Math.max(-45, Math.min(45, this.rx - dy * 0.3));
            // Speed in degrees per frame (~16 ms), for the momentum
            this.vy = dx * 0.45 * 16 / dt;
            this.vx = -dy * 0.3 * 16 / dt;
            last = { x: event.clientX, y: event.clientY, t: performance.now() };
            this.render();
        });
        const release = () => {
            if (!last) return;
            stage.classList.remove('dragging');
            // A pause before letting go means no fling
            if (performance.now() - last.t > 80 || this.reduced()) this.vx = this.vy = 0;
            last = null;
            this.run();
        };
        stage.addEventListener('pointerup', release);
        stage.addEventListener('pointercancel', release);
        // A click on the empty sheet (not a drag, not the box) closes it
        dialog.addEventListener('click', event => {
            if (event.target === stage && moved < 4) dialog.close();
        });
        document.addEventListener('keydown', event => {
            if (!dialog.open) return;
            const step = { ArrowLeft: [0, -15], ArrowRight: [0, 15], ArrowUp: [10, 0], ArrowDown: [-10, 0] }[event.key];
            if (!step) return;
            event.preventDefault();
            this.target = null;
            this.rx = Math.max(-45, Math.min(45, this.rx + step[0]));
            this.ry += step[1];
            this.render();
        });
    },
};

registerActions({
    // The cover opens the item in 3D
    openCover: () => item3d.open(),
    item3dTurn: el => item3d.turnTo(Number(el.dataset.angle)),
});

// --- The library card's chips ----------------------------------------------------
// A sample: they press as the app's do, and nothing is saved. A status is
// one of a group (the pressed one is the book's status); a collection
// presses on and off by itself.
registerActions({
    pickStatus: el => {
        el.closest('[role="group"]').querySelectorAll('.chip')
            .forEach(chip => chip.setAttribute('aria-pressed', String(chip === el)));
    },
    toggleChip: el => el.setAttribute('aria-pressed', String(el.getAttribute('aria-pressed') !== 'true')),
});
