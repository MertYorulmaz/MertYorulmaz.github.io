import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const [name, title, subtitle, capture] = process.argv.slice(2);
const cards = name ? [[name, title, subtitle, capture]] : [
  ['portfolio', 'Mert Yorulmaz', 'Software Developer', 'src/assets/weather/ringed-night.webp'],
  ['weather', 'Stylized Sky & Weather', 'Devotia 3D · Unreal Engine 5', 'src/assets/weather/ringed-sunset.webp'],
];

await mkdir('public/social', { recursive: true });
const font = await readFile('node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2', 'base64');
const browser = await chromium.launch({ channel: process.env.PORTFOLIO_BROWSER_CHANNEL || undefined });

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(`<style>
    @font-face {font-family: Instrument;src:url(data:font/woff2;base64,${font})}
    * {box-sizing:border-box} body {margin:0;background:#f4f2e8;color:#192720}
    .frame {height:536px;margin:47px 52px;border-block:1px solid #b9c1b3;display:grid;align-items:center;grid-template-columns:1fr 1.28fr;gap:32px}
    h1 {font:400 86px/.87 Instrument,Georgia,serif;letter-spacing:-.025em;margin:0 0 22px}
    p {font:600 21px/1.45 Arial,sans-serif;margin:0;color:#45574b}
    img {display:block;width:100%;border:1px solid #b9c1b3;padding:8px}
  </style><div class="frame"><div><h1></h1><p></p></div><img alt=""></div>`);
  for (const [slug, heading, label, file] of cards) {
    if (!/^[a-z\d-]+$/.test(slug) || !heading || !label || !file) {
      throw new Error('Usage: npm run social -- slug "Title" "Subtitle" capture.webp');
    }
    const data = await readFile(file, 'base64');
    await page.evaluate(async ({ heading, label, data }) => {
      document.querySelector('h1').textContent = heading;
      document.querySelector('p').textContent = label;
      const image = document.querySelector('img');
      image.src = 'data:image/webp;base64,' + data;
      await image.decode();
      await document.fonts.ready;
    }, { heading, label, data });
    await page.screenshot({ path: `public/social/${slug}.jpg`, quality: 88 });
  }
  if (!name) {
    await page.setViewportSize({ width: 96, height: 96 });
    await page.setContent(`<style>
      @font-face {font-family:Instrument;src:url(data:font/woff2;base64,${font})}
      body {margin:0;display:grid;place-items:center;height:100vh;background:#223e31;color:#f4f2e8;font:53px/1 Instrument,serif;letter-spacing:-.08em}
      span {color:#ebf2af}
    </style><div>MY<span>.</span></div>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: 'public/favicon.png' });
  }
} finally {
  await browser.close();
}
