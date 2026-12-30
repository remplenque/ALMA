// Sesiones (/api/sesion) y administración de cuentas (/api/cuentas, solo para la cuenta admin).
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { getDb } from "./_db.js";
import { clientKey, readBody, sameSite } from "./_guard.js";
import { checkPassword, decoyHash, hashPassword } from "./_password.js";

const COOKIE = "alma_session";
const SESSION_DAYS = 60;
const MAX_BODY = 4_000;
export const MIN_PASSWORD = 8;
const MAX_PASSWORD = 200;

// Fallas permitidas cada 15 minutos.
const WINDOW_MIN = 15;
const PER_PAIR = 8; // mismo correo desde la misma conexión
const PER_IP = 40;
const PER_EMAIL = 100; // alto a propósito: que un tercero no pueda dejar afuera al dueño

class Fail extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const json = (status, body, headers) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers },
  });

const digest = (token) => createHash("sha256").update(token).digest("hex");
const cleanEmail = (v) => String(v ?? "").trim().toLowerCase();

function cookie(request, value, maxAge) {
  // El navegador rechaza cookies Secure en http://localhost, donde se desarrolla.
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(request.url);
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${local ? "" : "; Secure"}`;
}

function readToken(request) {
  const found = (request.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  return found ? found.slice(COOKIE.length + 1) : null;
}

const forStore = (a) => ({ id: a.id, email: a.email, kind: a.kind, store: { name: a.store_name, owner: a.owner } });
const forAdmin = (a) => ({ ...forStore(a), active: a.active, createdAt: a.created_at, lastLoginAt: a.last_login_at });

async function current(db, request) {
  const token = readToken(request);
  if (!token) return null;
  const [found] = await db.query(
    `select a.*, s.token_hash, s.expires_at < now() + interval '30 days' as aging
       from sessions s join accounts a on a.id = s.account_id
      where s.token_hash = $1 and s.expires_at > now() and a.active`,
    [digest(token)]
  );
  return found ? { ...found, token } : null;
}

async function input(request) {
  if (!sameSite(request)) throw new Fail(403, "Origen no permitido");
  if (!/^application\/json\b/i.test(request.headers.get("content-type") || "")) throw new Fail(415, "Se espera JSON");
  const raw = await readBody(request, MAX_BODY);
  if (raw === null) throw new Fail(413, "Solicitud demasiado grande");
  try {
    const body = JSON.parse(raw);
    if (body && typeof body === "object" && !Array.isArray(body)) return body;
  } catch {
    /* se responde abajo */
  }
  throw new Fail(400, "JSON inválido");
}

// Todas las respuestas pasan por aquí: un error inesperado queda en el registro y no se le cuenta al visitante.
async function respond(request, env, routes) {
  const route = routes[request.method];
  if (!route) return json(405, { error: "Método no permitido" }, { Allow: Object.keys(routes).join(", ") });
  try {
    const db = getDb(env);
    if (!db) throw new Fail(501, "Las cuentas todavía no están configuradas en este servidor.");
    return await route(db);
  } catch (e) {
    if (e instanceof Fail) return json(e.status, { error: e.message });
    console.error("[cuentas] error inesperado:", e?.message || e);
    return json(500, { error: "Algo falló de nuestro lado. Prueba de nuevo en un momento." });
  }
}

/* ---------- /api/sesion ---------- */

async function blocked(db, limits) {
  const rows = await db.query("select key, count from login_failures where key = any($1) and reset_at > now()", [limits.map(([key]) => key)]);
  return rows.some((r) => r.count >= limits.find(([key]) => key === r.key)[1]);
}

const countFailure = (db, key) =>
  db.query(
    `insert into login_failures (key, count, reset_at) values ($1, 1, now() + $2 * interval '1 minute')
     on conflict (key) do update set
       count = case when login_failures.reset_at > now() then login_failures.count + 1 else 1 end,
       reset_at = case when login_failures.reset_at > now() then login_failures.reset_at else excluded.reset_at end`,
    [key, WINDOW_MIN]
  );

async function login(db, request, ip) {
  const body = await input(request);
  const email = cleanEmail(body.email).slice(0, 200);
  const password = typeof body.password === "string" ? body.password.slice(0, MAX_PASSWORD) : "";
  const from = clientKey(ip);
  const pair = digest(`par:${email}:${from}`);
  const limits = [[pair, PER_PAIR], [digest(`ip:${from}`), PER_IP], [digest(`correo:${email}`), PER_EMAIL]];
  if (await blocked(db, limits)) throw new Fail(429, `Muchos intentos seguidos. Espera ${WINDOW_MIN} minutos y prueba de nuevo.`);

  const [account] = await db.query("select * from accounts where email = $1", [email]);
  const matches = await checkPassword(password, account?.password_hash || (await decoyHash()));
  if (!account || !matches) {
    for (const [key] of limits) await countFailure(db, key);
    // Mismo mensaje si no existe el correo o si la contraseña no calza.
    throw new Fail(401, "El correo o la contraseña no calzan. Revísalos y prueba de nuevo.");
  }
  if (!account.active) throw new Fail(403, "Esta cuenta está en pausa. Escríbenos a contacto@soyalma.cl.");

  const token = randomBytes(32).toString("base64url");
  await db.query("insert into sessions (token_hash, account_id, expires_at) values ($1, $2, now() + $3 * interval '1 day')", [digest(token), account.id, SESSION_DAYS]);
  await db.query("update accounts set last_login_at = now() where id = $1", [account.id]);
  await db.query("delete from login_failures where key = $1 or reset_at < now()", [pair]);
  await db.query("delete from sessions where expires_at < now()");
  return json(200, { account: forStore(account) }, { "Set-Cookie": cookie(request, token, SESSION_DAYS * 86400) });
}

export const handleSession = (request, env, { ip } = {}) =>
  respond(request, env, {
    async GET(db) {
      const me = await current(db, request);
      if (!me) return json(401, { error: "Sin sesión" }, { "Set-Cookie": cookie(request, "", 0) });
      if (!me.aging) return json(200, { account: forStore(me) });
      await db.query("update sessions set expires_at = now() + $2 * interval '1 day' where token_hash = $1", [me.token_hash, SESSION_DAYS]);
      return json(200, { account: forStore(me) }, { "Set-Cookie": cookie(request, me.token, SESSION_DAYS * 86400) });
    },
    POST: (db) => login(db, request, ip),
    async DELETE(db) {
      if (!sameSite(request)) throw new Fail(403, "Origen no permitido");
      const token = readToken(request);
      if (token) await db.query("delete from sessions where token_hash = $1", [digest(token)]);
      return json(200, { ok: true }, { "Set-Cookie": cookie(request, "", 0) });
    },
  });

/* ---------- /api/cuentas ---------- */

const RULES = {
  email(v) {
    const email = cleanEmail(v);
    if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Fail(400, "Ese correo no se ve bien. Revísalo.");
    return email;
  },
  storeName: (v) => shortText(v, "Falta el nombre del almacén."),
  owner: (v) => shortText(v, "Falta el nombre de quien atiende, para saber cómo saludarle."),
  kind(v) {
    // Desde el panel no se crean más admins.
    if (v !== "local" && v !== "demo") throw new Fail(400, "Tipo de cuenta desconocido.");
    return v;
  },
  active(v) {
    if (typeof v !== "boolean") throw new Fail(400, "Estado desconocido.");
    return v;
  },
  password(v) {
    if (typeof v !== "string" || v.length < MIN_PASSWORD) throw new Fail(400, `La contraseña necesita al menos ${MIN_PASSWORD} caracteres.`);
    if (v.length > MAX_PASSWORD) throw new Fail(400, "Esa contraseña es demasiado larga.");
    return v;
  },
};
const COLUMNS = { email: "email", storeName: "store_name", owner: "owner", kind: "kind", active: "active" };

function shortText(v, missing) {
  const text = String(v ?? "").replace(/\s+/g, " ").trim();
  if (!text) throw new Fail(400, missing);
  if (text.length > 80) throw new Fail(400, "Ese nombre es demasiado largo.");
  return text;
}

async function saving(run) {
  try {
    return await run();
  } catch (e) {
    if (e?.code === "23505") throw new Fail(409, "Ya hay una cuenta con ese correo.");
    throw e;
  }
}

export async function createAccount(db, { id = randomUUID(), email, storeName, owner, kind, password }) {
  const hash = await hashPassword(password);
  const [created] = await saving(() =>
    db.query("insert into accounts (id, email, store_name, owner, kind, password_hash) values ($1, $2, $3, $4, $5, $6) returning *", [id, email, storeName, owner, kind, hash])
  );
  return created;
}

export const handleAccounts = (request, env) => {
  const asAdmin = (run) => async (db) => {
    const me = await current(db, request);
    if (!me) throw new Fail(401, "Tu sesión se cerró. Entra de nuevo.");
    if (me.kind !== "admin") throw new Fail(403, "Solo la cuenta admin puede hacer esto.");
    return run(db, me);
  };
  const find = async (db, id) => {
    const [found] = await db.query("select * from accounts where id = $1", [String(id ?? "")]);
    if (!found) throw new Fail(404, "Esa cuenta ya no existe.");
    return found;
  };

  return respond(request, env, {
    GET: asAdmin(async (db) => {
      const rows = await db.query("select * from accounts order by kind = 'admin' desc, created_at desc, email");
      return json(200, { accounts: rows.map(forAdmin) });
    }),

    POST: asAdmin(async (db) => {
      const body = await input(request);
      const data = Object.fromEntries(["storeName", "owner", "email", "kind", "password"].map((k) => [k, RULES[k](body[k])]));
      return json(201, { account: forAdmin(await createAccount(db, data)) });
    }),

    PATCH: asAdmin(async (db, me) => {
      const body = await input(request);
      const target = await find(db, body.id);
      const own = target.id === me.id;
      if (target.kind === "admin" && ("kind" in body || "active" in body)) throw new Fail(400, "La cuenta admin no se puede pausar ni cambiar de tipo.");

      const changes = [];
      for (const [key, column] of Object.entries(COLUMNS)) if (key in body) changes.push([column, RULES[key](body[key])]);
      if ("password" in body) changes.push(["password_hash", await hashPassword(RULES.password(body.password))]);
      if (!changes.length) throw new Fail(400, "No hay nada que cambiar.");
      const [saved] = await saving(() =>
        db.query(`update accounts set ${changes.map(([column], i) => `${column} = $${i + 2}`).join(", ")} where id = $1 returning *`, [target.id, ...changes.map(([, v]) => v)])
      );
      // Clave nueva o cuenta en pausa: se cierra en todos los equipos (menos en el que está usando el admin).
      if ("password" in body || body.active === false) await db.query("delete from sessions where account_id = $1 and token_hash <> $2", [target.id, own ? me.token_hash : ""]);
      return json(200, { account: forAdmin(saved) });
    }),

    DELETE: asAdmin(async (db) => {
      const body = await input(request);
      const target = await find(db, body.id);
      if (target.kind === "admin") throw new Fail(400, "La cuenta admin no se puede eliminar.");
      await db.query("delete from accounts where id = $1", [target.id]);
      return json(200, { ok: true });
    }),
  });
};
