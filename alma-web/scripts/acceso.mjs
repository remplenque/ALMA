import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const page = await browser.newPage({ baseURL: process.env.BASE_URL || "http://127.0.0.1:5173" });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  for (const width of [320, 390, 820, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ["/", "/login", "/login?modo=crear", "/privacidad", "/terminos"]) {
      await page.goto(path);
      await page.waitForSelector("h1");
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, path + " a " + width);
    }
  }
  console.log("PASS Portada, login, registro, privacidad y términos en cuatro anchos");
  await page.goto("/inventario");
  await page.waitForURL("**/login");
  await page.click(".back-home");
  await page.click(".choices button:has-text('Fiados')");
  await page.waitForSelector(".sample .ledger");
  assert.match(await page.innerText(".sample .ledger"), /Rosita/);
  await page.click(".actions a");
  const password = page.locator('input[type="password"]');
  const submit = () => page.click('button[type="submit"]');
  const logout = async () => {
    await page.click('[aria-label="Tu cuenta"]');
    await page.click('dialog[open] >> text=Cerrar sesión');
    await page.waitForSelector(".login");
  };
  await page.fill('[autocomplete="organization"]', "Almacén Norte");
  await page.fill('[autocomplete="given-name"]', "Rosa");
  await page.fill('[type="email"]', "rosa@example.org");
  await password.fill("solo-prueba");
  await submit();
  await page.waitForSelector(".face-btn");
  await page.goto("/hoy");
  assert.equal(await page.innerText(".store-meta strong"), "Almacén Norte");
  await logout();
  await page.click(".login-accounts button");
  await password.fill("incorrecta");
  await submit();
  await page.waitForSelector(".login-error");
  await password.fill("solo-prueba");
  await submit();
  await page.waitForSelector(".face-btn");
  await logout();
  await page.click(".back-home");
  await page.waitForSelector(".landing");
  const mails = await page.$$eval(".write-us", (links) => links.map((a) => a.href));
  assert.equal(mails.length, 5);
  assert.ok(mails.every((href) => href.startsWith("mailto:contacto@soyalma.cl?")));
  assert.doesNotMatch(await page.innerText(".landing"), /probar demo/i);
  await page.click('.landing header a[href="/login"]');
  await page.waitForSelector(".login");
  assert.doesNotMatch(await page.innerText(".login"), /demo/i);
  assert.deepEqual(errors, []);
  console.log("PASS Registro, persistencia, cierre, rechazo de clave incorrecta, reingreso y sin acceso a la demo");
} finally {
  await browser.close();
}
