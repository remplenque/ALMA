import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const N = 32768;
const R = 8;
const P = 3;
const KEY_BYTES = 32;

const derive = (password, salt, n, r, p) =>
  new Promise((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, KEY_BYTES, { N: n, r, p, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key)))
  );

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, N, R, P);
  return ["scrypt", N, R, P, salt.toString("base64"), key.toString("base64")].join("$");
}

export async function checkPassword(password, stored) {
  const [, n, r, p, salt, key] = stored.split("$");
  const expected = Buffer.from(key, "base64");
  return timingSafeEqual(await derive(password, Buffer.from(salt, "base64"), Number(n), Number(r), Number(p)), expected);
}

// Se compara contra esta cuando el correo no existe, para que la demora no delate qué correos tienen cuenta.
let decoy;
export const decoyHash = () => (decoy ??= hashPassword(randomBytes(16).toString("hex")));
