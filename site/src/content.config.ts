// The Docs drawer's guide pages: the app's own docs/guide/*.md, read where
// they are (this site lives in the app's repo, in site/). A small loader
// rather than Astro's glob(), so the links can be rewritten for the site
// before the Markdown is rendered: a link to another guide page becomes its
// page here, a link to any other repo file becomes GitHub's (src/lib/repo.mjs).
// No schema: the files have no front matter, so they read cleanly on GitHub;
// src/lib/docs.ts reads what it needs from the text itself.
import { defineCollection } from 'astro:content';
import type { Loader } from 'astro/loaders';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GUIDE, guidePages, siteLinks } from './lib/repo.mjs';

const guideLoader: Loader = {
    name: 'libaraxia-guide',
    load: async ({ store, renderMarkdown, watcher }) => {
        const loadAll = async () => {
            store.clear();
            for (const page of guidePages()) {
                const body = siteLinks(readFileSync(join(GUIDE, `${page}.md`), 'utf8'), 'docs/guide');
                store.set({ id: page, data: {}, body, rendered: await renderMarkdown(body) });
            }
        };
        await loadAll();
        // The dev server: an edit to the guide shows on the next reload
        watcher?.add(GUIDE);
        watcher?.on('all', (_event, file) => { if (file.startsWith(GUIDE)) loadAll(); });
    },
};

export const collections = {
    guide: defineCollection({ loader: guideLoader }),
};
