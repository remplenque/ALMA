import { Link, useSearchParams } from "react-router";
import { useRef, useState } from "react";
import { ArrowRight, SignIn, Storefront } from "@phosphor-icons/react";
import { AlmaFace, Logo } from "../components/Brand.jsx";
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
  const passRef = useRef(null);

  const creating = params.get("modo") === "crear";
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
      <Link className="back-home" to="/">← Volver al inicio</Link>
      <section className="login-hello" aria-hidden="true">
        <Logo size="lg" className="login-logo" />
        <div className="login-alma">
          <AlmaFace mood={error ? "surprised" : creating ? "happy" : "smile"} size={150} alt="" />
          <p className="login-bubble">{creating ? "¡Qué bueno! Cuéntame de tu almacén y partimos." : "¡Hola, casero! ¿Quién atiende hoy?"}</p>
        </div>
      </section>

      <section className="login-card" aria-labelledby="login-title">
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
            <input
              ref={passRef}
              className="input"
              type="password"
              value={form.password}
              onChange={set("password")}
              placeholder={creating ? `Mínimo ${MIN_PASSWORD} caracteres` : "Tu contraseña"}
              autoComplete={creating ? "new-password" : "current-password"}
              minLength={creating ? MIN_PASSWORD : undefined}
              required
            />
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
          Entrar con la cuenta demo
        </button>
        <p className="muted small center login-demo-note">
          Sin contraseña: {DEMO_ACCOUNT.store.name}, con datos de ejemplo.
        </p>

        <p className="muted small login-privacy">Tus datos quedan solo en este navegador. Si borras los datos del sitio, perderás la cuenta y el almacén.</p>
      </section>
    </main>
  );
}
