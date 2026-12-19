// Make the social card (what a shared link shows): open /social-card/ on
// the running dev server in the Shelf style, light mode, at 1200 x 630,
// and save the shot as public/social-card.png. Run it after changing the
// samples or the look, and commit the image.
//
//   npm run dev                      (in another terminal, or --background)
//   npm run social-card
//   SITE=http://host:4327 npm run social-card     (another server)
//
// Needs Playwright, which isn't a dependency of the site (it brings a
// browser): `npx playwright install chromium` once, with `npm i -D
// playwright`, or point PLAYWRIGHT at an install elsewhere.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
let chromium;
try {
    ({ chromium } = require(process.env.PLAYWRIGHT ?? 'playwright'));
} catch {
    console.error('Playwright not found: npm i -D playwright && npx playwright install chromium (or set PLAYWRIGHT=/path/to/node_modules/playwright)');
    process.exit(1);
}

const site = process.env.SITE ?? 'http://localhost:4327';
const out = join(here, '..', 'public', 'social-card.png');
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, colorScheme: 'light' })).newPage();
await page.goto(`${site}/social-card/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);                 // fonts and covers settle
await page.screenshot({ path: out, clip: { x: 0, y: 0, width: 1200, height: 630 } });
await browser.close();
console.log(`Saved ${out}`);
