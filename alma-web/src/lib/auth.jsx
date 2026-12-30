import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

// Cuentas de Alma. Viven en el servidor (api/_accounts.js) y las crea la cuenta admin.
// La llave de la sesión va en una cookie que el código de la página no puede leer. Aquí se recuerda
// solo quién entró, para abrir al instante y seguir atendiendo si se corta internet.
const ME_KEY = "alma:cuenta:v2";
const OLD_ACCOUNTS_KEY = "alma:accounts:v1"; // cuentas de antes, creadas en cada navegador

// Dónde se guardan en este equipo los datos del almacén de cada cuenta.
export const dataKey = (account) => `alma:v1:${account.id}`;

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function remember(account) {
  try {
    if (account) localStorage.setItem(ME_KEY, JSON.stringify(account));
    else localStorage.removeItem(ME_KEY);
  } catch {
    /* sin almacenamiento: la sesión dura hasta recargar */
  }
}

// Quien ya usaba Alma en este equipo con el mismo correo conserva lo que tenía anotado.
function bringOldData(account) {
  if (account.kind !== "local") return;
  try {
    const old = read(OLD_ACCOUNTS_KEY, []).find((a) => a.email === account.email);
    const data = old && localStorage.getItem(`alma:v1:${old.id}`);
    if (data && !localStorage.getItem(dataKey(account))) localStorage.setItem(dataKey(account), data);
  } catch {
    /* sin almacenamiento no hay nada que traer */
  }
}

// Habla con /api/sesion y /api/cuentas. Lanza un error con .status y un mensaje que se puede mostrar.
export async function callApi(path, method = "GET", body) {
  let res;
  try {
    res = await fetch(path, { method, ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
  } catch {
    throw new Error("No hay conexión con Alma. Revisa el internet y prueba de nuevo.");
  }
  const data = await res.json().catch(() => null);
  if (res.ok && data) return data;
  throw Object.assign(new Error(data?.error || "Algo falló de nuestro lado. Prueba de nuevo en un momento."), { status: res.status });
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [account, setAccount] = useState(() => read(ME_KEY, null));

  const enter = useCallback((acc) => {
    remember(acc);
    setAccount(acc);
  }, []);

  // Al abrir y al volver a la pestaña se confirma con el servidor: la cuenta pudo cambiar, quedar en pausa
  // o cerrarse. Sin internet se sigue con lo que hay.
  const signedIn = Boolean(account);
  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const { account: fresh } = await callApi("/api/sesion");
        if (alive) {
          remember(fresh);
          setAccount((cur) => (JSON.stringify(cur) === JSON.stringify(fresh) ? cur : fresh));
        }
      } catch (e) {
        if (alive && e.status === 401) enter(null);
      }
    };
    check();
    document.addEventListener("visibilitychange", check);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", check);
    };
  }, [signedIn, enter]);

  const login = useCallback(
    async (email, password) => {
      const { account: acc } = await callApi("/api/sesion", "POST", { email, password });
      bringOldData(acc);
      enter(acc);
    },
    [enter]
  );

  // Sin conexión no se puede cerrar en el servidor: se avisa, porque la cookie seguiría sirviendo.
  const logout = useCallback(async () => {
    await callApi("/api/sesion", "DELETE");
    enter(null);
  }, [enter]);

  // El servidor dijo que la sesión ya no vale.
  const expire = useCallback(() => enter(null), [enter]);

  const value = useMemo(() => ({ account, login, logout, expire }), [account, login, logout, expire]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
