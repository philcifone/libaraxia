// @ts-check
import { defineConfig } from 'astro/config';
import { cpSync, createReadStream, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_FILES, CHANGELOG, STATIC } from './src/lib/repo.mjs';

const TYPES = {
    '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain',
};

// The app's own look, straight from the repo (src/lib/repo.mjs APP_FILES):
// the dev server answers /static/<file> from ../static, and the build
// copies the same files into dist/static/. Nothing else under static/ is
// reachable (a path is checked against the list after resolving it, so
// ../ can't climb out), so uploads and the rest of the repo stay private
// even with the dev server open to the LAN.
function appStatic() {
    const allowed = rel => {
        const file = resolve(STATIC, rel);
        return APP_FILES.some(p => file === resolve(STATIC, p) || file.startsWith(resolve(STATIC, p) + sep)) ? file : null;
    };
    return {
        name: 'libaraxia-app-static',
        hooks: {
            'astro:server:setup': ({ server }) => {
                server.middlewares.use((req, res, next) => {
                    const path = decodeURIComponent((req.url ?? '').split('?')[0]);
                    if (!path.startsWith('/static/')) return next();
                    const file = allowed(path.slice('/static/'.length));
                    if (!file || !statSync(file, { throwIfNoEntry: false })?.isFile()) return next();
                    res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
                    createReadStream(file).pipe(res);
                });
                // An edit to the changelog reloads the page (the guide's
                // loader watches its own files, src/content.config.ts)
                server.watcher.add(CHANGELOG);
                server.watcher.on('change', file => {
                    if (file === CHANGELOG) server.ws.send({ type: 'full-reload' });
                });
            },
            'astro:build:done': ({ dir }) => {
                const out = join(fileURLToPath(dir), 'static');
                for (const p of APP_FILES) cpSync(join(STATIC, p), join(out, p), { recursive: true });
            },
        },
    };
}

// https://astro.build/config
export default defineConfig({
    // The site's address, for the social card and canonical links
    // (SITE_URL overrides it, for a test build somewhere else)
    site: process.env.SITE_URL || 'https://libaraxia.com',
    // Every page is a folder (/story/, /books/infinite-jest/)
    trailingSlash: 'always',
    // The dev toolbar would sit over the page being worked on
    devToolbar: { enabled: false },
    integrations: [appStatic()],
    markdown: {
        // Code blocks in the Docs take the page's colours (site.css), not a
        // highlighter theme's
        syntaxHighlight: false,
    },
    server: {
        host: '0.0.0.0',    // reachable over the LAN
        port: 4327,         // 4321-4326 are taken by the other dev servers
    },
});
