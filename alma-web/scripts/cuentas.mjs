// Prueba el servidor de cuentas contra un Postgres en memoria.   npm run test:cuentas
import assert from "node:assert/strict";
import { LOCAL_ACCOUNTS, localDb } from "./base-local.mjs";
import worker from "../worker.js";

const db = await localDb();
const [ADMIN, DEMO] = LOCAL_ACCOUNTS;
const pass = (name) => console.log(`PASS ${name}`);

// Cada "navegador" guarda su cookie y tiene su conexión.
let n = 0;
function browser(ip = `10.1.0.${++n}`) {
  let cookie = "";
  const call = async (method, path, body, headers = {}) => {
    const res = await worker.fetch(
      new Request(`https://soyalma.cl${path}`, {
        method,
        headers: { host: "soyalma.cl", origin: "https://soyalma.cl", "cf-connecting-ip": ip, ...(cookie ? { cookie } : {}), ...(body ? { "content-type": "application/json" } : {}), ...headers },
        ...(body ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}),
      }),
      { ALMA_DB: db }
    );
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    return { status: res.status, set, body: await res.json() };
  };
  return { call, login: (email, password) => call("POST", "/api/sesion", { email, password }), me: () => call("GET", "/api/sesion"), get cookie() { return cookie; } };
}

// Entrar y salir
const admin = browser();
assert.equal((await admin.me()).status, 401);
const entered = await admin.login(` ${ADMIN.email.toUpperCase()} `, ADMIN.password);
assert.equal(entered.status, 200);
assert.equal(entered.body.account.kind, "admin");
for (const flag of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/"]) assert.ok(entered.set.includes(flag), flag);
assert.equal((await admin.me()).body.account.id, "admin");
const token = admin.cookie.split("=")[1];
assert.ok(!JSON.stringify(await db.query("select * from sessions")).includes(token));
assert.ok(!JSON.stringify(await db.query("select * from accounts")).includes(ADMIN.password));
const leaving = browser();
await leaving.login(DEMO.email, DEMO.password);
const stolen = leaving.cookie;
assert.equal((await leaving.call("DELETE", "/api/sesion")).status, 200);
assert.equal((await browser().call("GET", "/api/sesion", null, { cookie: stolen })).status, 401);
pass("Entrar y salir: cookie protegida, y ni la llave ni la clave quedan legibles en la base");

// Solo el admin administra
const demo = browser();
await demo.login(DEMO.email, DEMO.password);
const fresh = { kind: "local", storeName: "  Almacén   Norte ", owner: "Rosa", email: "Rosa@Example.org", password: "clave-de-rosa" };
for (const [who, status] of [[browser(), 401], [demo, 403]]) {
  assert.equal((await who.call("GET", "/api/cuentas")).status, status);
  assert.equal((await who.call("POST", "/api/cuentas", fresh)).status, status);
  assert.equal((await who.call("PATCH", "/api/cuentas", { id: "admin", password: "robada-123" })).status, status);
  assert.equal((await who.call("DELETE", "/api/cuentas", { id: "demo" })).status, status);
}
for (const [method, path] of [["POST", "/api/cuentas"], ["PATCH", "/api/cuentas"], ["DELETE", "/api/cuentas"], ["DELETE", "/api/sesion"]])
  assert.equal((await admin.call(method, path, fresh, { origin: "https://otro.example" })).status, 403);
assert.equal((await db.query("select * from accounts")).length, 2);
pass("Sin sesión, desde una cuenta demo o desde otro sitio no se puede ver ni tocar ninguna cuenta");

// Crear y validar
const made = await admin.call("POST", "/api/cuentas", fresh);
assert.equal(made.status, 201);
assert.deepEqual([made.body.account.store.name, made.body.account.email], ["Almacén Norte", "rosa@example.org"]);
assert.ok(!/hash|clave/.test(JSON.stringify(await admin.call("GET", "/api/cuentas"))));
assert.equal((await admin.call("POST", "/api/cuentas", fresh)).status, 409);
for (const wrong of [{ email: "no" }, { password: "corta" }, { storeName: " " }, { owner: "" }, { kind: "admin" }, { password: 12345678 }])
  assert.equal((await admin.call("POST", "/api/cuentas", { ...fresh, email: "otra@example.org", ...wrong })).status, 400, JSON.stringify(wrong));
assert.equal((await admin.call("POST", "/api/cuentas", "{roto")).status, 400);
assert.equal((await admin.call("POST", "/api/cuentas", { ...fresh, extra: "x".repeat(5000) })).status, 413);
pass("Crear cuentas: valida los datos, no repite correos, no crea otros admins y no devuelve claves");

// Administrar
const id = made.body.account.id;
const rosa = browser();
assert.equal((await rosa.login("rosa@example.org", fresh.password)).status, 200);
assert.equal((await admin.call("PATCH", "/api/cuentas", { id, storeName: "Almacén Sur" })).body.account.store.name, "Almacén Sur");
assert.equal((await rosa.me()).body.account.store.name, "Almacén Sur");
assert.equal((await admin.call("PATCH", "/api/cuentas", { id, email: DEMO.email })).status, 409);
await admin.call("PATCH", "/api/cuentas", { id, active: false });
assert.equal((await rosa.me()).status, 401);
assert.equal((await rosa.login("rosa@example.org", fresh.password)).status, 403);
await admin.call("PATCH", "/api/cuentas", { id, active: true });
assert.equal((await rosa.login("rosa@example.org", fresh.password)).status, 200);
await admin.call("PATCH", "/api/cuentas", { id, password: "clave-nueva-1" });
assert.equal((await rosa.me()).status, 401);
assert.equal((await rosa.login("rosa@example.org", fresh.password)).status, 401);
assert.equal((await rosa.login("rosa@example.org", "clave-nueva-1")).status, 200);
assert.equal((await admin.call("DELETE", "/api/cuentas", { id })).status, 200);
assert.equal((await rosa.me()).status, 401);
assert.equal((await admin.call("PATCH", "/api/cuentas", { id, active: true })).status, 404);
pass("Editar, pausar, cambiar clave y eliminar: cierran la sesión de esa cuenta en todos los equipos");

// El admin no se puede dejar afuera
assert.equal((await admin.call("PATCH", "/api/cuentas", { id: "admin", active: false })).status, 400);
assert.equal((await admin.call("PATCH", "/api/cuentas", { id: "admin", kind: "local" })).status, 400);
assert.equal((await admin.call("DELETE", "/api/cuentas", { id: "admin" })).status, 400);
const other = browser();
await other.login(ADMIN.email, ADMIN.password);
await admin.call("PATCH", "/api/cuentas", { id: "admin", password: "admin-nueva-1" });
assert.equal((await admin.me()).status, 200);
assert.equal((await other.me()).status, 401);
pass("El admin no se pausa ni se elimina, y al cambiar su clave sigue dentro solo en ese equipo");

// Adivinar claves
const guesser = browser("10.9.9.9");
for (let i = 0; i < 8; i++) assert.equal((await guesser.login(DEMO.email, `mala-${i}`)).status, 401);
assert.equal((await guesser.login(DEMO.email, DEMO.password)).status, 429);
assert.equal((await browser().login(DEMO.email, DEMO.password)).status, 200);
const unknown = await browser().login("nadie@example.org", "clave-cualquiera");
assert.equal(unknown.body.error, (await browser().login(DEMO.email, "mala")).body.error);
await db.query("update login_failures set reset_at = now() - interval '1 minute'");
assert.equal((await guesser.login(DEMO.email, DEMO.password)).status, 200);
pass("Tras 8 fallas se bloquea esa conexión 15 minutos, sin dejar afuera al dueño ni delatar correos");

// Sesiones viejas y servidor sin base
await db.query("update sessions set expires_at = now() + interval '3 days'");
const renewed = await admin.me();
assert.ok(renewed.set?.includes("Max-Age=5184000"));
assert.equal((await admin.me()).set, null);
await db.query("update sessions set expires_at = now() - interval '1 second'");
assert.equal((await admin.me()).status, 401);
const res = await worker.fetch(new Request("https://soyalma.cl/api/sesion"), {});
assert.equal(res.status, 501);
pass("La sesión se renueva con el uso, vence si no, y sin base de datos avisa");
process.exit(0);
