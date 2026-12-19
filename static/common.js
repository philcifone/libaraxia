// Helpers shared by every page. Loaded in <head> by templates/base.html,
// before any page script, so everything here is a plain global.
//
//   getCSRFToken()          the page's CSRF token
//   getCSRFHeaders()        fetch headers with the token and a JSON body type
//   addCSRFToFormData(fd)   append the token to a FormData
//   escapeHtml(text)        escape for innerHTML / template literals
//   coverSrc(url)           img src for a cover, remote ones via the server
//   showFlashMessage(category, message, autoDismiss = true)
//   confirmDialog(message, {ok, danger}) -> Promise<boolean>   (styled confirm())
//   confirmSubmit(form, event, message, options)                (confirm in a submit handler)
//   dismissFlash(element)   close the flash message containing element
//   <div data-read-more>    long text clamped with a "Read more" toggle (below)
//   noCoverHtml(title, author, {size, box, ring, media, format, faces, shape, discFront})  placeholder for a book with no cover
//   progressRingHtml(share)  the Audiobookshelf progress ring on a cover (0 to 1)

'use strict';

// --- CSRF -------------------------------------------------------------------

// base.html puts the token in <meta name="csrf-token">. A hidden csrf_token
// input is checked first so a form's own token wins if a page has both.
function getCSRFToken() {
    const tokenInput = document.querySelector('input[name="csrf_token"]');
    if (tokenInput) return tokenInput.value;
    const tokenMeta = document.querySelector('meta[name="csrf-token"]');
    if (tokenMeta) return tokenMeta.content;
    console.warn('CSRF token not found');
    return null;
}

function getCSRFHeaders() {
    return {
        'X-CSRFToken': getCSRFToken(),
        'Content-Type': 'application/json',
    };
}

function addCSRFToFormData(formData) {
    const token = getCSRFToken();
    if (token) formData.append('csrf_token', token);
    return formData;
}

// --- Escaping ---------------------------------------------------------------

// Use for anything that goes into innerHTML or a template literal, including
// attribute values (quotes are escaped too).
function escapeHtml(text) {
    return String(text ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
}

// --- Images -----------------------------------------------------------------

// The src to use for a cover URL. Remote covers (Google Books, Open Library
// search results) go through the server's /books/thumbnail proxy, so the
// browser never contacts those hosts and the CSP can keep img-src 'self'.
function coverSrc(url) {
    if (!url) return '/static/no-cover.svg';
    return /^https?:\/\//i.test(url) ? '/books/thumbnail?url=' + encodeURIComponent(url) : url;
}

// --- Shrinking photos before upload ----------------------------------------------
// A phone photo is 5 to 15 MB; on a weak mobile signal it took longer than
// gunicorn's 30 s worker timeout just to arrive, and the upload died as an
// "Internal Server Error" (prod, 2026-11-21: WORKER TIMEOUT in sock.recv).
// The server keeps at most 2400 px anyway (cover_crop.STAGE_MAX, photos
// 2000), so the browser scales it down first: about 0.5 to 1 MB, upright
// (browsers apply the EXIF rotation when drawing), and with no EXIF, so the
// phone's GPS position never leaves it either.
//
// Opt in with data-shrink="<longest side in px>" on an <input type="file">.
// A capture-phase listener takes the change event first, swaps the shrunk
// files into the input, and fires `change` again, so every other handler
// (previews, the crop tool, the photo and avatar uploads, a plain form
// submit) sees only the small file. Anything that can't be decoded here
// (HEIC outside Safari, a broken file) is sent as it was; the server judges.

// The size to scale (w, h) to so its longest side is at most `max`; null
// when it already fits. Pure, tested under node (tests/test_shrink_js.py).
function shrinkSize(w, h, max) {
    if (!(w > 0 && h > 0 && max > 0) || Math.max(w, h) <= max) return null;
    const scale = max / Math.max(w, h);
    return [Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale))];
}

// Over this a file is re-encoded even when its pixels already fit
const SHRINK_BYTES = 1.5 * 1024 * 1024;

async function shrinkImageFile(file, max) {
    // GIFs may be animated; small files aren't worth a second lossy encode
    if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
    const url = URL.createObjectURL(file);
    try {
        const img = await new Promise((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = reject;
            el.src = url;
        });
        const size = shrinkSize(img.naturalWidth, img.naturalHeight, max);
        if (!size && file.size <= SHRINK_BYTES) return file;
        const [w, h] = size || [img.naturalWidth, img.naturalHeight];
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        // PNG keeps its transparency (a disc cut out elsewhere); the rest is a photo
        const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const blob = await new Promise(resolve => canvas.toBlob(resolve, type, 0.92));
        if (!blob || blob.size >= file.size) return file;
        const name = file.name.replace(/\.[^.]*$/, '') + (type === 'image/png' ? '.png' : '.jpg');
        return new File([blob], name, { type, lastModified: file.lastModified });
    } catch (err) {
        return file;
    } finally {
        URL.revokeObjectURL(url);
    }
}

const shrinkRefired = new WeakSet();     // our own re-fired events, let through

window.addEventListener('change', async event => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'file' || !input.dataset.shrink) return;
    if (shrinkRefired.has(event) || !input.files?.length) return;
    event.stopImmediatePropagation();
    const max = parseInt(input.dataset.shrink, 10);
    const form = input.form;
    // Hold a submit until the swap is done, so the big file is never sent
    form?.setAttribute('data-shrinking', '');
    try {
        const files = await Promise.all(Array.from(input.files).map(f => shrinkImageFile(f, max)));
        const transfer = new DataTransfer();
        files.forEach(f => transfer.items.add(f));
        input.files = transfer.files;
    } catch (err) {
        console.error('Shrinking the upload failed; sending it as it is', err);
    } finally {
        form?.removeAttribute('data-shrinking');
    }
    const again = new Event('change', { bubbles: true });
    shrinkRefired.add(again);
    input.dispatchEvent(again);
}, true);

// A submit while a photo is still being shrunk (a second at most) waits for it
window.addEventListener('submit', event => {
    const form = event.target;
    if (!form.hasAttribute?.('data-shrinking')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const submitter = event.submitter;
    const retry = () => form.hasAttribute('data-shrinking')
        ? setTimeout(retry, 100) : form.requestSubmit(submitter || undefined);
    retry();
}, true);

// --- Camera -------------------------------------------------------------------

// Why the barcode scanner can't use the camera here, or null if it can.
// Browsers only offer the camera (navigator.mediaDevices) on a secure origin:
// https://, or http://localhost. Plain http:// over the LAN has none, which
// otherwise surfaces as a cryptic "getUserMedia is not defined".
function cameraUnavailableReason() {
    if (!window.isSecureContext) {
        return 'The camera needs a secure connection. Open this site over https:// '
             + '(or on localhost) to scan barcodes, or type the ISBN instead.';
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return "This browser doesn't offer camera access. Type the ISBN instead.";
    }
    return null;
}

// --- Flash messages ---------------------------------------------------------
// Server-side flashes are rendered by templates/_flash_messages.html; this
// adds the same markup for messages raised from JS, and handles closing.

const FLASH_DISMISS_TIME = 5000; // ms before a message closes itself

function flashBackground(category) {
    // Colours live in styles.css (.flash-*), shared with _flash_messages.html
    if (category === 'success') return 'flash-success';
    if (category === 'warning') return 'flash-warning';
    if (['danger', 'error'].includes(category)) return 'flash-error';
    return 'flash-info';
}

function dismissFlash(element) {
    const flashMessage = element.closest('.flash-message');
    if (!flashMessage) return;
    flashMessage.classList.remove('animate-slide-in');
    flashMessage.classList.add('animate-slide-out');
    setTimeout(() => flashMessage.remove(), 300); // matches the animation
}

function scheduleFlashDismiss(flashMessage) {
    // A message with a link stays until closed or the next page
    if (flashMessage.hasAttribute('data-flash-keep')) return;
    // Behind the Cyberpunk boot screen (cyberpunk.js, 5 s): count from when
    // it's gone, or the message closes before anyone could read it
    if (document.documentElement.dataset.boot) {
        document.addEventListener('cyberpunk:booted', () => scheduleFlashDismiss(flashMessage), { once: true });
        return;
    }
    setTimeout(() => {
        if (flashMessage.isConnected) dismissFlash(flashMessage);
    }, FLASH_DISMISS_TIME);
}

function showFlashMessage(category, message, autoDismiss = true) {
    let container = document.getElementById('flash-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'flash-container';
        container.className = 'fixed top-4 inset-x-4 sm:left-auto sm:right-4 z-50 space-y-2 sm:max-w-md';
        document.body.appendChild(container);
    }

    const flashDiv = document.createElement('div');
    flashDiv.className = 'flash-message mb-2 px-4 py-3 rounded-lg '
        + `flex items-start gap-3 animate-slide-in ${flashBackground(category)}`;
    flashDiv.setAttribute('role', 'status');
    flashDiv.innerHTML = `
        <div class="flex-1"></div>
        <button type="button" data-dismiss-flash
                class="flex-shrink-0 opacity-80 hover:opacity-100 transition-opacity"
                aria-label="Close message">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
            </svg>
        </button>`;
    flashDiv.querySelector('.flex-1').textContent = message;
    container.appendChild(flashDiv);

    if (autoDismiss) scheduleFlashDismiss(flashDiv);
}

// One delegated listener instead of an onclick on every close button, so the
// markup needs no inline handlers (a CSP without 'unsafe-inline' forbids them).
document.addEventListener('click', event => {
    const button = event.target.closest('[data-dismiss-flash]');
    if (button) dismissFlash(button);
});

document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.flash-message').forEach(scheduleFlashDismiss);
});

// --- Declarative event handlers -----------------------------------------------
// Replaces inline onclick=/onchange=/onsubmit= attributes, which a
// Content-Security-Policy without 'unsafe-inline' refuses to run.
//
//   <form data-confirm="Delete this?">        ask (styled dialog) before submitting
//   <button data-confirm="Sure?">             ask before the click acts
//     optional data-confirm-ok="Yes, delete" (button label; a dangerous one
//     otherwise says "Yes, <its danger word>", yesLabel) and
//     data-confirm-danger="true|false" (red button; guessed from the wording)
//   <button data-click="saveBio">             calls the registered saveBio
//   <input data-change="uploadAvatar">        ... on change
//   <form data-submit="startSearch">          ... on submit
//   <img data-fallback-src="/static/x.svg">   swapped in if the image fails
//
// A handler is called as handler(element, event); arguments it needs come from
// the element's data- attributes. Page scripts register their handlers with
// registerActions({ name: fn, ... }). Names are looked up in that registry
// only, never evaluated, so markup can't call arbitrary functions.

const pageActions = Object.create(null);

// Built-in actions any page can use without a script of its own.
//   <button data-click="toggleHidden" data-target="panel-id">
//   <button data-click="showModal" data-target="dialog-id">
pageActions.toggleHidden = el => document.getElementById(el.dataset.target)?.classList.toggle('hidden');
pageActions.showModal = el => document.getElementById(el.dataset.target)?.showModal();

// Submit a POST form built on the fly (for a button that isn't inside a form).
// fields: {name: value}; the CSRF token is added.
function postForm(action, fields = {}) {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = action;
    for (const [name, value] of Object.entries({ csrf_token: getCSRFToken(), ...fields })) {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = name;
        input.value = value ?? '';
        form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
}

function registerActions(actions) {
    Object.assign(pageActions, actions);
}

function runAction(element, attribute, event) {
    const name = element.dataset[attribute];
    const action = pageActions[name];
    if (!action) {
        console.error(`No action registered for data-${attribute}="${name}"`);
        return;
    }
    action(element, event);
}

// --- Page tabs (ROADMAP 14c) ---------------------------------------------------
// The ARIA tabs pattern for a page split into sections (Profile, Admin
// Settings). Markup, all server-rendered:
//
//   <div data-tabs>
//     <div data-tab-row hidden> ... <div role="tablist" aria-label="...">
//       <button type="button" role="tab" id="tab-x" aria-controls="x" class="tab">X</button> ...
//     </div> ... </div>
//     <div role="tabpanel" id="x" aria-labelledby="tab-x"> ... </div> ...
//   </div>
//
// The tab row is _shelves.html tab_row() (the catalog cabinet's drawers in
// Shelf; a bare [role="tablist"] child, hidden itself, works too).
// Without JS the tab bar stays hidden and every panel shows, stacked. The
// open tab is the URL hash (#x); a hash naming something inside a panel
// (#library-backups) opens that panel and scrolls to it, so old links still
// land. Arrow keys, Home and End move between tabs (roving tabindex).
function initTabs(root) {
    const list = root.querySelector(':scope > [role="tablist"], :scope > [data-tab-row] [role="tablist"]');
    if (!list) return;
    const row = list.closest('[data-tab-row]') ?? list;     // what stays hidden without JS
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
    if (!tabs.length || panels.includes(null)) return;

    function select(index, { focus = false, remember = false } = {}) {
        tabs.forEach((tab, i) => {
            const on = i === index;
            tab.setAttribute('aria-selected', String(on));
            tab.tabIndex = on ? 0 : -1;
            panels[i].hidden = !on;
        });
        if (focus) tabs[index].focus();
        // replaceState: the hash changes without a jump or a history entry
        if (remember) history.replaceState(null, '', '#' + panels[index].id);
    }

    // The panel the hash names, or holds; scrolls to an element inside one
    function fromHash() {
        const id = decodeURIComponent(window.location.hash.slice(1));
        const target = id && document.getElementById(id);
        const index = target ? panels.findIndex(panel => panel.contains(target)) : -1;
        if (index < 0) return false;
        select(index);
        // The browser scrolled while every panel showed: go again, to the
        // element, or to the tab bar for a panel
        (target === panels[index] ? root : target).scrollIntoView({ block: 'start' });
        return true;
    }

    row.hidden = false;
    if (!fromHash()) select(0);
    tabs.forEach((tab, i) => tab.addEventListener('click', () => select(i, { remember: true })));
    list.addEventListener('keydown', event => {
        const i = tabs.indexOf(document.activeElement);
        if (i < 0) return;
        const next = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length,
                       Home: 0, End: tabs.length - 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        select(next, { focus: true, remember: true });
    });
    window.addEventListener('hashchange', fromHash);
}

document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-tabs]').forEach(initTabs);
});

// --- Styled confirm --------------------------------------------------------------
// A replacement for window.confirm(): a native <dialog> (focus moves into it,
// Esc cancels) styled as a card. Resolves true for OK, false otherwise.
//
//   if (!await confirmDialog('Remove this?')) return;
//
// Destructive wording (delete, remove, leave, ...) gets a red OK button with
// focus on Cancel; pass {danger: false} or {ok: 'Label'} to override.
const DANGER_WORDS = /\b(delete|remove|leave|stop|erase|cannot be undone)\b/i;

// A dangerous confirm's button says what it does ("Yes, delete"), never a
// bare OK: from the message's first danger word, or "Yes, continue".
function yesLabel(message) {
    const word = (DANGER_WORDS.exec(message) || [])[1];
    return word && !/undone/i.test(word) ? `Yes, ${word.toLowerCase()}` : 'Yes, continue';
}

function confirmDialog(message, { ok, danger = DANGER_WORDS.test(message) } = {}) {
    ok = ok || (danger ? yesLabel(message) : 'OK');
    let dialog = document.getElementById('confirm-dialog');
    if (!dialog) {
        dialog = document.createElement('dialog');
        dialog.id = 'confirm-dialog';
        dialog.className = 'confirm-dialog card bg-secondary text-content-primary rounded-lg';
        dialog.innerHTML = `
            <form method="dialog" class="p-5 space-y-5">
                <p class="confirm-message whitespace-pre-line"></p>
                <div class="flex justify-end gap-3">
                    <button value="cancel" class="confirm-cancel px-4 py-2 bg-primary hover:bg-primary-hover text-content-primary rounded-lg btn btn-outline">Cancel</button>
                    <button value="ok" class="confirm-ok px-4 py-2 text-on-accent rounded-lg btn"></button>
                </div>
            </form>`;
        document.body.appendChild(dialog);
    }
    dialog.querySelector('.confirm-message').textContent = message;
    const okButton = dialog.querySelector('.confirm-ok');
    okButton.textContent = ok;
    okButton.classList.toggle('bg-red-600', danger);
    okButton.classList.toggle('hover:bg-red-700', danger);
    okButton.classList.toggle('bg-accent', !danger);
    okButton.classList.toggle('hover:bg-accent-hover', !danger);

    dialog.returnValue = '';
    dialog.showModal();
    (danger ? dialog.querySelector('.confirm-cancel') : okButton).focus();
    return new Promise(resolve => {
        dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true });
    });
}

function confirmOptions(el) {
    const options = {};
    if (el.dataset.confirmOk) options.ok = el.dataset.confirmOk;
    if (el.dataset.confirmDanger) options.danger = el.dataset.confirmDanger === 'true';
    return options;
}

// For a submit handler that must ask first. The dialog can't block the way
// confirm() did, so the first submit is stopped; on OK the form is submitted
// again (requestSubmit keeps the clicked button's name/value and runs the
// handlers again), and that second pass is let through. Returns true on the
// second pass, false while asking.
//
//   form.addEventListener('submit', e => { if (!confirmSubmit(form, e, 'Sure?')) return; ... });
function confirmSubmit(form, event, message, options = {}) {
    if (form.dataset.confirmed) {
        delete form.dataset.confirmed;
        return true;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    const submitter = event.submitter;
    confirmDialog(message, options).then(ok => {
        if (!ok) return;
        form.dataset.confirmed = '1';
        if (submitter && submitter.form === form) form.requestSubmit(submitter);
        else form.requestSubmit();
    });
    return false;
}

// data-confirm runs in the capture phase, before any other click/submit
// handler, so a cancelled confirmation stops everything that would follow.
// A confirmed click is replayed with el.click() and let through.
document.addEventListener('click', event => {
    const el = event.target.closest('[data-confirm]');
    if (!el || el.tagName === 'FORM') return;
    if (el.dataset.confirmed) {
        delete el.dataset.confirmed;
        return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    confirmDialog(el.dataset.confirm, confirmOptions(el)).then(ok => {
        if (!ok) return;
        el.dataset.confirmed = '1';
        el.click();
    });
}, true);

document.addEventListener('submit', event => {
    const form = event.target;
    if (form.dataset.confirm === undefined) return;
    confirmSubmit(form, event, form.dataset.confirm, confirmOptions(form));
}, true);

document.addEventListener('click', event => {
    const el = event.target.closest('[data-click]');
    if (el) runAction(el, 'click', event);
});

document.addEventListener('change', event => {
    const el = event.target.closest('[data-change]');
    if (el) runAction(el, 'change', event);
});

document.addEventListener('submit', event => {
    if (event.target.dataset.submit) runAction(event.target, 'submit', event);
});

// Image load errors don't bubble, but they can be caught on the way down.
document.addEventListener('error', event => {
    const img = event.target;
    if (img.tagName !== 'IMG') return;
    // A grid cover whose file is missing: the plain title binding, as for no cover
    const box = img.classList.contains('book-cover-img') ? img.closest('.cover-box') : null;
    if (box) {
        // A movie card already carries the printed label the store rack
        // shows (.rack-print, _book_grid.html): make it the placeholder
        // rather than adding a second one beside it.
        const print = box.parentElement.querySelector('.rack-print');
        if (print) {
            print.classList.remove('rack-print');
            box.remove();
        } else {
            // keeping the box's type and faces, and the Audiobookshelf
            // ring if the cover had one
            const ring = box.querySelector('.abs-ring');
            box.outerHTML = noCoverHtml(img.alt, img.dataset.author || '', {
                ring: ring ? Number(ring.dataset.absRing) / 100 : null,
                media: box.dataset.media, format: box.dataset.format,
                faces: box.getAttribute('style'),
                // a disc whose file failed is a plain binding, not a disc
            });
        }
        return;
    }
    if (img.dataset.fallbackSrc && !img.dataset.fellBack) {
        img.dataset.fellBack = '1';   // only once, in case the fallback fails too
        img.src = img.dataset.fallbackSrc;
        return;
    }
    img.dataset.loaded = '1';         // stop the skeleton shimmer either way
}, true);

// Grid covers shimmer until loaded (img.book-cover-img in styles.css). Load
// doesn't bubble either; this listener is in place before any <img> exists,
// since common.js loads in <head>.
document.addEventListener('load', event => {
    if (event.target.tagName === 'IMG') event.target.dataset.loaded = '1';
}, true);

// A cover picture's box: the JS twin of cover_img() in templates/_covers.html
// (keep the two in step). src is the uploads path as stored; alt and author
// are escaped here. author sets data-author, which the load-error handler
// above uses to title the placeholder it swaps in. media, format and faces
// make it the item's box in Shelf (boxAttrsHtml); ring is the
// Audiobookshelf progress, 0 to 1.
function coverBoxHtml(src, alt, imgClass, { author = null, ring = null, media = null, format = null, faces = null, shape = null } = {}) {
    const authorAttr = author === null ? '' : ` data-author="${escapeHtml(author)}"`;
    return `<span class="cover-box"${boxAttrsHtml({ media, format, faces, shape })}><img src="/static/${escapeHtml(src)}" alt="${escapeHtml(alt)}"${authorAttr}`
         + ` class="${imgClass}"><span class="cover-sheen" aria-hidden="true"></span>${progressRingHtml(ring)}</span>`;
}

// A cover box's attributes: the twin of _covers.html box_attrs() (keep the
// two in step). data-media and data-format, which the Shelf style's box
// rules key on, data-shape="disc" for a bare disc (card_json's `shape`: no
// box), and the top and side photos (--face-top / --face-side, as
// card_json's `faces`) as its style. Nothing without a media type.
function boxAttrsHtml({ media = null, format = null, faces = null, shape = null } = {}) {
    const type = media ? ` data-media="${escapeHtml(media)}" data-format="${escapeHtml(format || '')}"` : '';
    const disc = shape ? ` data-shape="${escapeHtml(shape)}"` : '';
    return type + disc + (faces ? ` style="${escapeHtml(faces)}"` : '');
}

// The Audiobookshelf progress ring: _covers.html progress_ring()'s twin
// (keep the two in step). `share` is 0 to 1; nothing for none or 0. The
// only value in it is a number, so the string is safe as HTML.
function progressRingHtml(share) {
    const value = Number(share);
    if (!(value > 0)) return '';
    const pct = Math.max(1, Math.min(100, Math.round(value * 100)));
    return `<svg class="abs-ring" viewBox="0 0 36 36" aria-hidden="true" data-abs-ring="${pct}">`
         + `<title>${pct} % in Audiobookshelf</title>`
         + '<circle class="abs-ring-disc" cx="18" cy="18" r="18"/>'
         + `<circle class="abs-ring-arc" cx="18" cy="18" r="11" pathLength="100" stroke-dasharray="${pct} 100"/></svg>`;
}

// --- A cover's edge colour (Shelf) ------------------------------------------
// The average of a cover's outer rows and columns, as "r g b" for rgb(),
// or null when the canvas can't read it. A record sleeve is card in that
// colour: the 3D view's edges (book_detail.js) and, below, a vinyl's thin
// flat box on the grid and the item page (styles.css, "vinyl sleeve").
function coverEdge(img) {
    if (!img?.naturalWidth) return null;
    try {
        const c = document.createElement('canvas');
        c.width = c.height = 24;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const px = ctx.getImageData(0, 0, c.width, c.height).data;
        let r = 0, g = 0, b = 0, n = 0;
        for (let y = 0; y < c.height; y++) {
            for (let x = 0; x < c.width; x++) {
                if (x > 0 && x < c.width - 1 && y > 0 && y < c.height - 1) continue;
                const i = (y * c.width + x) * 4;
                r += px[i]; g += px[i + 1]; b += px[i + 2]; n++;
            }
        }
        return `${r / n | 0} ${g / n | 0} ${b / n | 0}`;
    } catch {
        return null;
    }
}

// A vinyl sleeve's flat box takes its cover's edge colour (--edge on its
// .cover-box; Phil, 2026-11-16). Every record that isn't a CD or a
// cassette, wherever its box is shown (the box carries its type:
// cover_img item=). Images load at any time (grids add cards as you
// scroll), so a capture-phase load listener catches each.
const VINYL_COVER = '.cover-box[data-media="record"]:not([data-format="CD"], [data-format="Cassette"]) > img';
function paintVinylEdge(img) {
    if (!(img instanceof HTMLImageElement) || !img.matches(VINYL_COVER)) return;
    const edge = coverEdge(img);
    if (edge) img.parentElement.style.setProperty('--edge', edge);
}
if (document.documentElement.dataset.style === 'shelf') {
    document.addEventListener('load', event => paintVinylEdge(event.target), true);
    document.addEventListener('DOMContentLoaded', () => {
        document.querySelectorAll(VINYL_COVER).forEach(img => { if (img.complete) paintVinylEdge(img); });
    });
}

// --- No cover -----------------------------------------------------------------
// The JS twin of templates/_no_cover.html (keep the two in step): a plain
// binding with the title on it, for cards built in script.
function noCoverHtml(title, author, { size = 'md', box = 'w-full h-full', ring = null, media = null, format = null, faces = null, shape = null, discFront = null } = {}) {
    // A DVD or CD with no cover photo and a picked Disc front shows that
    // disc (card_json's disc_front), as _no_cover.html does
    if (discFront) {
        return `<div class="no-cover-disc relative ${box}"${boxAttrsHtml({ media, format, faces, shape })} aria-hidden="true">`
             + `<img src="/static/${escapeHtml(discFront)}" alt="" class="w-full h-full object-contain">${progressRingHtml(ring)}</div>`;
    }
    const titleHtml = title ? `<span class="no-cover-title">${escapeHtml(title)}</span>` : '';
    const authorHtml = title && author && size !== 'sm'
        ? `<span class="no-cover-author">${escapeHtml(author)}</span>` : '';
    const long = title && title.length > 30 ? ' no-cover-long' : '';   // as _no_cover.html
    return `<div class="no-cover no-cover-${size}${long} ${box}"${boxAttrsHtml({ media, format, faces })} aria-hidden="true">`
         + `${titleHtml}${authorHtml}${progressRingHtml(ring)}</div>`;
}

// --- Read more ---------------------------------------------------------------
// Long text (book descriptions, reviews) is clamped to a few lines with a
// fade, and a "Read more" button opens it. The button is only shown when the
// text really overflows, so short reviews don't get a useless toggle.
//
//   <div data-read-more>
//     <div class="read-more-text">...</div>
//     <button type="button" class="read-more-toggle" data-click="toggleReadMore"
//             aria-expanded="false" hidden>Read more</button>
//   </div>
//
// The height is animated by setting max-height to the measured scrollHeight
// (you can't transition to "none"), then dropping the limit once it's open so
// a later resize doesn't cut the text off.
function initReadMore(root = document) {
    root.querySelectorAll('[data-read-more]').forEach(box => {
        const text = box.querySelector('.read-more-text');
        const toggle = box.querySelector('.read-more-toggle');
        if (!text || !toggle || box.dataset.expanded) return;
        const clipped = text.scrollHeight > text.clientHeight + 2;
        text.classList.toggle('is-clipped', clipped);
        toggle.hidden = !clipped;
    });
}

function toggleReadMore(toggle) {
    const box = toggle.closest('[data-read-more]');
    const text = box.querySelector('.read-more-text');
    const opening = !box.dataset.expanded;

    text.style.maxHeight = text.scrollHeight + 'px';
    if (opening) {
        box.dataset.expanded = '1';
        text.classList.remove('is-clipped');
        const unclamp = () => { if (box.dataset.expanded) text.style.maxHeight = 'none'; };
        // No transition with reduced motion, so no transitionend either.
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) unclamp();
        else text.addEventListener('transitionend', unclamp, { once: true });
    } else {
        delete box.dataset.expanded;
        void text.offsetHeight;          // commit the pixel height before shrinking
        text.style.maxHeight = '';       // back to the CSS clamp
        text.classList.add('is-clipped');
    }
    toggle.setAttribute('aria-expanded', String(opening));
    toggle.textContent = opening ? 'Show less' : 'Read more';
}

registerActions({ toggleReadMore: el => toggleReadMore(el) });
document.addEventListener('DOMContentLoaded', () => initReadMore());
// Web fonts can change line breaks after DOMContentLoaded; measure again.
window.addEventListener('load', () => initReadMore());

// ---------------------------------------------------------------------------
// The shelf grid you were last on (16.0, Phil 2026-11-14: a sorted grid
// lost its sort when you went back to it by the item page's crumb, not the
// Back button). A library grid (#book-container[data-remember-grid]: yours,
// the household's, a friend's, Movies and Music) keeps its address, sort,
// filters and search included, per media type for this tab
// (sessionStorage); a section crumb (crumbs(..., grid=type), _icons.html)
// then points there instead of the bare shelf. Saved on pagehide too, in
// case the address changed after load. Storage can be blocked: the crumb
// then keeps its plain link.

const lastGridKey = type => `libaraxia:last-grid:${type}`;

document.addEventListener('DOMContentLoaded', () => {
    const grid = document.querySelector('#book-container[data-remember-grid]');
    if (grid) {
        const save = () => {
            try { sessionStorage.setItem(lastGridKey(grid.dataset.media), location.pathname + location.search); }
            catch (e) { /* storage blocked */ }
        };
        save();
        window.addEventListener('pagehide', save);
    }
    document.querySelectorAll('a[data-grid-crumb]').forEach(link => {
        let url = null;
        try { url = sessionStorage.getItem(lastGridKey(link.dataset.gridCrumb)); } catch (e) { /* storage blocked */ }
        // Only a path on this site ("/..." but not "//host")
        if (url && url.startsWith('/') && !url.startsWith('//')) link.href = url;
    });
});


// An item's heading (_item_heading.html: the item page, Rate & review):
// a long title (Dr. Strangelove's 69 characters) wraps to six lines at
// text-4xl on a phone and pushes the details off the screen. Step the
// heading down a Tailwind size at a time until the title itself (not the
// subtitle, which has its own size) wraps to MAX_TITLE_LINES or fewer.
// Most titles never leave text-4xl. getClientRects() on an inline span
// returns one rect per line box, so it counts the rendered lines directly.
// A single long word ("Fountainhead" on a phone) can't wrap at all and runs
// out of the heading's box instead, so a line wider than the heading also
// steps down; at the smallest size such a word breaks (break-words).
const TITLE_SIZES = ['text-4xl', 'text-3xl', 'text-2xl'];
const MAX_TITLE_LINES = 3;

function fitTitle() {
    const heading = document.querySelector('[data-fit-title]');
    const text = heading && heading.querySelector('[data-fit-title-text]');
    if (!text) return;
    heading.classList.remove('break-words');
    for (const size of TITLE_SIZES) {
        heading.classList.remove(...TITLE_SIZES);
        heading.classList.add(size);
        const lines = [...text.getClientRects()];
        const right = heading.getBoundingClientRect().right;
        const fits = lines.every(r => r.right <= right + 1);
        if (lines.length <= MAX_TITLE_LINES && fits) return;
    }
    // Still over at the smallest size: leave it there rather than shrink
    // further, and let a word too long for the line break.
    heading.classList.add('break-words');
}

// common.js loads in <head>: fit once the page has parsed
document.addEventListener('DOMContentLoaded', fitTitle);
// Wrapping depends on the web font (Young Serif is wider than the fallback)
// and on the width, so fit again once fonts load and after a resize or rotation.
if (document.fonts) document.fonts.ready.then(fitTitle);
let fitTitleFrame = 0;
window.addEventListener('resize', () => {
    cancelAnimationFrame(fitTitleFrame);
    fitTitleFrame = requestAnimationFrame(fitTitle);
});

// ---- The phone's status bar colour (2026-11-22) -----------------------------
// <meta name="theme-color"> tints the status bar of the home-screen app (and
// Android Chrome's address bar). base.html starts it at Gruvbox dark; this
// sets it to the page's own background, so it matches every style, mode and
// palette. Again after Appearance or a cycler changes them (sidebar.js calls
// it) and when the device switches light/dark while Mode follows the system.
function syncThemeColor() {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta || !document.body) return;
    // A see-through body (Cyberpunk draws its grid behind it) shows <html>'s
    // background, so take the first of the two that has a colour
    const clear = c => !c || c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c);
    const bg = [document.body, document.documentElement]
        .map(el => getComputedStyle(el).backgroundColor)
        .find(c => !clear(c));
    if (bg) meta.content = bg;
}
document.addEventListener('DOMContentLoaded', syncThemeColor);
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncThemeColor);
