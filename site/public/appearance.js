// The visitor's appearance, before the first paint: the style, accent,
// fonts and mode chosen in the appearance box (site.js), from
// sessionStorage, so they last through refreshes and new pages while the
// tab is open and are gone once it's closed. Nothing is sent anywhere.
// Without storage, or on a first visit, the page keeps its own: Shelf,
// green, the style's fonts, following the system's light or dark.
//
// And whether the appearance box under the top bar was left open, so it
// stays open from page to page without easing open again on each one.
//
// Also the visit's mark for Cyberpunk's boot screen (the app's cyberpunk.js
// boots once per login, keyed by <meta name="login-mark">): one per tab, so
// it boots once when Cyberpunk is chosen and not again on every page.
(() => {
    const root = document.documentElement;
    const KINDS = ['style', 'accent', 'font', 'heading', 'mode'];
    try {
        const saved = JSON.parse(sessionStorage.getItem('appearance') || '{}');
        for (const kind of KINDS) if (typeof saved[kind] === 'string') root.dataset[kind] = saved[kind];
        if (sessionStorage.getItem('appearanceOpen') === '1') root.dataset.appearanceOpen = '';
        let mark = sessionStorage.getItem('visitMark');
        if (!mark) {
            mark = String(Math.floor(Math.random() * 1e9));
            sessionStorage.setItem('visitMark', mark);
        }
        const meta = document.createElement('meta');
        meta.name = 'login-mark';
        meta.content = mark;
        document.head.append(meta);
    } catch { /* storage blocked: the defaults, and no boot screen */ }
})();
