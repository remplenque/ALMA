import { useEffect, useRef, useState } from "react";
import { AlmaFace } from "./Brand.jsx";

// Piezas del almacén dibujado (portada y login): las mismas del reel de Alma.

const still = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
export const prefersStill = still;

// true mientras el elemento está a la vista. Con once, queda en true la primera vez.
export function useInView({ once = false, margin = "0px 0px -18% 0px" } = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => {
        setInView(e.isIntersecting);
        if (e.isIntersecting && once) io.disconnect();
      },
      { rootMargin: margin }
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [once, margin]);
  return [ref, inView];
}

// Mientras habla, Alma alterna gestos para que se note que mueve la boca.
export function useTalk(active, rest = "smile") {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!active || still()) return setOpen(false);
    const t = setInterval(() => setOpen((o) => !o), 230);
    return () => clearInterval(t);
  }, [active]);
  return active ? (open ? "surprised" : "happy") : rest;
}

export function Wave({ bars = 9 }) {
  return (
    <span className="wave" aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => (
        <i key={i} style={{ "--i": i }} />
      ))}
    </span>
  );
}

// El equipo de mostrador con Alma adentro.
export function Totem({ mood = "smile", className = "", children }) {
  return (
    <div className={`totem ${className}`}>
      <div className="totem-case">
        <i className="totem-cam" />
        <div className="totem-screen" />
        <AlmaFace mood={mood} size={300} alt="" />
        <div className="totem-chin">
          <i />
          <img src="/brand/wordmark.webp" alt="" width="900" height="539" />
          <i />
        </div>
      </div>
      <div className="totem-foot" />
      {children}
    </div>
  );
}

// Don Mario: dos dibujos alineados, para que sonría sin saltos.
export function Mario({ happy = false, className = "" }) {
  return (
    <div className={`mario ${happy ? "is-happy" : ""} ${className}`}>
      <img src="/brand/reel/mario.webp" alt="" width="349" height="471" />
      <img src="/brand/reel/mario-feliz.webp" alt="" width="349" height="471" />
    </div>
  );
}

export function Receipt({ store = "Almacén Don Mario", lines, total, className = "" }) {
  return (
    <div className={`receipt ${className}`}>
      <b className="receipt-store">{store}</b>
      {lines.map(([name, price]) => (
        <p key={name}>
          <span>{name}</span>
          <span>{price}</span>
        </p>
      ))}
      <p className="receipt-total">
        <span>Total</span>
        <span>{total}</span>
      </p>
    </div>
  );
}

const SPIKES = 18;
const STAR = Array.from({ length: SPIKES * 2 }, (_, i) => {
  const r = i % 2 ? 41 : 49;
  const a = (i / (SPIKES * 2)) * Math.PI * 2;
  return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
}).join(" ");

export function Burst({ top, big, paper = false, className = "" }) {
  return (
    <div className={`burst ${paper ? "burst-paper" : ""} ${className}`}>
      <svg viewBox="0 0 104 104" aria-hidden="true">
        <polygon points={STAR} transform="translate(3 3)" fill="#111010" stroke="#111010" strokeWidth="2" strokeLinejoin="round" />
        <polygon points={STAR} fill={paper ? "#fff" : "#fd0551"} stroke="#111010" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      <p>
        <span>{top}</span>
        <strong>{big}</strong>
      </p>
    </div>
  );
}
