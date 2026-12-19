// Layout overflow finder, run in a real browser by tests/test_overflow.py.
// Evaluated as a function expression: page.evaluate(source) returns the list.
//
// "Overflow" is content that reaches outside the box meant to hold it: a sort
// select poking out of the catalog cabinet, a word wider than the column
// squeezed beside two buttons. Browsers allow it on purpose (overflow:
// visible is the default), so nothing errors; it only looks wrong.
//
// What counts as a box: the nearest ancestor you can see the edges of (a
// border, a background, a shadow). An element in normal flow (not absolutely
// positioned: dropdowns, badges and decorations are placed there on purpose)
// whose rectangle sticks out of that box by more than SLACK pixels is
// reported, and so is text wider than the element it sits in. An ancestor
// that clips (overflow other than visible) hides anything past it, so the
// walk stops there: a scrolling row is meant to be wider than its box.
//
// Each problem is reported once, at the outermost element that overflows,
// as {kind, el, box, by}: a short CSS-ish path for each and the pixels over.
() => {
  const SLACK = 2;
  const found = [];
  const seen = new Set();

  const style = el => getComputedStyle(el);

  // A short, readable name for an element: tag#id.class1.class2 (a few classes)
  const label = el => {
    if (!el || el === document.body) return 'body';
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    const classes = [...el.classList].filter(c => !c.includes(':')).slice(0, 3);
    if (classes.length) s += '.' + classes.join('.');
    for (const a of el.attributes) if (a.name.startsWith('data-') && a.name !== 'data-click') { s += `[${a.name}]`; break; }
    return s;
  };
  const path = el => {
    const parts = [];
    for (let e = el; e && e !== document.body && parts.length < 4; e = e.parentElement) parts.unshift(label(e));
    return parts.join(' > ');
  };

  const visible = el => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    const cs = style(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) return false;
    // .sr-only: a 1px clipped box for screen readers
    if (cs.position === 'absolute' && r.width <= 1 && r.height <= 1) return false;
    return true;
  };

  const isBox = el => {
    const cs = style(el);
    const border = ['Top', 'Right', 'Bottom', 'Left'].some(
      s => parseFloat(cs[`border${s}Width`]) > 0 && cs[`border${s}Style`] !== 'none' &&
           !cs[`border${s}Color`].endsWith(', 0)') && cs[`border${s}Color`] !== 'transparent');
    const bg = (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') ||
               cs.backgroundImage !== 'none';
    return border || bg || cs.boxShadow !== 'none';
  };

  const clips = el => {
    const cs = style(el);
    return cs.overflowX !== 'visible' || cs.overflowY !== 'visible' || cs.contain.includes('paint');
  };

  // Placed out of the flow on purpose (or inside something that is)
  const outOfFlow = el => {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const p = style(e).position;
      if (p === 'absolute' || p === 'fixed') return true;
    }
    return false;
  };

  // The nearest visible box around el, or null if a clipping ancestor comes first
  const boxOf = el => {
    for (let e = el.parentElement; e && e !== document.documentElement; e = e.parentElement) {
      // A box that clips scrolls or crops its content on purpose
      if (clips(e)) return null;
      if (isBox(e)) return e;
    }
    return null;
  };

  const over = (inner, outer) => Math.max(
    outer.left - inner.left, inner.right - outer.right,
    outer.top - inner.top, inner.bottom - outer.bottom);

  const report = (kind, el, box, by) => {
    // Only the outermost: skip el if an ancestor was already reported
    for (let e = el.parentElement; e; e = e.parentElement) if (seen.has(e)) return;
    seen.add(el);
    found.push({kind, el: path(el), box: box ? path(box) : 'viewport', by: Math.round(by)});
  };

  // The page itself must never scroll sideways
  const doc = document.documentElement;
  if (doc.scrollWidth > doc.clientWidth + 1) {
    found.push({kind: 'page scrolls sideways', el: 'html', box: 'viewport', by: doc.scrollWidth - doc.clientWidth});
  }

  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
    if (['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'OPTION', 'BR'].includes(el.tagName)) continue;
    if (el.closest('dialog:not([open]), [hidden], .hidden')) continue;
    // A closed <details> lays out only its <summary>
    const shut = el.closest('details:not([open])');
    if (shut && !el.closest('summary')) continue;
    if (!visible(el) || outOfFlow(el)) continue;

    const r = el.getBoundingClientRect();
    const box = boxOf(el);
    if (box) {
      const by = over(r, box.getBoundingClientRect());
      if (by > SLACK) { report('sticks out of its box', el, box, by); continue; }
    }

    // Text wider than its own element: a long word in a narrow column
    if (clips(el)) continue;
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const t = range.getBoundingClientRect();
      const by = Math.max(r.left - t.left, t.right - r.right);
      if (by > SLACK) { report('text wider than its element', el, null, by); break; }
    }
  }
  return found;
}
