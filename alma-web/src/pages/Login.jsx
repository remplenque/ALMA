import { Link, useSearchParams } from "react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Eye, EyeSlash, Play, SignIn, Storefront } from "@phosphor-icons/react";
import { AlmaFace, Logo } from "../components/Brand.jsx";
import { Mario, Totem, useTalk } from "../components/Tienda.jsx";
import { markIntroSeen } from "../components/Intro.jsx";
import { DEMO_ACCOUNT, MIN_PASSWORD, useAuth } from "../lib/auth.jsx";
import { unlockAudio } from "../lib/voice.js";

const EMPTY = { storeName: "", owner: "", email: "", password: "" };

// Entrada a Alma: cada almacén tiene su cuenta. La cuenta demo entra sin contraseña.
export default function Login() {
  const { accounts, login, loginDemo, register } = useAuth();
  const [params, setParams] = useSearchParams();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [field, setField] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [talking, setTalking] = useState(true);
  const passRef = useRef(null);

  const creating = params.get("modo") === "crear";
  const storeName = form.storeName.trim();
  const picked = !creating && accounts.find((a) => a.email === form.email.trim().toLowerCase());

  // Lo que dice Alma cambia con lo que se va escribiendo.
  const line = error
    ? "Uy, algo no calza. Revisemos juntos."
    : field === "password"
      ? showPass ? "Ojo, que se ve la clave." : "No miro, tranquilo."
      : creating
        ? form.owner.trim() ? `¡Un gusto, ${form.owner.trim()}!` : storeName ? "¡Qué buen nombre!" : "Cuéntame de tu almacén y partimos."
        : picked ? `¡Hola, ${picked.store.owner}!` : "¡Hola, casero! ¿Quién atiende hoy?";
  const rest = error ? "surprised" : field === "password" && !showPass ? "wink" : creating ? "happy" : "smile";
  const mood = useTalk(talking && !error, rest);

  useEffect(() => {
    setTalking(true);
    const t = setTimeout(() => setTalking(false), 1100);
    return () => clearTimeout(t);
  }, [line]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // El toque de entrar también habilita el audio (iPad) y salta la intro: ya se tocó la pantalla.
  function ready() {
    unlockAudio();
    markIntroSeen();
  }

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      if (creating) await register(form);
      else await login(form.email, form.password);
      ready();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  function switchMode(next) {
    setParams(next === "crear" ? { modo: next } : {}, { replace: true });
    setError("");
    setForm((f) => ({ ...EMPTY, email: f.email }));
  }

  function pick(acc) {
    setForm((f) => ({ ...f, email: acc.email, password: "" }));
    setError("");
    passRef.current?.focus();
  }

  return (
    <main className="login">
      <div className="awning" aria-hidden="true" />
      <Link className="back-home" to="/">← Volver al inicio</Link>

      <section className="login-shop" aria-hidden="true">
        <div className="shop-sign">
          <span className="display">{creating ? storeName || "Tu almacén" : picked ? picked.store.name : <Logo />}</span>
        </div>
        <div className="login-scene">
          <Mario happy={creating || Boolean(picked)} />
          <Totem mood={mood} />
          <p className="say" key={line}>{line}</p>
        </div>
      </section>

      <section className={`login-card ${error ? "has-error" : ""}`} aria-labelledby="login-title">
        <div className="login-peek" aria-hidden="true">
          <AlmaFace mood={mood} size={92} alt="" />
          <p className="say" key={line}>{line}</p>
        </div>
        <h1 id="login-title" className="display">
          {creating ? "Crea tu cuenta" : "Entra a tu almacén"}
        </h1>

        <div className="segmented segmented-sm login-tabs" role="tablist" aria-label="Entrar o crear cuenta">
          <button type="button" role="tab" aria-selected={!creating} className={!creating ? "is-on" : ""} onClick={() => switchMode("entrar")}>
            Entrar
          </button>
          <button type="button" role="tab" aria-selected={creating} className={creating ? "is-on" : ""} onClick={() => switchMode("crear")}>
            Crear cuenta
          </button>
        </div>

        {!creating && accounts.length > 0 && (
          <div className="login-accounts">
            <span className="field-label">Cuentas en este equipo</span>
            <div className="chips">
              {accounts.map((a) => (
                <button key={a.id} type="button" className={`chip ${form.email === a.email ? "is-on" : ""}`} onClick={() => pick(a)}>
                  <Storefront size={18} weight="bold" /> {a.store.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <form className="form" onSubmit={submit} noValidate>
          {creating && (
            <div className="form-row">
              <label className="field">
                <span className="field-label">Nombre del almacén</span>
                <input className="input" value={form.storeName} onChange={set("storeName")} placeholder="Almacén La Esquina" autoComplete="organization" required />
              </label>
              <label className="field">
                <span className="field-label">Tu nombre</span>
                <input className="input" value={form.owner} onChange={set("owner")} placeholder="Rosa" autoComplete="given-name" required />
              </label>
            </div>
          )}
          <label className="field">
            <span className="field-label">Correo</span>
            <input className="input" type="email" inputMode="email" value={form.email} onChange={set("email")} placeholder="tucorreo@gmail.com" autoComplete={creating ? "email" : "username"} required />
          </label>
          <label className="field">
            <span className="field-label">Contraseña</span>
            <span className="pass">
              <input
                ref={passRef}
                className="input"
                type={showPass ? "text" : "password"}
                value={form.password}
                onChange={set("password")}
                onFocus={() => setField("password")}
                onBlur={() => setField("")}
                placeholder={creating ? `Mínimo ${MIN_PASSWORD} caracteres` : "Tu contraseña"}
                autoComplete={creating ? "new-password" : "current-password"}
                minLength={creating ? MIN_PASSWORD : undefined}
                required
              />
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setShowPass((v) => !v)} aria-label={showPass ? "Ocultar contraseña" : "Mostrar contraseña"}>
                {showPass ? <EyeSlash size={24} weight="bold" /> : <Eye size={24} weight="bold" />}
              </button>
            </span>
          </label>

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-pink btn-lg btn-block" disabled={busy}>
            {creating ? <ArrowRight size={22} weight="bold" /> : <SignIn size={22} weight="bold" />}
            {busy ? "Un momentito…" : creating ? "Crear mi cuenta" : "Entrar"}
          </button>
        </form>

        {!creating && (
          <>
            <div className="login-or" role="separator">
              <span>o</span>
            </div>

            <button
              type="button"
              className="btn btn-ink btn-lg btn-block login-demo"
              onClick={() => {
                ready();
                loginDemo();
              }}
            >
              <Play size={20} weight="fill" /> Entrar con la cuenta demo
            </button>
            <p className="muted small center login-demo-note">
              Sin contraseña: {DEMO_ACCOUNT.store.name}, con datos de ejemplo.
            </p>
          </>
        )}

        <p className="muted small login-privacy">Tus datos quedan solo en este navegador. Si borras los datos del sitio, perderás la cuenta y el almacén.</p>
      </section>
      <div className="counter" aria-hidden="true" />
    </main>
  );
}
