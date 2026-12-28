import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';

const base = process.env.PORTFOLIO_PREVIEW ?? 'http://127.0.0.1:4321';
const screenshotDirectory = process.env.PORTFOLIO_SCREENSHOTS;
const channel = process.env.PORTFOLIO_BROWSER_CHANNEL || undefined;
const browser = await chromium.launch({ channel });

const pages = [
  { key: 'home', path: '/', title: 'Mert Yorulmaz', status: 200 },
  { key: 'vfx', path: '/work/ritual-vfx/', title: 'RitualVFX · Real-Time VFX', status: 200 },
  { key: 'weather', path: '/work/stylized-sky-weather/', title: 'Stylized Sky & Weather', status: 200 },
  { key: 'frontier', path: '/work/ritual-frontier/', title: 'Ritual Frontier', status: 200 },
];
const sizes = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 1000 },
  { width: 1920, height: 1080 },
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

      const response = await page.goto(new URL(path, base).href, { waitUntil: 'networkidle' });
      assert.equal(response?.status(), status, path);
      assert.equal(await page.locator('h1').count(), 1, path);
      assert.equal((await page.locator('h1').innerText()).replace(/\s+/g, ' '), title, path);

      const result = await page.evaluate(async () => {
        await document.fonts.ready;
        const images = [...document.images];
        for (const image of images) image.loading = 'eager';
        await Promise.all(images.map((image) => image.decode().catch(() => {})));
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          images: images.length,
          imagesWithAlt: images.filter((image) => image.alt.trim() || image.closest('[aria-hidden="true"]')).length,
          reducedMotion: getComputedStyle(document.documentElement).scrollBehavior === 'auto',
        };
      });

      assert.equal(result.overflow, 0, `Horizontal overflow on ${path} at ${viewport.width}px: ${result.overflow}px`);
      assert.equal(result.imagesWithAlt, result.images, `Missing image alt text on ${path}`);
      assert(result.reducedMotion, `reducedMotion check on ${path}`);

      const accessibility = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
      assert.deepEqual(
        accessibility.violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)]),
        [],
        `Axe violations on ${path} at ${viewport.width}px`
      );

      if (screenshotDirectory && (viewport.width === 390 || viewport.width === 1440)) {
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
      assert.deepEqual(errors, [], `Console/network errors on ${path}: ${errors.join(', ')}`);

      page.off('pageerror', onError);
      page.off('response', onResponse);
      results.push({ path, viewport: viewport.width, images: result.images, axeViolations: 0, horizontalOverflow: 0 });
    }
    await context.close();
  }

  // Interactive test: folder hover fan-out screenshot + scrubber tab switch + navigation
  const desk = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await desk.goto(base, { waitUntil: 'networkidle' });
  const firstFolder = desk.locator('.studio-folder').first();
  await firstFolder.scrollIntoViewIfNeeded();
  await firstFolder.hover();
  await desk.waitForTimeout(550);
  if (screenshotDirectory) {
    await desk.locator('.folders-section').screenshot({ path: join(screenshotDirectory, 'folders-hover-1440.jpg'), quality: 90 });
  }
  await desk.getByRole('tab', { name: '2 · Cross Cut' }).click();
  assert.equal(await desk.locator('[data-step-badge]').innerText(), '2 · Cross Cut');

  // Verify folder click -> case study -> back
  await firstFolder.click();
  await desk.waitForURL('**/work/ritual-vfx/');
  assert.equal(await desk.locator('h1').innerText(), 'RitualVFX · Real-Time VFX');

  // Check internal links, PDFs, social images, robots, sitemap, 404
  const found = new Set();
  for (const { path } of pages) {
    await desk.goto(new URL(path, base).href, { waitUntil: 'networkidle' });
    for (const href of await desk.locator('a[href]').evaluateAll((links) => links.map((l) => l.href))) found.add(href);
    const social = await desk.locator('meta[property="og:image"]').getAttribute('content');
    const preview = await desk.request.get(new URL(social, base).href);
    assert.equal(preview.status(), 200, 'Social preview image');
    assert.match(preview.headers()['content-type'], /^image\//);
  }
  for (const href of found) {
    const url = new URL(href);
    if (url.origin !== new URL(base).origin) continue;
    if (url.hash) {
      const fragment = url.hash.slice(1);
      url.hash = '';
      await desk.goto(url.href);
      assert(await desk.evaluate((id) => Boolean(document.getElementById(id)), fragment), href);
    } else {
      const target = await desk.request.get(href);
      assert.equal(target.status(), 200, href);
      if (url.pathname.endsWith('.pdf')) {
        assert.match(target.headers()['content-type'], /^application\/pdf/);
        assert.equal((await target.body()).subarray(0, 5).toString(), '%PDF-');
      }
    }
  }

  const missing = await desk.goto(new URL('/browser-check-missing-page/', base).href);
  assert.equal(missing?.status(), 404, 'Unknown routes must return 404');
  assert.equal(await desk.locator('h1').innerText(), 'Page not found');
  assert.equal(await desk.locator('meta[name="robots"]').getAttribute('content'), 'noindex, nofollow');
  assert.equal((await desk.request.get(new URL('/favicon.png', base).href)).status(), 200);
  assert.equal((await desk.request.get(new URL('/robots.txt', base).href)).status(), 200);
  assert.equal((await desk.request.get(new URL('/sitemap.xml', base).href)).status(), 200);
  await desk.close();

  console.table(results);
  console.log('ALL CHECKS PASSED: 4 routes x 4 viewports, Axe WCAG 2.2 AA, folder hover fan-out, 6-layer scrubber, PDFs, 404, robots & sitemap.');
} finally {
  await browser.close();
}
