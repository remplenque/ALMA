// Comprueba la versión de soyalma.cl (solo portada). Antes: npm run ver:portada
// Uso: CHROME_PATH=/ruta/a/chrome BASE_URL=http://localhost:8787 node scripts/portada.cjs
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const BASE = process.env.BASE_URL || 'http://localhost:8787';
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const problems = [], outside = [];
  for (const width of [320, 390, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
    page.on('request', (r) => { const u = new URL(r.url()); if (u.protocol.startsWith('http') && (u.origin !== new URL(BASE).origin || u.pathname.startsWith('/api'))) outside.push(r.url()); });
    for (const path of ['/', '/privacidad', '/terminos']) {
      await page.goto(BASE + path);
      await page.waitForSelector(path === '/' ? '.landing' : '.legal');
      const wide = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(wide <= width, `${path} a ${width}: ${wide}`);
    }
    for (const path of ['/login', '/vender', '/no-existe']) {
      await page.goto(BASE + path);
      await page.waitForSelector('.landing');
      assert.equal(new URL(page.url()).pathname, '/');
    }
    assert.equal(await page.getByText('Iniciar sesión').count(), 0);
    assert.ok(await page.locator('a[href^="mailto:contacto@soyalma.cl"]').count() >= 4);
    await page.locator('footer a[href="/privacidad"]').click();
    await page.waitForSelector('.legal');
    await page.close();
  }
  assert.deepEqual(problems, []);
  assert.deepEqual(outside, []);
  await browser.close();
  console.log('PASS Portada sola: 4 anchos, sin login ni app, sin errores ni llamadas a otros servicios');
})().catch((e) => { console.error(e); process.exit(1); });
