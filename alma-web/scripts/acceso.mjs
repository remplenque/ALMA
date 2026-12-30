// Recorre portada, login, panel admin y una cuenta nueva.   npm run test:acceso (con npm run dev corriendo)
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { LOCAL_ACCOUNTS } from "./base-local.mjs";

const [ADMIN, DEMO] = LOCAL_ACCOUNTS;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const baseURL = process.env.BASE_URL || "http://127.0.0.1:5173";
const errors = [];
const open = async (options) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 1366, height: 900 }, ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on("pageerror", (error) => errors.push(error.message));
  return page;
};
const enter = async (page, email, password) => {
  await page.goto("/login");
  await page.fill('[type="email"]', email);
  await page.fill('.login-card [autocomplete="current-password"]', password);
  await page.click('button[type="submit"]');
};
const fits = async (page, where) => {
  for (const width of [320, 390, 820, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `${where} a ${width}`);
  }
};

try {
  const page = await open();
  for (const path of ["/", "/login", "/privacidad", "/terminos"]) {
    await page.goto(path);
    await page.waitForSelector("h1");
    await fits(page, path);
  }
  console.log("PASS Portada, login, privacidad y términos en cuatro anchos");

  // Sin registro: solo se puede entrar o escribirnos
  await page.goto("/inventario");
  await page.waitForURL("**/login");
  assert.equal(await page.locator(".login-card input").count(), 2);
  assert.match(await page.getAttribute(".login-ask a", "href"), /^mailto:contacto@soyalma\.cl\?/);
  await page.click(".back-home");
  await page.click(".choices button:has-text('Fiados')");
  await page.waitForSelector(".sample .ledger");
  assert.match(await page.innerText(".sample .ledger"), /Rosita/);
  const mails = await page.$$eval(".write-us, .landing header .sign", (links) => links.map((a) => a.href));
  assert.ok(mails.length >= 5 && mails.every((href) => href.startsWith("mailto:contacto@soyalma.cl?")));
  assert.doesNotMatch(await page.innerText(".landing"), /crear (mi )?cuenta|probar demo/i);
  console.log("PASS Sin crear cuenta: la portada y el login llevan a escribirnos por la demo");

  // El admin crea la cuenta de un local
  const admin = await open();
  await enter(admin, ADMIN.email, "incorrecta");
  await admin.waitForSelector(".login-error");
  await enter(admin, ADMIN.email, ADMIN.password);
  await admin.waitForSelector(".adm-row");
  const email = `rosa${Date.now()}@example.org`;
  const shop = `Almacén Norte ${Date.now() % 100000}`;
  await admin.click("text=Crear cuenta");
  await admin.fill('dialog[open] [placeholder="Almacén La Esquina"]', shop);
  await admin.fill('dialog[open] [placeholder="Rosa"]', "Rosa");
  await admin.fill('dialog[open] [type="email"]', email);
  const password = await admin.inputValue("#adm-pass");
  assert.match(password, /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
  await admin.click('dialog[open] button[type="submit"]');
  await admin.waitForSelector("dialog[open] .adm-creds");
  assert.match(await admin.innerText("dialog[open] .adm-creds"), new RegExp(password));
  await admin.click('dialog[open] >> text="Listo"');
  await fits(admin, "panel admin");
  await admin.setViewportSize({ width: 1366, height: 900 });
  console.log("PASS El admin entra a su panel y crea una cuenta con clave para entregar");

  // El local entra desde otro navegador y parte vacío
  const rosa = await open();
  await rosa.clock.install({ time: new Date("2026-12-30T11:00:00") });
  await enter(rosa, email, password);
  await rosa.waitForSelector(".site-header");
  const state = () => rosa.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith("alma:v1:")))));
  for (const path of ["/", "/hoy", "/vender", "/inventario", "/fiados", "/cierre"]) {
    await rosa.goto(path);
    await rosa.waitForSelector("#contenido > *");
    const text = await rosa.innerText("#contenido");
    assert.doesNotMatch(text, /\b(NaN|Infinity|undefined)\b|[Dd]ía normal|Don Carlos|[Ss]emana pasada: \$0/, path);
    if (process.env.SHOTS) (await rosa.clock.runFor(1500), await rosa.waitForTimeout(700)), await rosa.screenshot({ path: `${process.env.SHOTS}/local-${path.slice(1) || "inicio"}.png`, fullPage: true });
    await fits(rosa, `local ${path}`);
    await rosa.setViewportSize({ width: 1366, height: 900 });
  }
  let s = await state();
  assert.deepEqual([s.products.length, s.sales.length, s.vecinos.length], [0, 0, 0]);
  assert.equal(await rosa.locator('[aria-label="Simular notificación"]').count(), 0);
  console.log("PASS La cuenta nueva parte vacía y todas sus pantallas se entienden sin datos");

  // Vende, no cierra el día y al otro día la venta sigue guardada
  await rosa.goto("/inventario");
  await rosa.click("text=Agregar mi primer producto");
  await rosa.fill('dialog[open] [placeholder^="Ej: Mermelada"]', "Pan amasado");
  await rosa.fill('dialog[open] [placeholder="$"]', "1.000");
  await rosa.fill('dialog[open] [placeholder="$ (opcional)"]', "600");
  await rosa.fill('dialog[open] [placeholder="0"]', "10");
  await rosa.click("text=Agregar a la vitrina");
  await rosa.click('.main-nav >> text=Vender');
  await rosa.click('.product-tile:has-text("Pan amasado")');
  await rosa.click(".btn-block:has-text('Cobrar')");
  await rosa.waitForTimeout(300);
  assert.equal((await state()).sales.length, 1);
  await rosa.clock.setSystemTime(new Date("2026-12-31T09:00:00"));
  await rosa.clock.runFor(31000);
  await rosa.waitForTimeout(200);
  s = await state();
  assert.deepEqual([s.dateKey, s.sales.length, s.history.length, s.history[0]?.total, s.history[0]?.profit, s.past[0]?.sales.length], ["2026-12-31", 0, 1, 1000, 400, 1]);
  await rosa.clock.setSystemTime(new Date("2027-01-06T20:00:00"));
  await rosa.goto("/hoy");
  assert.match(await rosa.innerText(".card >> nth=1"), /Semana pasada: \$1\.000/);
  assert.equal((await state()).history.length, 1);
  console.log("PASS Un día sin cerrar queda en el historial, y se compara con las ventas propias");

  // Sin internet se sigue atendiendo; al pausarla, se cierra
  await rosa.route("**/api/sesion", (route) => route.abort());
  await rosa.reload();
  await rosa.waitForSelector(".site-header");
  await rosa.unroute("**/api/sesion");
  await admin.click(`[aria-label="Pausar ${shop}"]`);
  await admin.waitForSelector(`[aria-label="Activar ${shop}"]`);
  await rosa.reload();
  await rosa.waitForSelector(".login");
  await enter(rosa, email, password);
  assert.match(await rosa.innerText(".login-error"), /en pausa/);
  await admin.click(`[aria-label="Activar ${shop}"]`);
  await admin.waitForSelector(`[aria-label="Pausar ${shop}"]`);
  await enter(rosa, email, password);
  await rosa.waitForSelector(".site-header");
  assert.equal((await state()).products.length, 1);
  await admin.click(`[aria-label="Eliminar ${shop}"]`);
  await admin.click("text=Sí, eliminar");
  await admin.waitForSelector(`[aria-label="Eliminar ${shop}"]`, { state: "detached" });
  console.log("PASS Sin internet sigue abierta; en pausa se cierra, y al volver conserva sus datos");

  // La demo sí trae datos de ejemplo
  const demo = await open();
  await enter(demo, DEMO.email, DEMO.password);
  await demo.waitForSelector(".site-header");
  await demo.goto("/hoy");
  assert.equal(await demo.innerText(".store-meta strong"), DEMO.storeName);
  assert.equal(await demo.locator('[aria-label="Simular notificación"]').count(), 1);
  await demo.click('[aria-label="Tu cuenta"]');
  await demo.click("dialog[open] >> text=Cerrar sesión");
  await demo.waitForSelector(".login");
  await demo.goto("/hoy");
  await demo.waitForSelector(".login");
  await admin.click("text=Cerrar sesión");
  await admin.waitForSelector(".login");
  assert.deepEqual(errors, []);
  console.log("PASS La demo abre con datos de ejemplo, y cerrar sesión cierra de verdad");
} finally {
  await browser.close();
}
process.exit(0);
