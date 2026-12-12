import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';

const base = process.env.PORTFOLIO_PREVIEW ?? 'http://127.0.0.1:4321';
const screenshotDirectory = process.env.PORTFOLIO_SCREENSHOTS;
const channel = process.env.PORTFOLIO_BROWSER_CHANNEL || undefined;
const browser = await chromium.launch({ channel });
const workPath = '/work/stylized-sky-weather/';
const pages = [
  { key: 'home', path: '/', title: 'Mert Yorulmaz', status: 200 },
  { key: 'weather', path: workPath, title: 'Stylized Sky & Weather', status: 200 },
];
const sizes = [
  { width: 390, height: 844 }, { width: 768, height: 1024 },
  { width: 1440, height: 1000 }, { width: 1920, height: 1080 },
];
const results = [];

try {
  if (screenshotDirectory) await mkdir(screenshotDirectory, { recursive: true });

  for (const viewport of sizes) {
    const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
    const page = await context.newPage();
    for (const { key, path, title, status } of pages) {
      const errors = [];
      const onError = (error) => errors.push(error.message);
      const onResponse = (response) => {
        if (response.url().startsWith(base) && response.status() >= 400) errors.push(response.url());
      };
      page.on('pageerror', onError);
      page.on('response', onResponse);

      const response = await page.goto(new URL(path, base).href);
      assert.equal(response?.status(), status, path);
      assert.equal(await page.locator('h1').count(), 1, path);
      assert.equal((await page.locator('h1').innerText()).replace(/\s+/g, ' '), title, path);
      const result = await page.evaluate(async () => {
        await document.fonts.ready;
        const images = [...document.images];
        for (const image of images) image.loading = 'eager';
        await Promise.all(images.map((image) => image.decode()));
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          images: images.length,
          imagesWithAlt: images.filter((image) => image.alt.trim()).length,
          scripts: document.scripts.length,
          reducedMotion: getComputedStyle(document.documentElement).scrollBehavior === 'auto',
        };
      });
      assert.equal(result.overflow, 0, `${path} at ${viewport.width}px`);
      assert.equal(result.imagesWithAlt, result.images, `Image alt text on ${path}`);
      assert.equal(result.scripts, 0, `Unexpected browser JavaScript on ${path}`);
      assert(result.reducedMotion, path);

      const accessibility = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
      assert.deepEqual(accessibility.violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)]), [], path);

      if (screenshotDirectory) {
        await page.screenshot({ path: join(screenshotDirectory, `${key}-${viewport.width}.jpg`), fullPage: true, quality: 87 });
      }

      await page.keyboard.press('Tab');
      const skip = await page.locator('.skip').evaluate((link) => ({
        focused: document.activeElement === link,
        visible: link.getBoundingClientRect().top >= 0 && getComputedStyle(link).outlineStyle === 'solid',
      }));
      assert(skip.focused && skip.visible, `Visible skip link on ${path}`);
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'main', path);
      assert.deepEqual(errors, [], path);
      page.off('pageerror', onError);
      page.off('response', onResponse);
      results.push({ path, viewport: viewport.width, images: result.images, axeViolations: 0, horizontalOverflow: 0, scripts: 0 });
    }
    await context.close();
  }

  const page = await browser.newPage({ viewport: sizes[0] });
  await page.goto(base);
  await page.getByRole('navigation').getByRole('link', { name: 'Work', exact: true }).click();
  assert.equal(new URL(page.url()).hash, '#work');
  await page.getByRole('link', { name: 'Read the case study', exact: true }).click();
  assert.equal(new URL(page.url()).pathname, workPath);
  await page.getByRole('link', { name: 'Selected work', exact: true }).click();
  assert.equal(new URL(page.url()).hash, '#work');

  const found = new Set();
  for (const { path } of pages) {
    await page.goto(new URL(path, base).href);
    for (const href of await page.locator('a[href]').evaluateAll((links) => links.map((link) => link.href))) found.add(href);
    const social = await page.locator('meta[property="og:image"]').getAttribute('content');
    const preview = await page.request.get(new URL(social, base).href);
    assert.equal(preview.status(), 200, 'Social preview image');
    assert.match(preview.headers()['content-type'], /^image\//);
  }
  for (const href of found) {
    const url = new URL(href);
    if (url.origin !== new URL(base).origin) continue;
    if (url.hash) {
      const fragment = url.hash.slice(1);
      url.hash = '';
      await page.goto(url.href);
      assert(await page.evaluate((id) => Boolean(document.getElementById(id)), fragment), href);
    } else {
      const target = await page.request.get(href);
      assert.equal(target.status(), 200, href);
      if (url.pathname.endsWith('.pdf')) {
        assert.match(target.headers()['content-type'], /^application\/pdf/);
        assert.equal((await target.body()).subarray(0, 5).toString(), '%PDF-');
      }
    }
  }

  const missing = await page.goto(new URL('/browser-check-missing-page/', base).href);
  assert.equal(missing?.status(), 404, 'Unknown routes must return 404');
  assert.equal(await page.locator('h1').innerText(), 'Page not found');
  assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex, nofollow');
  const icon = await page.request.get(new URL('/favicon.png', base).href);
  assert.equal(icon.status(), 200);
  assert.match(icon.headers()['content-type'], /^image\/png/);
  assert.equal((await page.request.get(new URL('/robots.txt', base).href)).status(), 200);
  assert.equal((await page.request.get(new URL('/sitemap.xml', base).href)).status(), 200);
  await page.close();
  console.table(results);
  console.log('Keyboard skip, internal URLs, English/Turkish PDFs, social images, favicon, robots, sitemap and custom 404 passed.');
} finally {
  await browser.close();
}
