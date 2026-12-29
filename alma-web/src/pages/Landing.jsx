import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Check, EnvelopeSimple, Pause, Play } from "@phosphor-icons/react";
import { Logo, AlmaFace, BrandIcon, preloadFaces } from "../components/Brand.jsx";
import { Burst, Mario, Receipt, Totem, Wave, prefersStill, useInView, useTalk } from "../components/Tienda.jsx";

const EMAIL = "contacto@soyalma.cl";
const MAILTO = `mailto:${EMAIL}?subject=${encodeURIComponent("Quiero ver una demo en vivo de Alma")}`;

// La portada sigue el guion del reel: el almacén de día, la noche en que nada cuadra,
// Alma que ofrece una mano, lo que hace, y cuánto cuesta.
export default function Landing() {
  useEffect(preloadFaces, []);

  return (
    <main className="landing">
      <header>
        <Logo />
        <nav aria-label="Principal">
          <a href="#funciones">Cómo funciona</a>
          <a href="#precio">Precio</a>
          <Link to="/login">Iniciar sesión</Link>
          <Link className="sign" to="/login?modo=crear">Crear cuenta</Link>
        </nav>
      </header>
      <Hero />
      <Night />
      <Features />
      <NoMess />
      <Price />
      <Questions />
      <Closing />
      <footer>
        <span>Hecha para los almacenes de barrio de Chile.</span>
        <a href={MAILTO}>{EMAIL}</a>
        <Link to="/privacidad">Privacidad</Link>
        <Link to="/terminos">Términos</Link>
        <Link to="/login">Iniciar sesión</Link>
      </footer>
    </main>
  );
}

// La demo la mostramos nosotros, en vivo: se pide por correo.
function WriteUs() {
  return (
    <a className="write-us" href={MAILTO}>
      <EnvelopeSimple size={28} weight="fill" aria-hidden="true" />
      <span>Escríbenos <small>para mostrarte una demo en vivo</small></span>
    </a>
  );
}

/* ---------- 1. El almacén de día: una venta completa, en bucle ---------- */

// 0 espera · 1 Mario pide · 2 Alma cobra · 3 anotado
const BEATS = [1100, 3000, 3000, 2600];

function Hero() {
  const [ref, inView] = useInView({ margin: "0px" });
  const [beat, setBeat] = useState(() => (prefersStill() ? 3 : 0));
  const [playing, setPlaying] = useState(() => !prefersStill());
  const mood = useTalk(beat === 2 && playing, beat === 3 ? "wink" : "smile");

  useEffect(() => {
    if (!playing || !inView) return;
    const t = setTimeout(() => setBeat((b) => (b + 1) % BEATS.length), BEATS[beat]);
    return () => clearTimeout(t);
  }, [beat, playing, inView]);

  return (
    <section className="hero" ref={ref}>
      <div className="awning" />
      <div className="hero-grid">
        <div className="hero-copy">
          <h1>
            Tu compañera <span className="nowrap">de <em className="pop">mostrador</em></span>
          </h1>
          <p className="pitch">Háblale a Alma mientras atiendes. Ella anota las ventas, cuida el inventario y lleva los fiados de tu almacén.</p>
          <div className="actions">
            <Link className="sign" to="/login?modo=crear">Crear mi cuenta <ArrowRight weight="bold" /></Link>
            <WriteUs />
          </div>
        </div>
        <div className={`shop beat-${beat}`} aria-hidden="true">
          <p className="say say-mario">Alma, dos Cocas y medio kilo de hallulla</p>
          <Mario happy={beat === 3} />
          <Totem mood={mood}>
            <span className="pill pill-wave"><Wave /></span>
            <span className="pill pill-done">anotado <Check weight="bold" /></span>
          </Totem>
          <p className="say say-alma">Son tres mil pesos</p>
          <Receipt lines={[["2 Coca-Cola", "$1.900"], ["½ kg hallulla", "$1.100"]]} total="$3.000" />
          <img className="good can-a" src="/brand/reel/lata.webp" alt="" width="163" height="259" />
          <img className="good can-b" src="/brand/reel/lata.webp" alt="" width="163" height="259" />
          <img className="good loaf" src="/brand/reel/pan.webp" alt="" width="192" height="134" />
        </div>
      </div>
      <div className="counter">
        <button className="hero-toggle" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pausar la animación" : "Reproducir la animación"}>
          {playing ? <Pause weight="fill" /> : <Play weight="fill" />}
        </button>
      </div>
    </section>
  );
}

/* ---------- 2. La noche: avanza con el scroll y termina con Alma ---------- */

const PAINS = 4;

function Night() {
  const ref = useRef(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const at = Math.min(1, Math.max(0, -r.top / (r.height - window.innerHeight))) * (PAINS + 1);
      setStep(Math.min(PAINS, Math.floor(at)));
      el.style.setProperty("--iris", Math.min(1, Math.max(0, (at - PAINS + 0.25) / 0.6)).toFixed(3));
    };
    const onScroll = () => (raf ||= requestAnimationFrame(read));
    read();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
    };
  }, []);

  const on = (i) => (step === i || (i === PAINS - 1 && step === PAINS) ? "is-on" : "");

  return (
    <section className="night" ref={ref} aria-label="Lo que le pasa a un almacén, y cómo ayuda Alma">
      <div className="night-stage">
        <div className="night-words">
          <p className="night-tag">Si tienes un almacén, esto te suena</p>
          <div className="night-lines">
            <h2 className={on(0)}>11 de la noche y la caja <b>no</b> <b>me</b> <b>cuadra</b></h2>
            <h2 className={on(1)}>El pan se me <b>acabó</b> justo a la hora de <b>once</b></h2>
            <h2 className={on(2)}>¿Y el <b>fiado</b> del vecino? ¿Dónde lo <b>anoté?</b></h2>
            <h2 className={on(3)}>Trabajo <b>todo</b> <b>el</b> <b>día</b> y no sé <b>cuánto</b> <b>gané</b></h2>
          </div>
          <div className="night-dots" aria-hidden="true">
            {Array.from({ length: PAINS }, (_, i) => <i key={i} className={i <= step ? "is-on" : ""} />)}
          </div>
        </div>

        <div className="night-scene" aria-hidden="true">
          <div className="lamp">
            <svg viewBox="0 0 600 700" preserveAspectRatio="xMidYMin meet">
              <polygon points="262,92 338,92 590,700 10,700" fill="#1f2223" />
              <polygon points="276,92 324,92 440,700 160,700" fill="#303232" />
              <path d="M300 0V30" stroke="#fff" strokeWidth="4" />
              <circle cx="300" cy="92" r="20" fill="#fff" />
              <path d="M232 90a68 60 0 0 1 136 0z" fill="#111010" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
            </svg>
          </div>
          <div className={`prop prop-till ${on(0)}`}>
            <Clock />
            <img src="/brand/reel/mario-caja.webp" alt="" width="624" height="1067" />
            <strong className="plate">Faltan $18.400</strong>
          </div>
          <div className={`prop prop-bread ${on(1)}`}>
            <div className="shelf">
              {[0, 1, 2, 3, 4].map((i) => <img key={i} style={{ "--i": i }} src="/brand/reel/pan.webp" alt="" width="192" height="134" />)}
              <strong className="plate">No queda pan</strong>
            </div>
            <span className="say">¿Hay pan, vecino?</span>
            <span className="say">¿Y hallulla?</span>
            <span className="say">Ya, chao…</span>
          </div>
          <div className={`prop prop-book ${on(2)}`}>
            <ul className="book">
              <li>Don Carlos $6.000 ¿o 8?</li>
              <li>la vecina del 3B…</li>
              <li><s>Manuel $5.400</s></li>
              <li>Rosita ¿pagó?</li>
              <li>pan y bebida ¿¿quién??</li>
              <li>$3.200 + 7.400 + …</li>
            </ul>
          </div>
          <div className={`prop prop-sum ${on(3)}`}><Slot run={step === 3} /></div>
          <img className={`night-mario ${step === 0 ? "" : "is-on"} ${step === 2 ? "is-down" : ""}`} src="/brand/reel/mario-cansado.webp" alt="" width="467" height="564" />
          <div className="night-counter" />
        </div>

        <div className="iris" inert={step < PAINS}>
          <div className="rays" />
          <div className="iris-body">
            <div className="iris-words">
              <h2>Oye… ¿te doy una <b>mano?</b></h2>
              <p>Soy Alma. Tú me hablas como a una vecina y yo llevo las cuentas.</p>
              <WriteUs />
            </div>
            <div className="greet" aria-hidden="true">
              <AlmaFace mood={step === PAINS ? "happy" : "smile"} size={420} alt="" />
              <img className="hand" src="/brand/reel/mano.webp" alt="" width="342" height="479" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Clock() {
  return (
    <svg className="clock" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="46" fill="#fff" />
      <circle cx="50" cy="50" r="40" fill="#fff" stroke="#111010" strokeWidth="4" />
      {Array.from({ length: 12 }, (_, i) => <path key={i} d="M50 15v6" stroke="#111010" strokeWidth="3" transform={`rotate(${i * 30} 50 50)`} />)}
      <path d="M50 50V31" stroke="#111010" strokeWidth="6" strokeLinecap="round" transform="rotate(-30 50 50)" />
      <path d="M50 50V24" stroke="#111010" strokeWidth="4" strokeLinecap="round" />
      <path className="clock-sec" d="M50 56V22" stroke="#111010" strokeWidth="2" />
    </svg>
  );
}

// La cifra que da vueltas y no llega a nada.
function Slot({ run }) {
  const [text, setText] = useState("$???");
  useEffect(() => {
    if (!run || prefersStill()) return setText("$???");
    let n = 0;
    const t = setInterval(() => {
      n += 1;
      if (n > 22) {
        clearInterval(t);
        return setText("$???");
      }
      setText(`$${String(Math.floor(Math.random() * 900) + 100)}.${String(Math.floor(Math.random() * 1000)).padStart(3, "0")}`);
    }, 75);
    return () => clearInterval(t);
  }, [run]);
  return <strong className="slot">{text}</strong>;
}

/* ---------- 3. Lo que hace: se toca una frase y Alma responde ---------- */

const ASKS = [
  { icon: "register", label: "Ventas", phrase: "Un arroz, un aceite y una leche", detail: "Alma arma la boleta mientras atiendes y descuenta lo vendido del inventario.", View: Sale },
  { icon: "basket", label: "Inventario", phrase: "¿Cuánta hallulla me queda?", detail: "Te dice lo que hay y te avisa antes de que se acabe. Prueba el botón de pedir.", View: Stock },
  { icon: "notebook", label: "Fiados", phrase: "Anota dos lucas a la Tía Rosita", detail: "Cada vecino tiene su ficha, con lo que debe y lo que ha abonado.", View: Tab },
  { icon: "coins", label: "Cierre del día", phrase: "¿Cuánto gané hoy?", detail: "Al bajar la cortina te cuenta la ganancia limpia, sin que saques cuentas.", View: Close },
];

function Features() {
  const [selected, select] = useState(0);
  const [ref, seen] = useInView({ once: true });
  const [listening, setListening] = useState(false);
  const { phrase, detail, View } = ASKS[selected];
  const answered = seen && !listening;
  const [fresh, setFresh] = useState(false);
  const bench = useRef(null);
  const mood = useTalk(fresh, "smile");

  // En pantallas angostas la respuesta queda más abajo: se lleva a la vista.
  function pick(i) {
    select(i);
    if (matchMedia("(max-width: 820px)").matches) bench.current.scrollIntoView({ block: "center", behavior: prefersStill() ? "auto" : "smooth" });
  }

  // Primero escucha la frase, después contesta.
  useEffect(() => {
    if (!seen || prefersStill()) return;
    setListening(true);
    setFresh(false);
    const a = setTimeout(() => { setListening(false); setFresh(true); }, 950);
    const b = setTimeout(() => setFresh(false), 2600);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [selected, seen]);

  return (
    <section className="features" id="funciones">
      <div className="awning" />
      <h2>Tú me hablas, <span className="nowrap">¡y yo anoto <em className="pop">todo!</em></span></h2>
      <p className="blurb">Toca una frase y mira lo que hace Alma.</p>
      <div className="features-grid" ref={ref}>
        <div className="choices">
          {ASKS.map(({ icon, label, phrase: p }, i) => (
            <button key={label} aria-pressed={i === selected} onClick={() => pick(i)}>
              <BrandIcon name={icon} size={44} />
              <span><small>{label}</small>«{p}»</span>
            </button>
          ))}
        </div>
        <div className="bench" ref={bench}>
          <div className="sample" aria-live="polite">
            <p className="echo">{listening ? <Wave bars={13} /> : <>«{phrase}»</>}</p>
            {answered && (
              <div className="answer" key={selected}>
                <View />
                <p className="detail">{detail}</p>
              </div>
            )}
          </div>
          <AlmaFace mood={listening ? "neutral" : mood} size={200} alt="" />
        </div>
      </div>
      <div className="counter">
        <WriteUs />
      </div>
    </section>
  );
}

function Sale() {
  return <Receipt lines={[["1 Arroz Banquete 1 kg", "$1.850"], ["1 Aceite 900 ml", "$2.590"], ["1 Leche 1 L", "$1.250"]]} total="$5.690" />;
}

function Stock() {
  const [asked, setAsked] = useState(false);
  return (
    <div className="stock">
      <div className="notice">
        <span className="notice-icon"><img src="/brand/reel/pan.webp" alt="" width="192" height="134" /></span>
        <p><strong>{asked ? "Pan en camino" : "Queda poco pan"}</strong>{asked ? "Pediste 20 kg de hallulla" : "Quedan 3 kg de hallulla"}</p>
        <button onClick={() => setAsked(true)} disabled={asked}>{asked ? <>¡Listo! <Check weight="bold" /></> : "Pedir 20 kg"}</button>
      </div>
      <div className={`shelf ${asked ? "is-full" : ""}`} aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => <img key={i} style={{ "--i": i }} src="/brand/reel/pan.webp" alt="" width="192" height="134" />)}
      </div>
    </div>
  );
}

function Tab() {
  return (
    <div className="ledger">
      <p className="ledger-head"><b>Fiados</b><span>Total $37.000</span></p>
      <p><span>Don Carlos</span><span>$14.500</span></p>
      <p><span>Sra. Gladys</span><span>$9.800</span></p>
      <p><span>Profe Manuel</span><span>$6.200</span></p>
      <p className="is-new"><span>Tía Rosita <mark>+$2.000</mark></span><span>$6.500</span></p>
      <strong className="stamp">Al día</strong>
    </div>
  );
}

const WEEK = [["L", 34], ["M", 42], ["M", 30], ["J", 50], ["V", 58], ["S", 48], ["Hoy", 80]];
const GAIN = 68400;

function Close() {
  const [n, setN] = useState(() => (prefersStill() ? GAIN : 0));
  useEffect(() => {
    if (prefersStill()) return;
    const start = performance.now();
    let raf;
    const tick = (t) => {
      const p = Math.min(1, Math.max(0, (t - start) / 1100));
      setN(Math.round((GAIN * (1 - (1 - p) ** 3)) / 10) * 10);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="gain">
      <p className="gain-head"><b>Ganancia limpia de hoy</b><span>ejemplo</span></p>
      <strong className="pop" aria-hidden="true">${n.toLocaleString("es-CL")}</strong>
      <span className="sr-only">$68.400</span>
      <div className="bars" aria-hidden="true">
        {WEEK.map(([d, h], i) => <div key={i}><i style={{ height: `${h}%`, "--i": i }} />{d}</div>)}
      </div>
      <div className="confetti" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ "--i": i, "--x": `${(i * 37) % 100}%` }} />)}</div>
    </div>
  );
}

/* ---------- 4. Sin planillas, sin enredos ---------- */

const CELLS = ["#REF!", "#N/A", "=SUMA(", "####", "0,19"];

function NoMess() {
  const [ref, seen] = useInView({ once: true, margin: "0px 0px -35% 0px" });
  return (
    <section className={`nomess ${seen ? "is-seen" : ""}`} ref={ref}>
      <div className="rays" />
      <div>
        <h2>Sin planillas</h2>
        <div className="crossed" aria-hidden="true">
          <div className="planilla">
            <p>planilla_final_FINAL(3).xlsx</p>
            <div>{Array.from({ length: 20 }, (_, i) => <span key={i}>{CELLS[(i * 3 + (i >> 2)) % 5]}</span>)}</div>
          </div>
          <Cross />
        </div>
      </div>
      <div>
        <h2>Sin enredos</h2>
        <div className="crossed" aria-hidden="true">
          <svg className="tangle" viewBox="0 0 240 150" fill="none" stroke="#111010" strokeWidth="7" strokeLinecap="round">
            <path pathLength="1" d="M12 78C60 20 92 132 136 60S210 8 222 62 150 142 104 104 34 34 88 26s96 70 60 96-108-6-92-44 128-46 154 6-60 70-118 44-70-74-6-76 118 44 92 66" />
          </svg>
          <Cross />
        </div>
      </div>
    </section>
  );
}

function Cross() {
  return (
    <svg className="cross" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" strokeLinecap="round">
      {["M12 14L88 86", "M88 14L12 86"].map((d) => (
        <g key={d}>
          <path pathLength="1" d={d} stroke="#fff" strokeWidth="17" />
          <path pathLength="1" d={d} stroke="#111010" strokeWidth="11" />
        </g>
      ))}
    </svg>
  );
}

/* ---------- 5. El equipo y el precio ---------- */

function Price() {
  const [ref, seen] = useInView({ once: true });
  return (
    <section className={`price ${seen ? "is-seen" : ""}`} id="precio" ref={ref}>
      <div className="awning" />
      <div className="price-grid">
        <div className="price-scene" aria-hidden="true">
          <Totem mood="happy" />
          <Burst className="burst-a" top="El equipo" big="$0" />
          <Burst className="burst-b" top="Primer mes" big="Gratis" paper />
        </div>
        <div className="price-copy">
          <h2>El equipo te sale <em className="pop">cero pesos</em></h2>
          <p className="blurb">Te lo prestamos mientras uses Alma. El primer mes es gratis y después pagas <strong>$35.000 + IVA al mes</strong>.</p>
          <ul>
            <li><BrandIcon name="face" size={40} /><span><b>Pantalla de 13 pulgadas</b> para ver a Alma, la boleta y tus cuentas.</span></li>
            <li><BrandIcon name="camera" size={40} /><span><b>Cámara</b> que reconoce los productos que le enseñas y lee códigos de barra.</span></li>
            <li><BrandIcon name="speech" size={40} /><span><b>Micrófono y parlante</b> para conversar sin soltar lo que tienes en las manos.</span></li>
          </ul>
          <div className="actions">
            <Link className="sign" to="/login?modo=crear">Crear mi cuenta <ArrowRight weight="bold" /></Link>
            <WriteUs />
          </div>
        </div>
      </div>
      <div className="counter" />
    </section>
  );
}

/* ---------- 6. Preguntas ---------- */

const FAQ = [
  ["¿Tengo que saber de computación?", "No. Le hablas como a cualquier persona: «dos panes y una bebida», «anota dos lucas a la Rosita». Si prefieres, también puedes tocar la pantalla."],
  ["¿Puedo verla funcionando antes de crear mi cuenta?", <>Sí. Escríbenos a <a href={MAILTO}>{EMAIL}</a> y te mostramos una demo en vivo.</>],
  ["¿Sirve para lo que vendo a granel?", "Sí. El pan, las verduras y todo lo que va por peso se anota con el peso exacto de la pesa."],
  ["¿Dónde quedan mis datos?", <>Se guardan en el navegador donde creas la cuenta: si borras los datos del sitio, se pierden la cuenta y el almacén. Para conversar contigo, Alma envía lo necesario a sus servicios de inteligencia artificial y de voz. Lo contamos en <Link to="/privacidad">Privacidad</Link>.</>],
];

function Questions() {
  return (
    <section className="faq">
      <h2>Lo que nos preguntan</h2>
      <div>
        {FAQ.map(([q, a]) => (
          <details key={q} name="faq">
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/* ---------- 7. Cierre ---------- */

function Closing() {
  const [ref, inView] = useInView();
  return (
    <section className={`closing ${inView ? "is-seen" : ""}`} ref={ref}>
      <div className="closing-alma" aria-hidden="true">
        <AlmaFace mood={inView ? "happy" : "smile"} size={320} alt="" />
        <img className="hand" src="/brand/reel/mano.webp" alt="" width="342" height="479" />
        {[0, 1, 2, 3].map((i) => (
          <svg key={i} className="heart" style={{ "--i": i }} viewBox="0 0 32 30"><path d="M16 27C6 19 3 14 3 9.5a6.5 6.5 0 0 1 13-2 6.5 6.5 0 0 1 13 2C29 14 26 19 16 27z" fill="#fd0551" stroke="#111010" strokeWidth="2.5" strokeLinejoin="round" /></svg>
        ))}
      </div>
      <div className="closing-copy">
        <Logo size="lg" />
        <h2 className="tagline">Tu compañera de mostrador</h2>
        <div className="actions">
          <Link className="sign" to="/login?modo=crear">Crear mi cuenta <ArrowRight weight="bold" /></Link>
          <WriteUs />
        </div>
        <p className="address">Nuestro correo: <a href={MAILTO}>{EMAIL}</a></p>
      </div>
    </section>
  );
}
