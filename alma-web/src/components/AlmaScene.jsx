import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowRight } from "@phosphor-icons/react";
import AlmaLive from "./AlmaLive.jsx";
import { BrandIcon, productIcon } from "./Brand.jsx";
import { prefersStill } from "./Tienda.jsx";
import { clp, qtyLabel } from "../lib/format.js";
import { getLevel } from "../lib/voice.js";

// La escena donde se conversa con Alma: el mostrador de la portada, con vida propia.
// Todo lo que se mueve solo es de fondo; nada cambia de lugar lo que se puede tocar.

const GESTURES = ["wink", "happy", "smile", "happy"];

// Alma esperando: cada tantos segundos hace un gesto cortito y vuelve a su cara.
export function useIdleGesture(active) {
  const [gesture, setGesture] = useState(null);
  useEffect(() => {
    if (!active || prefersStill()) return;
    let n = 0;
    let timer;
    const rest = () => {
      setGesture(null);
      timer = setTimeout(play, 5000 + Math.random() * 4000);
    };
    const play = () => {
      setGesture(GESTURES[n++ % GESTURES.length]);
      timer = setTimeout(rest, 1100);
    };
    timer = setTimeout(play, 3500);
    return () => {
      clearTimeout(timer);
      setGesture(null);
    };
  }, [active]);
  return gesture;
}

// Un contador que avanza solo mientras no se está usando la pantalla.
export function useTicker(active, ms) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!active || prefersStill()) return;
    const t = setInterval(() => setTick((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [active, ms]);
  return tick;
}

// El texto entra palabra por palabra, como si lo fuera diciendo.
export function Words({ text }) {
  const words = text.split(/\s+/);
  const step = Math.min(45, 1500 / words.length);
  return (
    <p className="words" key={text}>
      {words.map((w, i) => (
        <span key={i} style={{ animationDelay: `${Math.round(i * step)}ms` }}>
          {w}{" "}
        </span>
      ))}
    </p>
  );
}

// Lo que dice Alma. Si no cabe entero se desliza dentro del globo, y el borde se desvanece para que se note.
export function SpeechText({ children }) {
  const ref = useRef(null);
  const [more, setMore] = useState(false);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const el = ref.current;
    const check = () => {
      setScrolls(el.scrollHeight - el.clientHeight > 4);
      setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 4);
    };
    check();
    const watch = new ResizeObserver(check);
    watch.observe(el);
    el.addEventListener("scroll", check, { passive: true });
    return () => {
      watch.disconnect();
      el.removeEventListener("scroll", check);
    };
  }, []);
  return (
    <div className={`speech-text ${more ? "has-more" : ""}`} ref={ref} tabIndex={scrolls ? 0 : undefined}>
      {children}
    </div>
  );
}

// Alma detrás del mostrador, con los rayos de la portada girando lento a su espalda.
export function AlmaStage({ mood, listening, speaking, onTalk }) {
  const ref = useRef(null);

  // Mira apenas hacia el mouse. En pantallas táctiles queda solo el vaivén.
  useEffect(() => {
    if (prefersStill() || !matchMedia("(hover: hover)").matches) return;
    const el = ref.current;
    const move = (e) => {
      el.style.setProperty("--look-x", (e.clientX / innerWidth) * 2 - 1);
      el.style.setProperty("--look-y", (e.clientY / innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  // Mientras habla, el sol de atrás late con su voz.
  useEffect(() => {
    if (!speaking || prefersStill()) return;
    const el = ref.current;
    let raf;
    let soft = 0;
    const beat = () => {
      soft += (getLevel() - soft) * 0.2;
      el.style.setProperty("--beat", (1 + soft * 0.07).toFixed(3));
      raf = requestAnimationFrame(beat);
    };
    raf = requestAnimationFrame(beat);
    return () => {
      cancelAnimationFrame(raf);
      el.style.setProperty("--beat", 1);
    };
  }, [speaking]);

  return (
    <button
      ref={ref}
      className={`face-btn ${listening ? "is-listening" : ""}`}
      onClick={onTalk}
      aria-label={listening ? "Dejar de escuchar" : "Hablar con Alma"}
      aria-pressed={listening}
    >
      <span className="face-ring" aria-hidden="true" />
      <span className="sun" aria-hidden="true">
        <span className="rays" />
      </span>
      <span className="face-look">
        <AlmaLive mood={mood} size="var(--face-size)" listening={listening} source="home" />
      </span>
    </button>
  );
}

// Lo que hay arriba del mostrador: la boleta en curso o, si está vacía, algo de mercadería.
export function CounterGoods({ cart, products }) {
  const items = cart.map((c) => ({ ...c, product: products.find((p) => p.id === c.id) })).filter((c) => c.product);

  if (!items.length) {
    return (
      <div className="goods goods-idle" aria-hidden="true">
        <img src="/brand/reel/lata.webp" alt="" width="163" height="259" />
        <img src="/brand/reel/lata.webp" alt="" width="163" height="259" />
        <img src="/brand/reel/pan.webp" alt="" width="192" height="134" />
      </div>
    );
  }

  const total = items.reduce((sum, c) => sum + c.product.price * c.qty, 0);
  return (
    <Link to="/vender" className="goods goods-order" aria-label={`Boleta en curso: ${clp(Math.round(total))}. Ir a cobrar`}>
      {items.slice(-4).map((c) => (
        <span className="good-item" key={c.id}>
          <BrandIcon name={productIcon(c.product)} size={58} />
          <b key={c.qty}>{qtyLabel(c.qty, c.product.unit)}</b>
        </span>
      ))}
      <span className="goods-total">
        {clp(Math.round(total))} <ArrowRight size={18} weight="bold" />
      </span>
    </Link>
  );
}
