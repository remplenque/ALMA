// Validación automática del prototipo contra los requisitos del cliente
// (recursos/cliente/INSTRUCCIONES FINALES.png) y el Brand Book.
//
// Uso: con la app corriendo (npm run dev), en otra terminal:
//   npm run validar
// Requiere un Chromium de Playwright (npx playwright install chromium)
// o la ruta a Chrome en CHROME_PATH.
const { chromium } = require('playwright-core');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173';
const results = [];
const ok = (id, pass, detail = '') => { results.push({ id, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${id}${detail ? '  — ' + detail : ''}`); };
// Pendiente: depende de configuración externa, no del código.
const pend = (id, detail = '') => { results.push({ id, pass: true, pend: true, detail }); console.log(`PEND  ${id}${detail ? '  — ' + detail : ''}`); };
const clp = (s) => Number(String(s).replace(/\D/g, ''));

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'] });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 1024 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' && !/501|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400 && r.status() !== 501 && !/\/api\/|open(food|products)facts\.org/.test(r.url())) errors.push(r.status() + ' ' + r.url()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  // La intro (logo animado) tapa el inicio hasta que se toca.
  const skipIntro = async () => {
    const intro = await page.$('.intro');
    if (intro) { await intro.click(); await page.waitForSelector('.intro', { state: 'detached' }); }
  };

  // Cuentas de la base en memoria de npm run dev (scripts/base-local.mjs).
  const signIn = (email, password) => page.evaluate((body) => fetch('/api/sesion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }).then(r => r.json()).then(r => localStorage.setItem('alma:cuenta:v2', JSON.stringify(r.account))), JSON.stringify({ email, password }));
  const enterDemo = async () => {
    await signIn('demo@local.test', 'demo-local');
    await page.goto(BASE + '/hoy', { waitUntil: 'networkidle' });
    return page.waitForSelector('.site-header', { timeout: 5000 }).then(() => true).catch(() => false);
  };

  // ---------- Login: sin sesión solo se ve el login, y no ofrece la demo ----------
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  ok('Portada pública', await page.isVisible('.landing h1'));
  await page.click('.landing header a[href="/login"]');
  await page.waitForSelector('.login', { timeout: 5000 }).catch(() => {});
  const gated = await page.evaluate(() => ({ login: !!document.querySelector('.login'), app: !!document.querySelector('.face-btn, .intro') }));
  ok('Login: sin sesión se muestra el login y no la app', gated.login && !gated.app);
  ok('Login: no ofrece crear cuenta, solo escribirnos', !/crear/i.test(await page.innerText('.login')) && await page.isVisible('.login-ask a[href^="mailto:"]'));
  ok('Con la sesión abierta se entra directo a la app', await enterDemo() && !(await page.$('.login')));

  // ---------- Intro: logo animado de Alma; al tocarlo se entra a hablarle ----------
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const word = !!(await page.$('.intro .intro-word[src*="wordmark"]'));
  const gestures = new Set();
  for (let i = 0; i < 10; i++) { gestures.add(await page.$eval('.intro .intro-face img.is-on', e => e.getAttribute('src').split('/').pop()).catch(() => null)); await page.waitForTimeout(300); }
  gestures.delete(null);
  ok('Intro: logo de Alma con la cara cambiando de gesto', word && gestures.size >= 3, [...gestures].join(', '));
  await skipIntro();
  ok('Intro: al tocarla aparece Alma para hablarle', await page.isVisible('.face-btn'));

  // ---------- 3) Inicio: cara de Alma, fondo claro, hablarle o ver funciones ----------
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await skipIntro();
  const home = await page.evaluate(() => ({
    face: !!document.querySelector('.face-btn .alma-live img[src*="alma-hd"]'),
    bg: getComputedStyle(document.body).backgroundColor,
    nav: !!document.querySelector('.main-nav'),
    talkLabel: document.querySelector('.face-btn')?.getAttribute('aria-label'),
  }));
  ok('R3 Inicio muestra la cara de Alma', home.face);
  ok('R3 Fondo claro', home.bg === 'rgb(247, 238, 238)', home.bg);
  ok('R3 Inicio con el menú siempre a la vista', home.nav);
  ok('R3 Tocar la cara = hablarle', home.talkLabel === 'Hablar con Alma', home.talkLabel);
  await page.click('text=Ver funciones');
  const tiles = await page.$$eval('.fn-tile strong', els => els.map(e => e.innerText));
  ok('R3 "Ver funciones" abre sus funciones', tiles.length === 6, tiles.join(', '));
  await page.click('.fn-tile >> text=Inventario');
  await page.waitForURL('**/inventario');
  ok('R3 Funciones navegan a su sección', page.url().endsWith('/inventario'));

  // ---------- 1) Voz: habla desde la cara y mueve la boca ----------
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await skipIntro();
  await page.waitForTimeout(600);
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('alma:v1:demo')); s.voice = false; localStorage.setItem('alma:v1:demo', JSON.stringify(s)); });
  await page.reload({ waitUntil: 'networkidle' });
  await skipIntro();
  await page.click('text=¿Cuánto gané limpio hoy?');
  await page.waitForSelector('.face-btn .alma-live.is-speaking', { timeout: 20000 }).catch(() => {});
  const m1 = await page.evaluate(() => ({ speaking: !!document.querySelector('.face-btn .alma-live.is-speaking'), opacity: document.querySelector('.face-btn .alma-mouth')?.style.opacity }));
  const frames = new Set();
  for (let i = 0; i < 6; i++) { frames.add(await page.evaluate(() => document.querySelector('.face-btn .alma-mouth path:nth-of-type(4)')?.getAttribute('d'))); await page.waitForTimeout(90); }
  ok('R1 Al hablar, la boca de Alma se anima', m1.speaking && m1.opacity === '1' && frames.size > 2, `speaking=${m1.speaking} opacity=${m1.opacity} posiciones de boca distintas=${frames.size}`);
  // Con voz activada pero sin voces en el equipo (caso de este navegador de pruebas), igual debe moverse.
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('alma:v1:demo')); s.voice = true; localStorage.setItem('alma:v1:demo', JSON.stringify(s)); });
  await page.reload({ waitUntil: 'networkidle' });
  await skipIntro();
  await page.click('text=¿Qué tengo que encargar?');
  const fb = await page.waitForSelector('.face-btn .alma-live.is-speaking', { timeout: 20000 }).then(() => true).catch(() => false);
  ok('R1 Si la voz del equipo falla, la boca se mueve igual', fb);
  const bubble = await page.$eval('.speech p', e => e.innerText);
  ok('R1 Lo que dice aparece en el globo junto a su cara', /encarga|acabando|surtidos/.test(bubble), bubble.slice(0, 70) + '…');
  const tts = await page.evaluate(async () => (await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"text":"hola"}' })).status);
  if (tts === 501) pend('R1 Voz natural en la nube', 'falta clave AZURE/ELEVENLABS/OPENAI en .env.local; hoy usa la voz del dispositivo');
  else ok('R1 Voz natural en la nube responde', tts === 200, 'status ' + tts);

  // Tecnicismos y modismos en lo que Alma dice
  const spoken = await page.evaluate(async () => {
    const { answer, buildContext, SUGGESTED_QUESTIONS } = await import('/src/lib/alma.js');
    const { lastWeekSales } = await import('/src/data/seed.js');
    const state = JSON.parse(localStorage.getItem('alma:v1:demo'));
    const ctx = buildContext({ state, lastWeek: lastWeekSales(state.dateKey) });
    const extra = ['hola', 'qué falta', 'cuánto me debe gladys', 'anota dos cocas y un pan', 'qué es lo más vendido', 'cuánto hay en la caja'];
    return [...SUGGESTED_QUESTIONS, ...extra].map(q => answer(q, ctx).text);
  });
  const all = spoken.join(' ').toLowerCase();
  const tech = ['margen', 'ticket', 'kpi', 'utilidad', 'rentabilidad', 'liquidez', 'flujo de caja', 'ebitda', 'roi'].filter(w => all.includes(w));
  ok('R1 Respuestas sin tecnicismos financieros', tech.length === 0, tech.length ? 'encontrado: ' + tech.join(', ') : `${spoken.length} respuestas revisadas`);
  const idioms = ['al tiro', 'harto', 'la once', 'casero', 'pues', 'vecino'].filter(w => all.includes(w));
  ok('R1 Modismos chilenos presentes, sin exagerar', idioms.length >= 2, idioms.join(', '));

  // ---------- 5) Notificaciones push simuladas: solo con el botón, para no interrumpir ----------
  await page.goto(BASE + '/hoy', { waitUntil: 'networkidle' });
  await page.waitForTimeout(8000);
  ok('R5 Ningún aviso aparece solo', !(await page.$('.push')));
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await skipIntro();
  const simulate = async () => {
    await page.click('[aria-label="Simular notificación"]');
    return page.waitForSelector('.push strong', { timeout: 5000 }).then(e => e.innerText()).catch(() => null);
  };
  const p1 = await simulate();
  ok('R5 Push 1: pedir más pan', /pan/i.test(p1 || ''), p1);
  await page.click('.push >> text=Más tarde');
  const p2 = await simulate();
  ok('R5 Push 2: ajustar precio arroz Banquete', /Arroz Banquete/i.test(p2 || ''), p2);
  const btn = await page.$eval('.push .btn-pink', e => e.innerText);
  await page.click('.push .btn-pink');
  const arroz = await page.evaluate(() => JSON.parse(localStorage.getItem('alma:v1:demo')).products.find(p => p.id === 'p13').price);
  ok('R5 Acción del push aplica el cambio', clp(btn) === arroz, `${btn} → precio guardado $${arroz}`);

  // ---------- 4) Inventario: se descuenta solo y se pueden sumar unidades ----------
  const stockOf = () => page.evaluate(() => JSON.parse(localStorage.getItem('alma:v1:demo')).products.find(p => p.id === 'p1').stock);
  const before = await stockOf();
  await page.goto(BASE + '/vender', { waitUntil: 'networkidle' });
  await page.fill('#voice-input', 'dos cocas y medio kilo de marraqueta');
  await page.press('#voice-input', 'Enter');
  await page.waitForTimeout(300);
  const lines = await page.$$eval('.ticket-lines li .tl-name strong', els => els.map(e => e.innerText));
  ok('R4 Pedido dictado entra a la boleta', lines.includes('Coca-Cola 350 ml') && lines.includes('Pan Marraqueta'), lines.join(', '));
  await page.click('.segmented >> text=Débito');
  await page.click('.pay .btn-pink');
  await page.waitForTimeout(300);
  const after = await stockOf();
  ok('R4 Stock se descuenta automáticamente al vender', after === before - 2, `Coca-Cola ${before} → ${after}`);
  await page.goto(BASE + '/inventario', { waitUntil: 'networkidle' });
  await page.click('[aria-label="Sumar stock de Coca-Cola 350 ml"]');
  await page.waitForTimeout(150);
  const plus = await stockOf();
  ok('R4 Se pueden añadir unidades', plus === after + 1, `${after} → ${plus}`);

  // Cada compra guarda su propio costo; al vender sale primero la más antigua
  await page.goto(BASE + '/inventario', { waitUntil: 'networkidle' });
  await page.click('[aria-label="Anotar compra de Salsa de Tomate 200 g"]');
  const buyField = (label) => page.locator('dialog[open] .field', { hasText: label }).locator('input').first();
  await buyField('Cuántos llegaron').fill('10');
  await buyField('O el total pagado').fill('4.500');
  await page.click('dialog[open] >> text=Guardar compra');
  await page.waitForTimeout(200);
  const salsa = await page.evaluate(() => JSON.parse(localStorage.getItem('alma:v1:demo')).products.find(p => p.id === 'p15'));
  ok('R4 Cada compra se guarda aparte con su costo', salsa.lots.length === 2 && salsa.lots[0].cost === 390 && salsa.lots[1].cost === 450 && salsa.cost === 450, salsa.lots.map(l => `${l.left} u a $${l.cost}`).join(' + '));
  const fifo = await page.evaluate(async (p) => { const { take } = await import('/src/lib/compras.js'); const r = take(p, p.lots[0].left + 3); return { spent: r.spent, want: p.lots[0].left * 390 + 3 * 450, left: r.product.stock }; }, salsa);
  ok('R4 La ganancia usa lo que costó cada unidad', fifo.spent === fifo.want && fifo.left === 7, `$${fifo.spent}`);

  // Productos a granel: peso exacto escrito con números
  await page.goto(BASE + '/vender', { waitUntil: 'networkidle' });
  await page.click('.product-tile:has-text("Pan Hallulla")');
  await page.fill('.weigh-input input', '0,735');
  const weighTotal = await page.$eval('.weigh-total strong', e => e.innerText);
  await page.click('text=Agregar a la boleta');
  await page.waitForTimeout(200);
  const line = await page.evaluate(() => {
    const li = [...document.querySelectorAll('.ticket-lines li')].find(l => l.innerText.includes('Pan Hallulla'));
    return li && { w: li.querySelector('.weight-field input').value, total: li.querySelector('.tl-total').innerText };
  });
  ok('R4 Vender: peso exacto escrito con números (0,735 kg)', line?.w === '0,735' && line?.total === '$1.617' && weighTotal === '$1.617', line ? `${line.w} kg → ${line.total}` : 'sin línea');
  await page.fill('[aria-label="Peso de Pan Hallulla en kilos"]', '500 g');
  await page.press('[aria-label="Peso de Pan Hallulla en kilos"]', 'Enter');
  await page.waitForTimeout(200);
  const edited = await page.evaluate(() => [...document.querySelectorAll('.ticket-lines li')].find(l => l.innerText.includes('Pan Hallulla'))?.querySelector('.tl-total').innerText);
  ok('R4 Vender: se corrige el peso en la boleta ("500 g")', edited === '$1.100', edited);
  await page.click('.product-tile:has-text("Palta Hass")');
  await page.fill('.weigh .field:nth-of-type(2) input', '1000');
  const byMoney = await page.$eval('.weigh-input input', e => e.value);
  ok('R4 Vender: peso calculado desde la plata ("una luca")', byMoney === '0,2', `$1.000 de palta → ${byMoney} kg`);
  await page.keyboard.press('Escape');

  // ---------- 2) Cámara: abrir webcam, enseñar y reconocer ----------
  await page.goto(BASE + '/vender', { waitUntil: 'networkidle' });
  // ---------- 2b) Código de barras: lector USB (teclado rápido + Enter) e Inventario ----------
  await page.goto(BASE + '/brand/favicon.png');
  await page.evaluate(() => localStorage.removeItem('alma:v1:demo'));
  await page.goto(BASE + '/vender', { waitUntil: 'networkidle' });
  await page.waitForSelector('.product-tile');
  await page.waitForTimeout(500);
  await page.keyboard.type('7801481114698', { delay: 5 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const cartAfterScan = await page.evaluate(() => JSON.parse(localStorage.getItem('alma:v1:demo')).cart);
  ok('R2 Código de barras: un lector USB anota el producto (Arroz Banquete)', cartAfterScan.length === 1 && cartAfterScan[0].id === 'p13', JSON.stringify(cartAfterScan));
  await page.keyboard.type('7805551234569', { delay: 5 });
  await page.keyboard.press('Enter');
  ok('R2 Código de barras: un código desconocido pide vincularlo a un producto', await page.waitForSelector('dialog[open] .barcode-link', { timeout: 3000 }).then(() => true).catch(() => false));
  await page.click('dialog[open] >> text=Ahora no');

  await page.click('text=Escanear con cámara');
  await page.click('.segmented >> text=Enseñar');
  const camReady = await page.waitForSelector('.teach-hold:not([disabled])', { timeout: 25000 }).then(() => true).catch(() => false);
  ok('R2 Abre la cámara y carga el reconocimiento', camReady);
  const rows = await page.$$eval('.teach-name strong', els => els.map(e => e.innerText));
  ok('R2 Trae los 3 productos pedidos para enseñar', ['Arroz Banquete 1 kg', 'Coca-Cola 350 ml', 'Galletas Morocha'].every(n => rows.includes(n)), rows.slice(1).join(', '));
  if (camReady) {
    const holds = await page.$$('.teach-hold');
    for (const i of [0, 1]) { const b = await holds[i].boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(3500); await page.mouse.up(); }
    const saved = await page.evaluate(() => Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem('alma:vision:v1') || '{}')).map(([k, v]) => [k, v.length])));
    ok('R2 Aprende y guarda fotos en el dispositivo', Object.values(saved).every(n => n >= 8), JSON.stringify(saved));
    await page.click('text=¡Listo, a escanear!');
    await page.waitForTimeout(1500);
    ok('R2 Bucle de reconocimiento corre sin errores', !errors.some(e => /vision|embed|mediapipe/i.test(e)));
  }
  await page.keyboard.press('Escape');

  // ---------- 6) Dashboard al cerrar el día ----------
  await page.goto(BASE + '/cierre', { waitUntil: 'networkidle' });
  const dash = await page.evaluate(() => ({
    vendido: document.querySelector('.big-total strong')?.innerText,
    limpio: document.querySelector('.profit strong')?.innerText,
    compara: [...document.querySelectorAll('.compare-item .stat-label')].map(e => e.innerText),
    promedio: document.querySelector('.big-total .vs')?.innerText,
    arqueo: !!document.querySelector('.arqueo'), chart: document.querySelectorAll('.hourly-col').length, top: document.querySelectorAll('.top-list li').length,
  }));
  ok('R6 Muestra cuánto vendiste', !!dash.vendido, dash.vendido);
  ok('R6 Muestra ganancia/margen', !!dash.limpio, dash.limpio);
  ok('R6 Compara con un día promedio', /día normal/.test(dash.promedio || '') && dash.compara.length === 4, dash.promedio);
  ok('R6 Datos clave: arqueo, horas, más vendidos', dash.arqueo && dash.chart === 14 && dash.top > 0, `arqueo, ${dash.chart} horas, top ${dash.top}`);
  await page.click('.page-head >> text=Cerrar el día');
  await page.click('text=Sí, cerrar el día');
  await page.waitForTimeout(300);
  ok('R6 Cierre guarda el día y reinicia la caja', await page.isVisible('text=Abrir el día'));
  await page.click('text=Abrir el día');

  // ---------- Marca (Brand Book) ----------
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await skipIntro();
  const brand = await page.evaluate(async () => {
    await document.fonts.ready;
    const css = [...document.styleSheets].flatMap(s => { try { return [...s.cssRules].map(r => r.cssText); } catch { return []; } }).join('\n');
    return {
      fonts: ['Anton', 'Nunito Variable', 'Yellowtail'].map(f => [f, [...document.fonts].some(ff => ff.family.replace(/"/g, '') === f && ff.status === 'loaded')]),
      pink: getComputedStyle(document.documentElement).getPropertyValue('--pink').trim(),
      gradients: (css.match(/linear-gradient|radial-gradient/g) || []).length,
      logo: !!document.querySelector('.header-logo img[src*="logo"]'),
    };
  });
  ok('Marca: tipografías cargadas (titulares, cuerpo, apoyo)', brand.fonts.every(([, v]) => v), brand.fonts.map(([f, v]) => `${f}:${v ? 'sí' : 'no'}`).join(' '));
  ok('Marca: rosado Alma plano #FD0551', String(brand.pink).toLowerCase().includes('fd0551'));
  ok('Marca: logo oficial en el encabezado', brand.logo);
  console.log(`INFO  gradientes en CSS: ${brand.gradients} (fondos decorativos, no detrás del logo)`);

  // ---------- Cuentas: cada almacén con sus datos, separado de la demo ----------
  const logout = async () => {
    await page.click('[aria-label="Tu cuenta"]');
    await page.click('dialog[open] >> text=Cerrar sesión');
    return page.waitForSelector('.login', { timeout: 5000 }).then(() => true).catch(() => false);
  };
  await page.goto(BASE + '/hoy', { waitUntil: 'networkidle' });
  ok('Cuentas: "Tu cuenta → Cerrar sesión" vuelve al login', await logout());
  const email = `prueba${Date.now()}@alma.cl`;
  await signIn('admin@local.test', 'admin-local');
  await page.evaluate((body) => fetch('/api/cuentas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }), JSON.stringify({ kind: 'demo', storeName: 'Almacén La Prueba', owner: 'Rosa', email, password: 'clave123' }));
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.adm-list', { timeout: 5000 }).catch(() => {});
  ok('Cuentas: el admin ve su panel y no el almacén', await page.isVisible('.adm-list') && !(await page.$('.main-nav')));
  await page.click('text=Cerrar sesión');
  await page.waitForSelector('.login');
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', 'clave123');
  await page.click('.login-card button[type="submit"]');
  await page.waitForSelector('.main-nav', { timeout: 8000 }).catch(() => {});
  const created = await page.evaluate(() => {
    const id = JSON.parse(localStorage.getItem('alma:cuenta:v2'))?.id;
    return { name: document.querySelector('.store-meta strong')?.innerText, id, plain: JSON.stringify(localStorage).includes('clave123'), hasData: !!localStorage.getItem('alma:v1:' + id) };
  });
  ok('Cuentas: la cuenta creada entra con el nombre de su almacén', created.name === 'Almacén La Prueba', created.name);
  ok('Cuentas: datos guardados aparte de la demo, sin la contraseña en el navegador', created.hasData && !created.plain && created.id !== 'demo');
  await page.goto(BASE + '/vender', { waitUntil: 'networkidle' });
  const demoCart = await page.evaluate(() => JSON.parse(localStorage.getItem('alma:v1:demo')).cart.length);
  await page.click('.product-tile:has-text("Coca-Cola 350 ml")');
  await page.waitForTimeout(200);
  const ownCart = await page.evaluate((id) => JSON.parse(localStorage.getItem('alma:v1:' + id)).cart.length, created.id);
  await logout();
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', 'otra-clave');
  await page.click('.login-card button[type="submit"]');
  ok('Cuentas: contraseña equivocada no entra', await page.waitForSelector('.login-error', { timeout: 8000 }).then(() => true).catch(() => false));
  await page.fill('input[type="password"]', 'clave123');
  await page.click('.login-card button[type="submit"]');
  const back = await page.waitForSelector('.site-header', { timeout: 8000 }).then(() => page.$eval('.store-meta strong', e => e.innerText)).catch(() => null);
  ok('Cuentas: con la contraseña correcta vuelve a su almacén', back === 'Almacén La Prueba', back);
  await logout();
  await enterDemo();
  const demo = await page.evaluate(() => ({ name: document.querySelector('.store-meta strong')?.innerText, cart: JSON.parse(localStorage.getItem('alma:v1:demo')).cart.length }));
  ok('Cuentas: la demo conserva lo suyo, sin mezclarse con la otra cuenta', demo.name === 'Almacén Don Mario' && ownCart === 1 && demo.cart === demoCart, `${demo.name}; boleta de la otra cuenta ${ownCart}, boleta demo ${demoCart} → ${demo.cart}`);

  // ---------- Responsive: sin scroll horizontal ----------
  const routes = ['/', '/vender', '/inventario', '/fiados', '/hoy', '/cierre'];
  const loginFits = async () => {
    await page.evaluate(() => localStorage.removeItem('alma:cuenta:v2'));
    await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
    const sw = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await enterDemo();
    return sw;
  };
  // El menú está a la vista en todas las pantallas y tamaños, también al bajar
  const noMenu = [];
  for (const w of [1280, 1024, 820, 375]) {
    await page.setViewportSize({ width: w, height: 760 });
    for (const r of routes) {
      await page.goto(BASE + r, { waitUntil: 'networkidle' });
      await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' }));
      const seen = await page.$$eval('.main-nav .nav-link', els => els.filter(e => { const b = e.getBoundingClientRect(); return b.width > 20 && b.top >= 0 && b.bottom <= 140; }).length);
      if (seen !== 6) noMenu.push(`${r} a ${w}px (${seen})`);
    }
  }
  ok('Menú siempre visible en todas las pantallas', noMenu.length === 0, noMenu.join(', '));

  for (const [w, h, name] of [[1366, 1024, 'iPad 13" horizontal'], [1024, 1366, 'iPad vertical'], [390, 844, 'celular']]) {
    await page.setViewportSize({ width: w, height: h });
    const bad = [];
    const lw = await loginFits();
    if (lw > 1) bad.push(`login(+${lw}px)`);
    for (const r of routes) { await page.goto(BASE + r, { waitUntil: 'networkidle' }); const sw = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (sw > 1) bad.push(`${r}(+${sw}px)`); }
    ok(`Responsive ${name}: sin desborde`, bad.length === 0, bad.join(' '));
  }

  ok('Sin errores de consola', errors.length === 0, errors.slice(0, 3).join(' | '));
  const fails = results.filter(r => !r.pass);
  const pends = results.filter(r => r.pend);
  console.log(`\nTOTAL ${results.length - fails.length - pends.length} PASS · ${fails.length} FAIL · ${pends.length} PENDIENTE`);
  process.exitCode = fails.length ? 1 : 0;
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
