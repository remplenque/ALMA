import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Play, Waveform } from "@phosphor-icons/react";
import { Logo, AlmaFace, BrandIcon } from "../components/Brand.jsx";
import { markIntroSeen } from "../components/Intro.jsx";
import { useAuth } from "../lib/auth.jsx";
import { unlockAudio } from "../lib/voice.js";

const examples = [
  ["register", "Ventas", "Dos panes y una bebida", "Arma la boleta mientras atiendes y descuenta lo vendido del inventario.", "happy"],
  ["basket", "Inventario", "¿Cuánto arroz me queda?", "Consulta las existencias y descubre qué productos tienes que reponer.", "smile"],
  ["notebook", "Fiados", "Anota dos lucas a la Rosa", "Lleva las deudas y los abonos de cada vecino en su propia ficha.", "wink"],
  ["coins", "Cierre del día", "¿Cuánto vendí hoy?", "Revisa las ventas y la ganancia del día antes de bajar la cortina.", "happy"],
];

export default function Landing() {
  const { loginDemo } = useAuth();
  const [selected, select] = useState(0);
  const [, , phrase, detail, mood] = examples[selected];

  function demo() {
    unlockAudio();
    markIntroSeen();
    window.scrollTo(0, 0);
    loginDemo();
  }

  return (
    <main className="landing">
      <header>
        <Logo />
        <nav aria-label="Principal">
          <a href="#funciones">Cómo funciona</a>
          <Link to="/login">Iniciar sesión</Link>
          <Link className="sign" to="/login?modo=crear">Crear cuenta <ArrowRight weight="bold" /></Link>
        </nav>
      </header>
      <section className="storefront">
        <div>
          <p className="eyeline"><Waveform size={27} weight="bold" /> Asistente por voz</p>
          <h1>Tu compañera<br />de <em>mostrador.</em></h1>
          <p className="pitch">Háblale a Alma mientras atiendes. Anota las ventas, cuida el inventario y lleva los fiados de tu almacén.</p>
          <div className="actions">
            <Link className="sign" to="/login?modo=crear">Crear mi cuenta <ArrowRight weight="bold" /></Link>
            <button onClick={demo}><Play weight="fill" /> Probar demo</button>
          </div>
        </div>
        <div className="kiosk" aria-hidden="true">
          <div className="awning">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</div>
          <span>¡Hola, casero!</span>
          <AlmaFace mood={mood} size={320} alt="" />
          {["bread", "cola", "heart", "star"].map(name => <BrandIcon key={name} className={name} name={name} size={100} />)}
        </div>
      </section>
      <section className="examples" id="funciones">
        <h2>¿Qué le puedes pedir a Alma?</h2>
        <div className="choices">
          {examples.map(([icon, label], i) => (
            <button key={label} aria-pressed={i === selected} onClick={() => select(i)}>
              <BrandIcon name={icon} size={38} /> {label}
            </button>
          ))}
        </div>
        <div className="sample" aria-live="polite">
          <strong><Waveform weight="bold" /> «{phrase}»</strong>
          <p>{detail}</p>
        </div>
        <button className="sign" onClick={demo}>Probar la demo <ArrowRight weight="bold" /></button>
      </section>
      <footer><Logo /><span>Hecha para los almacenes de barrio de Chile.</span><Link to="/login">Iniciar sesión</Link></footer>
    </main>
  );
}
