// Lo que pasa antes de gastar crédito: /api/chat y /api/tts son públicos (todavía no hay cuentas en
// el servidor), así que aquí se corta el uso desde otros sitios y el uso excesivo.
//
// El conteo vive en la memoria de cada instancia: frena a un visitante insistente, pero no es un tope
// exacto. En Cloudflare se suman los límites de wrangler.jsonc, compartidos entre instancias. El tope
// de gasto de verdad se pone en OpenRouter y en el proveedor de voz.

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MAX_KEYS = 5_000;

const text = (status, body, headers) =>
  new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers } });

// Quien tiene IPv6 maneja un bloque /64 completo: se cuenta el bloque, no cada dirección.
export function clientKey(ip) {
  if (!ip) return "sin-ip";
  if (!ip.includes(":") || ip.includes(".")) return ip.replace(/^::ffff:/i, "");
  const [head, tail] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const full = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return full.slice(0, 4).map((part) => part.replace(/^0+(?=.)/, "")).join(":");
}

export function createLimiter({ perMinute, perDay }, now = Date.now) {
  const seen = new Map();
  const roll = (slot, limit, span, t) => {
    if (t >= slot.reset) Object.assign(slot, { count: 0, reset: t + span });
    return slot.count >= limit ? Math.ceil((slot.reset - t) / 1000) : 0;
  };
  // Devuelve 0 si puede pasar, o los segundos que faltan para volver a intentar.
  return (key) => {
    const t = now();
    let entry = seen.get(key);
    if (!entry) {
      if (seen.size >= MAX_KEYS) for (const [k, e] of seen) if (t >= e.day.reset) seen.delete(k);
      if (seen.size >= MAX_KEYS) seen.delete(seen.keys().next().value);
      entry = { minute: { count: 0, reset: 0 }, day: { count: 0, reset: 0 } };
      seen.set(key, entry);
    }
    const wait = Math.max(roll(entry.minute, perMinute, MINUTE, t), roll(entry.day, perDay, DAY, t));
    if (wait) return wait;
    entry.minute.count++;
    entry.day.count++;
    return 0;
  };
}

// El navegador siempre manda Origin en un POST. Fuera de un navegador se puede falsificar: por eso
// esto solo evita que otra página use la API de Alma, y el resto lo hacen los límites.
function sameSite(request) {
  try {
    return new URL(request.headers.get("origin")).host === (request.headers.get("host") || new URL(request.url).host);
  } catch {
    return false;
  }
}

// Lee el cuerpo sin guardar más de maxBytes, aunque Content-Length mienta o no venga.
async function readBody(request, maxBytes) {
  if (Number(request.headers.get("content-length")) > maxBytes) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let out = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return out + decoder.decode();
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    out += decoder.decode(value, { stream: true });
  }
}

// run(input) → { status, body, contentType }. ip la entrega cada plataforma, nunca el visitante.
// shared: límite de Cloudflare (opcional).
export async function serve(request, { ready, missing, limiter, shared, ip, maxBytes, run }) {
  if (request.method !== "POST") return text(405, "Método no permitido", { Allow: "POST" });
  if (!sameSite(request)) return text(403, "Origen no permitido");
  if (!/^application\/json\b/i.test(request.headers.get("content-type") || "")) return text(415, "Se espera JSON");
  if (!ready) return text(501, missing);

  const key = clientKey(ip);
  const wait = limiter(key) || (shared && !(await shared.limit({ key })).success ? 60 : 0);
  if (wait) return text(429, "Demasiadas consultas seguidas. Espera un momento.", { "Retry-After": String(wait) });

  const raw = await readBody(request, maxBytes);
  if (raw === null) return text(413, "Solicitud demasiado grande");
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return text(400, "JSON inválido");
  }

  let out;
  try {
    out = await run(input);
  } catch (e) {
    console.error("[api] error inesperado:", e?.message || e);
    return text(500, "Error interno");
  }
  // El motivo exacto (clave, saldo, proveedor) queda en el registro del servidor, no se le cuenta al visitante.
  if (out.status >= 500) {
    console.warn(`[api] ${out.body}`);
    return text(out.status, "Servicio no disponible");
  }
  if (out.status !== 200) return text(out.status, out.body);
  return new Response(out.body, { headers: { "Content-Type": out.contentType, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}

// Vercel reescribe este encabezado con la IP real, así que el visitante no puede inventarla.
export const vercelIp = (request) => (request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
