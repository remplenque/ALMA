import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { STORE } from "../data/seed.js";
import { uid } from "./format.js";

// Cuentas de Alma. Por ahora viven en este equipo (localStorage): cada cuenta tiene su propio almacén
// y sus propios datos. Para cuentas que se usen desde varios equipos, este módulo es el que se cambia
// por un servidor; el resto de la app solo usa useAuth().
const ACCOUNTS_KEY = "alma:accounts:v1";
const SESSION_KEY = "alma:session:v1";
const ITERATIONS = 150000;
export const MIN_PASSWORD = 6;

// La cuenta demo entra sin contraseña y usa los datos de ejemplo de siempre (clave "alma:v1").
export const DEMO_ACCOUNT = Object.freeze({
  id: "demo",
  demo: true,
  email: null,
  store: { name: STORE.name, owner: STORE.owner, place: STORE.place },
});

// Dónde se guardan los datos del almacén de cada cuenta.
export function dataKey(account) {
  return account.demo ? "alma:v1" : `alma:v1:${account.id}`;
}

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    if (key === ACCOUNTS_KEY) throw new Error("No pudimos guardar tu cuenta. Revisa el espacio y los permisos de este navegador.");
  }
}

const loadAccounts = () => read(ACCOUNTS_KEY, []);
const normEmail = (e) => String(e || "").trim().toLowerCase();

// Lo que la app puede ver de una cuenta: nunca la contraseña ni su sal.
function publicAccount(a) {
  return { id: a.id, demo: false, email: a.email, store: a.store };
}

function restoreSession() {
  const id = read(SESSION_KEY, null)?.accountId;
  if (!id) return null;
  if (id === DEMO_ACCOUNT.id) return DEMO_ACCOUNT;
  const found = loadAccounts().find((a) => a.id === id);
  return found ? publicAccount(found) : null;
}

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function hashPassword(password, salt) {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Para usar cuentas con contraseña, abre Alma con https (o en este mismo computador). La cuenta demo sí funciona.");
  }
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, key, 256);
  return b64(bits);
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [account, setAccount] = useState(restoreSession);
  const [accounts, setAccounts] = useState(() => loadAccounts().map(publicAccount));

  const enter = useCallback((acc) => {
    write(SESSION_KEY, { accountId: acc.id });
    setAccount(acc);
    return acc;
  }, []);

  const loginDemo = useCallback(() => enter(DEMO_ACCOUNT), [enter]);

  const login = useCallback(
    async (email, password) => {
      const found = loadAccounts().find((a) => a.email === normEmail(email));
      // Mismo mensaje si no existe el correo o si la contraseña no calza.
      const fail = new Error("El correo o la contraseña no calzan. Revísalos y prueba de nuevo.");
      if (!found) throw fail;
      const hash = await hashPassword(password, unb64(found.salt));
      if (hash !== found.hash) throw fail;
      return enter(publicAccount(found));
    },
    [enter]
  );

  const register = useCallback(
    async ({ storeName, owner, email, password }) => {
      const name = String(storeName || "").trim();
      const who = String(owner || "").trim();
      const mail = normEmail(email);
      if (!name) throw new Error("Falta el nombre del almacén.");
      if (!who) throw new Error("Falta tu nombre, para saber cómo saludarte.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) throw new Error("Ese correo no se ve bien. Revísalo.");
      if (String(password || "").length < MIN_PASSWORD) throw new Error(`La contraseña necesita al menos ${MIN_PASSWORD} caracteres.`);
      const all = loadAccounts();
      if (all.some((a) => a.email === mail)) throw new Error("Ya hay una cuenta con ese correo en este equipo. Entra con ella.");

      const salt = crypto.getRandomValues(new Uint8Array(16));
      const created = {
        id: uid("acc"),
        email: mail,
        store: { name, owner: who, place: "" },
        salt: b64(salt),
        hash: await hashPassword(password, salt),
        createdAt: Date.now(),
      };
      const next = [...all, created];
      write(ACCOUNTS_KEY, next);
      setAccounts(next.map(publicAccount));
      return enter(publicAccount(created));
    },
    [enter]
  );

  const logout = useCallback(() => {
    write(SESSION_KEY, null);
    setAccount(null);
  }, []);

  const value = useMemo(() => ({ account, accounts, login, loginDemo, register, logout }), [account, accounts, login, loginDemo, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
