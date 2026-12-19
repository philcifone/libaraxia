// Drawn placeholders for a sample item's photos: /covers/<slug>/front.svg,
// back.svg and (for the shapes that print one) spine.svg, built per item.
// Plain typeset faces in the item's `colour` and `ink` (src/data/items.ts),
// in its shape's proportions: a book, a VHS sleeve, a record sleeve, a CD
// case (its front with the hinge's bar down the left). A real photo in
// public/items/<slug>/ takes their place (src/lib/items.ts).
//
// An SVG shown as an <img> can't use the page's fonts, so Young Serif is
// embedded in each (about 36 KB).
import { readFileSync } from 'node:fs';
import { STATIC } from '../../../lib/repo.mjs';
import { join } from 'node:path';
import type { APIRoute, GetStaticPaths } from 'astro';
import { items, type Item } from '../../../data/items';
import { PRINTED, shapeOf, type Face } from '../../../lib/items';

export const getStaticPaths = (() =>
    items.flatMap(item => PRINTED[shapeOf(item)].map(face => ({ params: { slug: item.slug, face }, props: { item, face } })))
) satisfies GetStaticPaths;

const font = readFileSync(join(STATIC, 'fonts/young-serif/young-serif-latin.woff2')).toString('base64');
const H = 1000;     // every face is drawn 1000 units tall

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Break a title into lines of about `width` characters
function lines(text: string, width: number): string[] {
    const out: string[] = [];
    for (const word of text.split(' ')) {
        const last = out.length - 1;
        if (last >= 0 && (out[last] + ' ' + word).length <= width) out[last] += ' ' + word;
        else out.push(word);
    }
    return out;
}

// The font size at which `chars` capitals fill about `room` (Young Serif's
// capitals average about 0.72 em wide), no bigger than `max`
const fit = (room: number, chars: number, max: number) => Math.min(max, room / (chars * 0.72));

function svg(w: number, body: string, item: Item): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${H}" width="${w}" height="${H}">
<style>@font-face{font-family:"Young Serif";src:url(data:font/woff2;base64,${font}) format("woff2")}
text{font-family:"Young Serif",Georgia,serif;fill:${item.ink}}</style>
<rect width="${w}" height="${H}" fill="${item.colour}"/>
${body}
</svg>`;
}

// A block of centred lines: the title, broken to fit
function titleBlock(text: string, cx: number, room: number, cy: number, perLine: number, maxSize: number): string {
    const title = lines(text.toUpperCase(), perLine);
    const size = fit(room, Math.max(...title.map(l => l.length)), maxSize);
    const top = cy - (title.length - 1) * size * 0.55;
    const tspans = title.map((line, i) => `<tspan x="${cx}" y="${top + i * size * 1.1}">${esc(line)}</tspan>`).join('');
    return `<text text-anchor="middle" font-size="${size}" letter-spacing="${size * 0.04}">${tspans}</text>`;
}

function front(item: Item): string {
    const shape = shapeOf(item);
    const w = Math.round(item.aspect * H);
    // A CD case's front: the hinge's bar down the left, the booklet beside it
    const x0 = shape === 'jewel' ? w * 0.085 : 0;
    const cw = w - x0, cx = x0 + cw / 2;
    const by = item.creator.toUpperCase();
    const inset = Math.min(cw, H) * 0.05;
    const frame = `<rect x="${x0 + inset}" y="${inset}" width="${cw - 2 * inset}" height="${H - 2 * inset}" fill="none" stroke="${item.ink}" stroke-opacity=".55" stroke-width="3"/>`;
    const hinge = shape === 'jewel'
        ? `<rect width="${x0}" height="${H}" fill="#000" fill-opacity=".35"/><rect x="${x0 - 3}" width="3" height="${H}" fill="#fff" fill-opacity=".25"/>`
        : '';
    if (shape === 'book') {
        return svg(w, `${frame}
${titleBlock(item.title, cx, cw * 0.84, H * 0.36, 9, cw * 0.14)}
<line x1="${w * 0.38}" x2="${w * 0.62}" y1="${H * 0.62}" y2="${H * 0.62}" stroke="${item.ink}" stroke-width="3"/>
<text x="${cx}" y="${H * 0.86}" text-anchor="middle" font-size="${fit(cw * 0.8, by.length, cw * 0.07)}">${esc(by)}</text>`, item);
    }
    if (shape === 'tape') {
        // A rental-era sleeve: the director over the title, a format mark at the foot
        return svg(w, `${frame}
<text x="${cx}" y="${H * 0.16}" text-anchor="middle" font-size="${fit(cw * 0.8, by.length + 6, cw * 0.065)}">${esc(`A FILM BY ${by}`)}</text>
${titleBlock(item.title, cx, cw * 0.84, H * 0.42, 8, cw * 0.15)}
<rect x="${cx - cw * 0.14}" y="${H * 0.84}" width="${cw * 0.28}" height="${H * 0.06}" rx="${H * 0.012}" fill="none" stroke="${item.ink}" stroke-width="4"/>
<text x="${cx}" y="${H * 0.885}" text-anchor="middle" font-size="${H * 0.04}">VHS</text>`, item);
    }
    // An album: the artist over the title, square (or a CD's booklet)
    return svg(w, `${hinge}${frame}
<text x="${cx}" y="${H * 0.2}" text-anchor="middle" font-size="${fit(cw * 0.8, by.length, H * 0.08)}" letter-spacing="${H * 0.006}">${esc(by)}</text>
<line x1="${cx - cw * 0.1}" x2="${cx + cw * 0.1}" y1="${H * 0.28}" y2="${H * 0.28}" stroke="${item.ink}" stroke-width="3"/>
${titleBlock(item.title, cx, cw * 0.82, H * 0.56, 12, H * 0.12)}`, item);
}

function spine(item: Item): string {
    const w = Math.max(20, Math.round(item.depth * H));
    const size = Math.min(w * 0.42, 64);
    const name = item.media === 'book' ? item.creator.slice(item.creator.lastIndexOf(' ') + 1) : item.creator;
    const title = item.title.toUpperCase();
    return svg(w, `
<text transform="translate(${w / 2} ${H * 0.42}) rotate(90)" text-anchor="middle" dominant-baseline="central" font-size="${fit(H * 0.62, title.length, size)}" letter-spacing="${size * 0.05}">${esc(title)}</text>
<text transform="translate(${w / 2} ${H * 0.88}) rotate(90)" text-anchor="middle" dominant-baseline="central" font-size="${fit(H * 0.18, name.length, size * 0.7)}">${esc(name.toUpperCase())}</text>`, item);
}

function back(item: Item): string {
    const w = Math.round(item.aspect * H);
    const size = Math.min(w, H) * 0.05;
    const blurb = ['Placeholder back.', 'Put a photo of', 'the back in', `items/${item.slug}/`];
    const text = blurb.map((line, i) =>
        `<tspan x="${w / 2}" y="${H * 0.3 + i * size * 1.6}">${esc(line)}</tspan>`).join('');
    // A barcode, so it reads as the back of something bought
    const bw = Math.min(w, H) * 0.34, bh = H * 0.11, bx = w - bw - Math.min(w, H) * 0.1, by = H * 0.8;
    let bars = '';
    for (let x = bx + bw * 0.08, i = 0; x < bx + bw * 0.92; i++) {
        const thick = [2, 1, 3, 1, 1, 2][i % 6] * bw * 0.012;
        bars += `<rect x="${x.toFixed(1)}" y="${by + bh * 0.12}" width="${thick.toFixed(1)}" height="${bh * 0.7}" fill="#111"/>`;
        x += thick + bw * 0.018;
    }
    return svg(w, `
<rect width="${w}" height="${H}" fill="#000" fill-opacity=".14"/>
<text text-anchor="middle" font-size="${size}">${text}</text>
<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="#fff"/>${bars}`, item);
}

const DRAW: Partial<Record<Face, (item: Item) => string>> = { front, back, spine };

export const GET: APIRoute = ({ props }) =>
    new Response(DRAW[props.face as Face]!(props.item as Item), { headers: { 'Content-Type': 'image/svg+xml' } });
