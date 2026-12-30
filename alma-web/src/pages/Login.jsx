import { Link } from "react-router";
import { useEffect, useState } from "react";
import { Eye, EyeSlash, SignIn } from "@phosphor-icons/react";
import { AlmaFace, Logo } from "../components/Brand.jsx";
import { Mario, Totem, useTalk } from "../components/Tienda.jsx";
import { markIntroSeen } from "../components/Intro.jsx";
import { useAuth } from "../lib/auth.jsx";
import { MAILTO } from "../lib/contacto.js";
import { unlockAudio } from "../lib/voice.js";

// Entrada a Alma. Las cuentas las crea el equipo desde la cuenta admin.
export default function Login() {
  const { login } = useAuth();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [field, setField] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [talking, setTalking] = useState(true);

  // Lo que dice Alma cambia con lo que se va escribiendo.
  const line = error
    ? "Uy, algo no calza. Revisemos juntos."
    : field === "password"
      ? showPass ? "Ojo, que se ve la clave." : "No miro, tranquilo."
      : "¡Hola, casero! ¿Quién atiende hoy?";
  const rest = error ? "surprised" : field === "password" && !showPass ? "wink" : "smile";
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
      await login(form.email, form.password);
      ready();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <div className="awning" aria-hidden="true" />
      <Link className="back-home" to="/">← Volver al inicio</Link>

      <section className="login-shop" aria-hidden="true">
        <div className="shop-sign">
          <span className="display"><Logo /></span>
        </div>
        <div className="login-scene">
          <Mario />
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
          Entra a tu almacén
        </h1>

        <form className="form" onSubmit={submit} noValidate>
          <label className="field">
            <span className="field-label">Correo</span>
            <input className="input" type="email" inputMode="email" value={form.email} onChange={set("email")} placeholder="tucorreo@gmail.com" autoComplete="username" required />
          </label>
          <label className="field">
            <span className="field-label">Contraseña</span>
            <span className="pass">
              <input
                className="input"
                type={showPass ? "text" : "password"}
                value={form.password}
                onChange={set("password")}
                onFocus={() => setField("password")}
                onBlur={() => setField("")}
                placeholder="Tu contraseña"
                autoComplete="current-password"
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
            <SignIn size={22} weight="bold" />
            {busy ? "Un momentito…" : "Entrar"}
          </button>
        </form>

        <p className="login-ask">
          ¿Aún no tienes Alma? <a href={MAILTO}>Escríbenos</a> y te mostramos una demo en vivo.
        </p>
      </section>
      <div className="counter" aria-hidden="true" />
    </main>
  );
}
