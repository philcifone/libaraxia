// The Docs drawer: the guide's order and its catalog cards, and the
// changelog's entries. The text is the app's (docs/guide/ and CHANGELOG.md
// in this repo, read where they are); what a card says is worked out from
// it here:
//   title      the page's # heading
//   sections   its ## headings, which are the card's tracings
//   length     its words, at 230 a minute
// Only the order, the call number's cutter, the card's heading word and its
// short subtitle are set here: that's the showcase's own filing, not the
// guide's text.
import { readFileSync } from 'node:fs';
import { getCollection, type CollectionEntry } from 'astro:content';
import { CHANGELOG as CHANGELOG_FILE, siteLink } from './repo.mjs';

export interface DocCard {
    slug: string;
    href: string;
    title: string;
    head: string;               // the card's heading word: what the card is
    subtitle: string;
    call: string[];             // the call number, a line each
    sections: { text: string; slug: string }[];
    minutes: number;
    accession: string;          // its place in the catalog, as the app's 000731
}

// The shelf order, with each page's cutter, the card's heading word and
// its subtitle
const ORDER: [slug: string, cutter: string, head: string, subtitle: string][] = [
    ['about', 'ABO', 'About', 'what it does, and what to expect'],
    ['hosting', 'HOS', 'Hosting', 'install, configure, run, HTTPS, backups and upgrades'],
    ['lookups', 'LOO', 'Lookups', 'book sources, TMDb, Discogs, values, Audiobookshelf and email'],
    ['using', 'USI', 'Using it', 'shelves, adding, tracking, collections, imports and lending'],
    ['sharing', 'SHA', 'Sharing', 'friends, households and who sees what'],
    ['built', 'BUI', 'How it’s built', 'the stack, the data, security, tests and deploys'],
];
export const CHANGELOG = { href: '/docs/changelog/', title: 'Changelog', head: 'Changelog', subtitle: 'what changed, and when', call: ['LOG', 'CHA'] };

// GitHub's heading ids (github-slugger, which Astro's Markdown uses too):
// lower case, punctuation dropped, spaces to hyphens
export const slugify = (text: string) =>
    text.toLowerCase().trim().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');

const words = (md: string) => md.replace(/```[\s\S]*?```/g, '').split(/\s+/).filter(Boolean).length;

function card(entry: CollectionEntry<'guide'>, i: number): DocCard {
    const body = entry.body ?? '';
    const [, cutter, head, subtitle] = ORDER.find(([slug]) => slug === entry.id)!;
    const sections = [...body.matchAll(/^## (.+)$/gm)].map(m => ({ text: m[1].trim(), slug: slugify(m[1]) }));
    return {
        slug: entry.id,
        href: `/docs/${entry.id}/`,
        title: body.match(/^# (.+)$/m)?.[1].trim() ?? entry.id,
        head,
        subtitle,
        call: ['DOC', cutter],
        sections,
        minutes: Math.max(1, Math.round(words(body) / 230)),
        accession: String(i + 1).padStart(6, '0'),
    };
}

// The guide in order, with each page's entry for rendering
export async function guide() {
    const entries = await getCollection('guide');
    const ordered = ORDER.map(([slug]) => {
        const entry = entries.find(e => e.id === slug);
        if (!entry) throw new Error(`docs: no docs/guide/${slug}.md in the repo`);
        return entry;
    });
    return ordered.map((entry, i) => ({ entry, card: card(entry, i) }));
}

// --- The changelog --------------------------------------------------------------
// CHANGELOG.md: an intro, then "## <year>" and "- **YYYY-MM-DD** text" lines
export interface LogYear { year: string; entries: { date: string; text: string }[] }

export function changelog() {
    // Read on every call, so the dev server shows an edit on the next reload
    const changelogText = readFileSync(CHANGELOG_FILE, 'utf8');
    const intro = changelogText.split(/^## /m)[0].replace(/^# .+$/m, '').trim();
    const years: LogYear[] = [];
    for (const line of changelogText.split('\n')) {
        const year = line.match(/^## (\d{4})/);
        if (year) { years.push({ year: year[1], entries: [] }); continue; }
        const entry = line.match(/^- \*\*(\d{4}-\d{2}-\d{2})\*\* (.+)$/);
        if (entry && years.length) years.at(-1)!.entries.push({ date: entry[1], text: entry[2] });
    }
    return { intro, years, count: years.reduce((n, y) => n + y.entries.length, 0) };
}

// Inline Markdown in the changelog's short lines: links and bold, escaped
export function inline(md: string) {
    const esc = md.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return esc
        .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, url) => `<a href="${siteLink(url, '')}">${text}</a>`)
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}
