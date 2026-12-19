// Where the app is, and the links in its Markdown. The site lives in the
// app's repo (site/), so it reads the app's files where they are: the
// stylesheet, scripts and fonts under static/, the guide in docs/guide/,
// CHANGELOG.md at the root. Nothing is copied into the site's source.
//
// Plain JavaScript (.mjs), because astro.config.mjs imports it too.
import { readdirSync } from 'node:fs';
import { join, posix, resolve } from 'node:path';

// The repo's root: the folder above site/. npm runs every script from
// site/, so the working directory is the site's folder.
export const APP = resolve(process.cwd(), '..');
export const STATIC = join(APP, 'static');
export const GUIDE = join(APP, 'docs', 'guide');
export const CHANGELOG = join(APP, 'CHANGELOG.md');

// The app's files the site serves, as paths under static/ (output.css
// names its fonts as /static/fonts/..., so they keep the app's paths).
// Only these: the dev server and the build never reach the rest of static/,
// which holds everyone's uploads.
export const APP_FILES = [
    'css/output.css',
    'common.js',
    'cyberpunk.js',
    'icons/favicon.svg',
    // Every font a style or the Font cycler uses
    'fonts/young-serif',
    'fonts/outfit',
    'fonts/courier-prime',
    'fonts/audiowide',
    'fonts/vt323',
    'fonts/libre-baskerville',
    'fonts/eb-garamond',
    'fonts/literata',
    'fonts/jost',
];

const REPO_URL = 'https://github.com/philcifone/libaraxia/blob/main/';

// A link in the app's Markdown, as the site should have it. `from` is the
// file's folder in the repo ('docs/guide', or '' for CHANGELOG.md), so a
// relative link resolves as it does on GitHub:
//   another guide page  -> its page here, /docs/<page>/
//   CHANGELOG.md        -> /docs/changelog/
//   any other repo file -> that file on GitHub
// Absolute links and #anchors on the same page are left alone.
export function siteLink(target, from) {
    if (/^([a-z][a-z0-9+.-]*:|#|\/)/i.test(target)) return target;
    const [path, hash = ''] = target.split('#');
    const anchor = hash ? `#${hash}` : '';
    const repoPath = posix.normalize(posix.join(from, path));
    const page = repoPath.match(/^docs\/guide\/([\w-]+)\.md$/)?.[1];
    if (page && guidePages().includes(page)) return `/docs/${page}/${anchor}`;
    if (repoPath === 'CHANGELOG.md') return `/docs/changelog/${anchor}`;
    return `${REPO_URL}${repoPath}${anchor}`;
}

export const guidePages = () => readdirSync(GUIDE).filter(f => f.endsWith('.md')).map(f => f.slice(0, -3));

// Every Markdown link in a file's text, through siteLink()
export const siteLinks = (text, from) =>
    text.replace(/\]\(([^)\s]+)\)/g, (_, target) => `](${siteLink(target, from)})`);
