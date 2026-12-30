import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { ArrowsClockwise, Check, Copy, Key, MagnifyingGlass, PauseCircle, PencilSimple, PlayCircle, Plus, SignOut, Trash } from "@phosphor-icons/react";
import { AlmaFace, Logo, SectionTitle } from "../components/Brand.jsx";
import Modal from "../components/Modal.jsx";
import { callApi, useAuth } from "../lib/auth.jsx";
import { normalize } from "../lib/format.js";

const API = "/api/cuentas";
const MIN_PASSWORD = 8;
const KIND = { admin: "Admin", local: "Local", demo: "Demo" };

const day = (iso) => new Date(iso).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" });

// Fácil de dictar por teléfono: sin letras que se confundan (o/0, l/1).
function newPassword() {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  const pick = () => {
    for (;;) {
      const [n] = crypto.getRandomValues(new Uint8Array(1));
      if (n < 256 - (256 % abc.length)) return abc[n % abc.length];
    }
  };
  return Array.from({ length: 3 }, () => Array.from({ length: 4 }, pick).join("")).join("-");
}

function PasswordField({ value, onChange }) {
  return (
    <div className="field">
      <label className="field-label" htmlFor="adm-pass">Contraseña</label>
      <div className="adm-pass">
        <input id="adm-pass" className="input" value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck="false" required />
        <button type="button" className="btn btn-sm btn-paper" onClick={() => onChange(newPassword())}>
          <ArrowsClockwise size={18} weight="bold" /> Otra
        </button>
      </div>
      <span className="muted small">Mínimo {MIN_PASSWORD} caracteres. Se muestra solo ahora: después no se puede volver a ver.</span>
    </div>
  );
}

// Crear o editar. Al crear se define también la contraseña.
function AccountForm({ account, onSave, onClose }) {
  const isNew = !account;
  const [f, setF] = useState(() => ({
    kind: account?.kind || "local",
    storeName: account?.store.name || "",
    owner: account?.store.owner || "",
    email: account?.email || "",
    password: isNew ? newPassword() : "",
  }));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((cur) => ({ ...cur, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { storeName, owner, email, kind, password } = f;
      await onSave({ storeName, owner, email, ...(account?.kind === "admin" ? {} : { kind }), ...(isNew ? { password } : {}) });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      {account?.kind !== "admin" && (
        <div>
          <div className="segmented segmented-sm" role="radiogroup" aria-label="Tipo de cuenta">
            {["local", "demo"].map((k) => (
              <button key={k} type="button" role="radio" aria-checked={f.kind === k} className={f.kind === k ? "is-on" : ""} onClick={() => setF((cur) => ({ ...cur, kind: k }))}>
                {KIND[k]}
              </button>
            ))}
          </div>
          <p className="muted small adm-hint">{f.kind === "demo" ? "Parte con productos, ventas y vecinos de ejemplo, para mostrar Alma." : "Parte vacía, para que el local anote lo suyo."}</p>
        </div>
      )}
      <div className="form-row">
        <label className="field">
          <span className="field-label">Nombre del almacén</span>
          <input className="input" value={f.storeName} onChange={set("storeName")} placeholder="Almacén La Esquina" autoComplete="off" required />
        </label>
        <label className="field">
          <span className="field-label">Quién atiende</span>
          <input className="input" value={f.owner} onChange={set("owner")} placeholder="Rosa" autoComplete="off" required />
        </label>
      </div>
      <label className="field">
        <span className="field-label">Correo para entrar</span>
        <input className="input" type="email" value={f.email} onChange={set("email")} placeholder="rosa@gmail.com" autoComplete="off" required />
      </label>
      {isNew && <PasswordField value={f.password} onChange={(password) => setF((cur) => ({ ...cur, password }))} />}
      {error && <p className="login-error" role="alert">{error}</p>}
      <div className="modal-actions">
        <button type="button" className="btn btn-paper" onClick={onClose}>Cancelar</button>
        <button type="submit" className="btn btn-pink" disabled={busy}>{busy ? "Guardando…" : isNew ? "Crear cuenta" : "Guardar"}</button>
      </div>
    </form>
  );
}

function PasswordForm({ account, onSave, onClose }) {
  const [password, setPassword] = useState(newPassword);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError("");
        try {
          await onSave(password);
        } catch (err) {
          setError(err.message);
          setBusy(false);
        }
      }}
    >
      <PasswordField value={password} onChange={setPassword} />
      <p className="small adm-hint">{account.kind === "admin" ? "Tu sesión sigue abierta aquí y se cierra en los demás equipos." : "La contraseña anterior deja de servir y la cuenta se cierra en todos los equipos."}</p>
      {error && <p className="login-error" role="alert">{error}</p>}
      <div className="modal-actions">
        <button type="button" className="btn btn-paper" onClick={onClose}>Cancelar</button>
        <button type="submit" className="btn btn-pink" disabled={busy}>{busy ? "Guardando…" : "Cambiar contraseña"}</button>
      </div>
    </form>
  );
}

// Los datos para entregarle al local, listos para pegar en un WhatsApp.
function Credentials({ email, password, onClose }) {
  const [copied, setCopied] = useState(null);
  const text = `Tu cuenta de Alma\nEntra en: ${location.origin}/login\nCorreo: ${email}\nContraseña: ${password}`;
  return (
    <div className="form">
      <dl className="adm-creds">
        <div><dt>Correo</dt><dd>{email}</dd></div>
        <div><dt>Contraseña</dt><dd>{password}</dd></div>
      </dl>
      <p className="small adm-hint">Cópialos ahora: la contraseña no se vuelve a mostrar. Si se pierde, le pones una nueva.</p>
      {copied === false && <p className="login-error" role="alert">No se pudo copiar. Selecciona los datos y cópialos a mano.</p>}
      <div className="modal-actions">
        <button type="button" className="btn btn-paper" onClick={onClose}>Listo</button>
        <button type="button" className="btn btn-pink" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false))}>
          {copied ? <Check size={20} weight="bold" /> : <Copy size={20} weight="bold" />} {copied ? "Copiado" : "Copiar para enviar"}
        </button>
      </div>
    </div>
  );
}

function RemoveForm({ account, onRemove, onClose }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="form">
      <p>
        <strong>{account.store.name}</strong> no podrá volver a entrar y esto no se puede deshacer. Si es por un tiempo, mejor ponla en pausa.
      </p>
      {error && <p className="login-error" role="alert">{error}</p>}
      <div className="modal-actions">
        <button className="btn btn-paper" onClick={onClose}>Cancelar</button>
        <button
          className="btn btn-pink"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              await onRemove();
            } catch (err) {
              setError(err.message);
              setBusy(false);
            }
          }}
        >
          {busy ? "Eliminando…" : "Sí, eliminar"}
        </button>
      </div>
    </div>
  );
}

function Row({ a, busy, onOpen, onToggle }) {
  const name = a.store.name;
  return (
    <li className={`adm-row ${a.active ? "" : "is-paused"}`}>
      <div className="adm-who">
        <strong>{name}</strong>
        <span>{a.store.owner} · {a.email}</span>
      </div>
      <div className="adm-state">
        <span className={`tag ${a.kind === "local" ? "" : a.kind === "demo" ? "tag-debito" : "tag-warn"}`}>{KIND[a.kind]}</span>
        {!a.active && <span className="tag tag-warn">En pausa</span>}
        <small className="muted">{a.lastLoginAt ? `Entró el ${day(a.lastLoginAt)}` : "Aún no entra"}</small>
      </div>
      <div className="adm-actions">
        <button className="btn btn-sm btn-paper" onClick={() => onOpen("edit", a)} aria-label={`Editar ${name}`}><PencilSimple size={18} weight="bold" /> Editar</button>
        <button className="btn btn-sm btn-paper" onClick={() => onOpen("password", a)} aria-label={`Nueva contraseña para ${name}`}><Key size={18} weight="bold" /> Contraseña</button>
        {a.kind !== "admin" && (
          <>
            <button className="btn btn-sm btn-paper" disabled={busy} onClick={() => onToggle(a)} aria-label={`${a.active ? "Pausar" : "Activar"} ${name}`}>
              {a.active ? <PauseCircle size={18} weight="bold" /> : <PlayCircle size={18} weight="bold" />} {a.active ? "Pausar" : "Activar"}
            </button>
            <button className="icon-btn" onClick={() => onOpen("remove", a)} aria-label={`Eliminar ${name}`} title="Eliminar"><Trash size={20} weight="bold" /></button>
          </>
        )}
      </div>
    </li>
  );
}

// Panel de la cuenta admin: crea y administra las cuentas de los locales y las demos.
export default function Admin() {
  const { logout, expire } = useAuth();
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(null); // { type, account | email, password }
  const [toggling, setToggling] = useState(null);
  const close = () => setModal(null);
  // El aviso de cierre de una ventana llega tarde: no debe llevarse a la que se abrió después.
  const closeOnly = (type) => () => setModal((cur) => (cur?.type === type ? null : cur));

  const api = useCallback(
    async (method, body) => {
      try {
        return await callApi(API, method, body);
      } catch (e) {
        if (e.status === 401) expire();
        throw e;
      }
    },
    [expire]
  );

  const load = useCallback(() => {
    setError("");
    return api("GET").then((r) => setAccounts(r.accounts), (e) => setError(e.message));
  }, [api]);
  useEffect(() => void load(), [load]);

  const replace = (saved) => setAccounts((list) => list.map((a) => (a.id === saved.id ? saved : a)));

  async function toggle(a) {
    setToggling(a.id);
    setError("");
    try {
      replace((await api("PATCH", { id: a.id, active: !a.active })).account);
    } catch (e) {
      setError(e.message);
    }
    setToggling(null);
  }

  async function leave() {
    setError("");
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (e) {
      setError(e.message);
    }
  }

  const list = useMemo(() => (accounts || []).filter((a) => normalize(`${a.store.name} ${a.store.owner} ${a.email}`).includes(normalize(query))), [accounts, query]);
  const count = (f) => (accounts || []).filter(f).length;
  const target = modal?.account;

  return (
    <div className="site admin">
      <header className="site-header">
        <div className="container header-row">
          <span className="header-logo"><Logo /></span>
          <button className="btn btn-sm btn-paper" onClick={leave}><SignOut size={20} weight="bold" /> Cerrar sesión</button>
        </div>
      </header>
      <div className="awning" aria-hidden="true" />
      <main className="container page">
        <div className="page-head">
          <SectionTitle as="h1" title="Cuentas" kicker="Los almacenes que usan Alma" size="lg" />
          <button className="btn btn-pink" onClick={() => setModal({ type: "create" })}><Plus size={20} weight="bold" /> Crear cuenta</button>
        </div>

        {error && <p className="login-error adm-error" role="alert">{error} {!accounts && <button className="link-arrow" onClick={load}>Reintentar</button>}</p>}

        {accounts && (
          <section className="card">
            <div className="toolbar">
              <div className="search">
                <MagnifyingGlass size={20} weight="bold" />
                <input className="input" placeholder="Buscar cuenta…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar cuenta" />
              </div>
              <span className="muted small">
                {count((a) => a.kind === "local")} locales · {count((a) => a.kind === "demo")} demos · {count((a) => !a.active)} en pausa
              </span>
            </div>
            <ul className="adm-list">
              {list.map((a) => (
                <Row key={a.id} a={a} busy={toggling === a.id} onOpen={(type, account) => setModal({ type, account })} onToggle={toggle} />
              ))}
            </ul>
            {!list.length && <p className="empty">Ninguna cuenta calza con “{query}”.</p>}
          </section>
        )}
        {!accounts && !error && <p className="empty"><AlmaFace mood="neutral" size={72} alt="" /><br />Buscando las cuentas…</p>}
      </main>

      <Modal open={modal?.type === "create"} onClose={closeOnly("create")} title="Crear cuenta" kicker="Para un local o para mostrar Alma">
        <AccountForm
          onClose={close}
          onSave={async (data) => {
            const { account } = await api("POST", data);
            setAccounts((cur) => [...cur.filter((a) => a.kind === "admin"), account, ...cur.filter((a) => a.kind !== "admin")]);
            setModal({ type: "ready", email: account.email, password: data.password, title: "Cuenta lista", kicker: account.store.name });
          }}
        />
      </Modal>
      <Modal open={modal?.type === "edit"} onClose={closeOnly("edit")} title="Editar cuenta" kicker={target?.store.name}>
        <AccountForm
          account={target}
          onClose={close}
          onSave={async (data) => {
            replace((await api("PATCH", { id: target.id, ...data })).account);
            close();
          }}
        />
      </Modal>
      <Modal open={modal?.type === "password"} onClose={closeOnly("password")} title="Nueva contraseña" kicker={target?.store.name} size="sm">
        <PasswordForm
          account={target}
          onClose={close}
          onSave={async (password) => {
            await api("PATCH", { id: target.id, password });
            setModal({ type: "ready", email: target.email, password, title: "Contraseña cambiada", kicker: target.store.name });
          }}
        />
      </Modal>
      <Modal open={modal?.type === "ready"} onClose={closeOnly("ready")} title={modal?.title} kicker={modal?.kicker} size="sm">
        <Credentials email={modal?.email} password={modal?.password} onClose={close} />
      </Modal>
      <Modal open={modal?.type === "remove"} onClose={closeOnly("remove")} title="¿Eliminar esta cuenta?" kicker={target?.email} size="sm">
        <RemoveForm
          account={target}
          onClose={close}
          onRemove={async () => {
            await api("DELETE", { id: target.id });
            setAccounts((cur) => cur.filter((a) => a.id !== target.id));
            close();
          }}
        />
      </Modal>
    </div>
  );
}
