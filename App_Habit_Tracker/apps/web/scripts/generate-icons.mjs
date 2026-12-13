// Renders icons/icon.svg into the PNG icons in public/ with the Chromium that the E2E
// tests already use, so no image library is needed. Run it after changing the SVG:
//   pnpm --filter @habit-tracker/web run icons
// and commit the PNGs it writes.
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const ICONS = [
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  { file: 'apple-touch-icon.png', size: 180 },
];

const root = new URL('..', import.meta.url);
const svg = await readFile(new URL('icons/icon.svg', root), 'utf8');
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  for (const { file, size } of ICONS) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    const html = `<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`;
    await page.setContent(html);
    await writeFile(
      new URL(`public/${file}`, root),
      await page.screenshot({ omitBackground: false }),
    );
    await page.close();
    console.log(`public/${file}`);
  }
} finally {
  await browser.close();
}
