import { expect, firefox, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const event = '/activities/lingang-th03';
const longEvent = '/activities/第五届东方南堂界遇';
const art = '/activities/jiyouying-vi';

test('public HTML supports a no-script journey from homepage to school and event', async ({ browser, browserName, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  try {
    const page = await context.newPage();
    await page.goto('/en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('main h1')).toHaveCount(1);
    if (browserName !== 'firefox') {
      await expect(page.locator('.field-poster')).toHaveAttribute('src', '/estuary-field/poster.svg');
    }
    await page.locator('#schools .crest-tile[href="/en/schools/tongji"]').click();
    await expect(page).toHaveURL(/\/en\/schools\/tongji$/);
    await expect(page.locator('main h1')).toContainText('Tongji');
    await page.locator(`main a[href="/en${art}"]`).first().click();
    await expect(page).toHaveURL(/\/en\/activities\/jiyouying-vi$/);
    await expect(page.locator('#program')).toBeVisible();
    await page.goto('/ja' + event);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.locator('.poster-viewer-trigger')).toHaveAttribute('href', /\/content\/activities\//);
    await expect(page.locator('#activity-announcements details')).not.toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('Firefox loads the static artwork when scripting is disabled in browser preferences', async ({ browserName, baseURL }) => {
  test.skip(browserName !== 'firefox', 'Verify the native Firefox noscript parser with network events');
  const engine = await firefox.launch({ firefoxUserPrefs: { 'javascript.enabled': false } });
  try {
    const page = await engine.newPage({ baseURL });
    const artwork = page.waitForResponse(response => response.url().endsWith('/estuary-field/poster.svg'));
    await page.goto('/en');
    expect((await artwork).status()).toEqual(200);
  } finally {
    await engine.close();
  }
});

test('school and original poster dialogs retain and restore keyboard focus', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const tile = page.locator('#schools .crest-tile[href="/schools/fudan"]');
  await tile.focus();
  await tile.press('Enter');
  const school = page.getByRole('dialog');
  await expect(school).toBeVisible();
  await expect(school.locator('.sm-close')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('dialog[open]')) ||
    document.activeElement === document.body)).toBeTruthy();
  await page.keyboard.press('Escape');
  await expect(school).toHaveCount(0);
  await expect(tile).toBeFocused();

  await page.goto(event);
  const poster = page.locator('.poster-viewer-trigger');
  await poster.focus();
  await poster.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog').locator('a[href]')).toHaveAttribute('href', /\/content\/activities\//);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(poster).toBeFocused();
});

test('activity archive filter works by keyboard and survives reload', async ({ page }) => {
  await page.goto('/activities');
  const picker = page.locator('.year-trigger');
  await picker.focus();
  await picker.press('ArrowDown');
  const listbox = page.getByRole('listbox');
  await expect(listbox).toBeVisible();
  await expect(listbox.getByRole('option', { selected: true })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  const option = await page.evaluate(() => document.activeElement?.textContent?.match(/\d{4}/)?.[0]);
  expect(option).toMatch(/^\d{4}$/);
  await page.keyboard.press('Enter');
  await expect(listbox).toBeHidden();
  await expect(picker).toBeFocused();
  await expect(page).toHaveURL(new RegExp('year=' + option));
  await page.reload();
  await expect(picker).toContainText(option);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  await page.getByRole('searchbox').fill('东方');
  await expect(page).toHaveURL(/q=/);
  await page.reload();
  await expect(page.getByRole('searchbox')).toHaveValue('东方');
  await expect(page.locator('.poster-card').first()).toBeVisible();
});

test('narrow, dark and reduced motion layouts preserve poster and readable detail', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto(longEvent);
  const brand = page.locator('.site-brand-svg use.scta-logo-dark');
  await expect.poll(() => brand.evaluate(el => el.getBBox().width)).toBeGreaterThan(0);
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page.locator('.poster-viewer-img')).toBeVisible();
  const poster = await page.locator('.poster-viewer-img').evaluate(img => ({
    fit: getComputedStyle(img).objectFit,
    visual: img.clientWidth / img.clientHeight,
    source: img.naturalWidth / img.naturalHeight,
    horizontalOverflow: document.documentElement.scrollWidth - innerWidth,
  }));
  expect(poster.fit).not.toEqual('cover');
  expect(poster.horizontalOverflow).toBeLessThanOrEqual(1);
  expect(Math.abs(poster.visual - poster.source)).toBeLessThan(0.03);
  if (process.env.SCTA_SCREENSHOTS) {
    await page.screenshot({ path: process.env.SCTA_SCREENSHOTS + '/' + info.project.name + '-dark-detail.png' });
  }
  await page.emulateMedia({ media: 'print', colorScheme: 'light' });
  await expect(page.locator('main h1')).toBeVisible();
});

test('WebGL failure leaves the map fallback and standard school links usable', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : original.call(this, type, ...args);
    };
  });
  const buffers = [];
  page.on('request', request => { if (request.url().includes('/estuary-field/') && request.url().endsWith('.bin')) buffers.push(request.url()); });
  await page.goto('/ja');
  await expect(page.locator('.field-wrap > img.field-poster')).toBeVisible();
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page.locator('#schools a[href="/ja/schools/fudan"]')).toBeVisible();
  expect(buffers).toHaveLength(0);
});

test('Chromium stops drawing offscreen and recovers from a lost graphics context', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Software WebGL context for resource lifecycle checks');
  await page.addInitScript(() => {
    window.sctaDrawCalls = 0;
    const original = WebGL2RenderingContext.prototype.drawArraysInstanced;
    WebGL2RenderingContext.prototype.drawArraysInstanced = function (...params) {
      window.sctaDrawCalls++;
      return original.apply(this, params);
    };
  });
  await page.goto('/');
  const canvas = page.locator('.ef-canvas');
  await expect(canvas).toBeAttached();
  await expect.poll(() => page.evaluate(() => window.sctaDrawCalls)).toBeGreaterThan(0);
  const animation = page.locator('.hero-motion');
  await animation.click();
  await page.waitForTimeout(200);
  const paused = await page.evaluate(() => window.sctaDrawCalls);
  await page.waitForTimeout(350);
  expect(await page.evaluate(() => window.sctaDrawCalls)).toBe(paused);
  await animation.click();
  await expect.poll(() => page.evaluate(() => window.sctaDrawCalls)).toBeGreaterThan(paused);
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await expect.poll(() => page.locator('.field-wrap').evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThan(0);
  await page.waitForTimeout(350);
  const idle = await page.evaluate(() => window.sctaDrawCalls);
  await page.waitForTimeout(350);
  expect(await page.evaluate(() => window.sctaDrawCalls)).toBe(idle);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => window.sctaDrawCalls)).toBeGreaterThan(idle);
  await canvas.evaluate(el => {
    window.sctaGpuLoss = el.getContext('webgl2').getExtension('WEBGL_lose_context');
    window.sctaGpuLoss.loseContext();
  });
  await expect(page.locator('.field-wrap > img.field-poster')).toBeVisible();
  await page.evaluate(() => window.sctaGpuLoss.restoreContext());
  await expect(page.locator('.field-wrap.live .ef-canvas')).toBeVisible();
});

test('public templates meet automated WCAG rules in both color schemes', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'One full axe pass for each theme and template');
  test.setTimeout(120_000);
  const samples = ['/', '/en/activities', '/ja' + event, art, '/en/schools', '/schools/fudan',
    '/ja/schools/sspu', '/about', '/activities-library', '/ja/activities-library/你比我猜', '/en/unknown-archive-item'];
  const findings = [];
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    for (const url of samples) {
      await page.goto(url);
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      for (const rule of result.violations) findings.push({ scheme, url, id: rule.id, impact: rule.impact,
        nodes: rule.nodes.map(node => ({ target: node.target, reason: node.failureSummary })) });
    }
  }
  await info.attach('axe-findings', { body: JSON.stringify(findings, null, 2), contentType: 'application/json' });
  expect(findings.map(({scheme,url,id,nodes}) => ({scheme,url,id,targets:nodes.slice(0,3).map(n=>n.target)}))).toEqual([]);
});
