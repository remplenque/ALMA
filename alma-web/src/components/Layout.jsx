import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from "react-router";
import { BellRinging, List, SignOut, SpeakerHigh, SpeakerSlash, UserCircle, X } from "@phosphor-icons/react";
import AlmaLive from "./AlmaLive.jsx";
import Push from "./Push.jsx";
import Intro, { introSeen, markIntroSeen } from "./Intro.jsx";
import Modal from "./Modal.jsx";
import { AlmaFace, BrandIcon, Logo, preloadFaces } from "./Brand.jsx";
import { useStore, useToasts } from "../lib/store.jsx";
import { useAuth } from "../lib/auth.jsx";
import { stop, unlockAudio, useSpeech } from "../lib/voice.js";

const NAV = [
  { to: "/", label: "Alma", icon: "face", end: true },
  { to: "/vender", label: "Vender", icon: "register" },
  { to: "/inventario", label: "Inventario", icon: "basket" },
  { to: "/fiados", label: "Fiados", icon: "notebook" },
  { to: "/hoy", label: "Resumen", icon: "house" },
  { to: "/cierre", label: "Cierre", icon: "closed" },
];

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  return now;
}

// Quién tiene la sesión abierta, y la salida para cambiar de cuenta.
function AccountModal({ open, onClose }) {
  const { account, logout } = useAuth();
  const { store } = useStore();
  const navigate = useNavigate();

  function leave() {
    stop();
    onClose();
    navigate("/login", { replace: true });
    logout();
  }

  return (
    <Modal open={open} onClose={onClose} title="Tu cuenta" kicker={account.demo ? "Cuenta demo · datos de ejemplo" : "Cuenta de este equipo"} size="sm">
      <div className="account-card">
        <AlmaFace mood="smile" size={84} animate={false} alt="" />
        <div>
          <strong className="display">{store.name}</strong>
          <span>{store.owner}</span>
          {account.email && <span className="muted small">{account.email}</span>}
        </div>
      </div>
      <p className="muted small account-note">
        {account.demo
          ? "La cuenta demo es para mostrar Alma. Si cierras la sesión, para volver a entrar necesitas una cuenta."
          : "Los datos de tu almacén se guardan en este equipo, separados de las demás cuentas."}
      </p>
      <p className="small account-note">
        <Link to="/privacidad" onClick={onClose}>Privacidad</Link> · <Link to="/terminos" onClick={onClose}>Términos</Link>
      </p>
      <button className="btn btn-ink btn-block" onClick={leave}>
        <SignOut size={22} weight="bold" /> Cerrar sesión
      </button>
    </Modal>
  );
}

function Header({ home }) {
  const { state, actions, store } = useStore();
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState(false);
  const location = useLocation();
  const now = useClock();

  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <header className="site-header">
      <div className="container header-row">
        <Link to="/" className="header-logo" aria-label="Alma, inicio">
          <Logo />
        </Link>

        {!home && (
          <nav className={`main-nav ${open ? "is-open" : ""}`} aria-label="Funciones">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className="nav-link">
                <BrandIcon name={n.icon} size={28} />
                <span>{n.label}</span>
              </NavLink>
            ))}
          </nav>
        )}

        <div className="header-side">
          <Link to="/cierre" className="store-status" title={state.dayOpen ? "Mostrador abierto" : "Día cerrado"}>
            <img src={`/brand/icons/${state.dayOpen ? "open" : "closed"}.webp`} alt={state.dayOpen ? "Abierto" : "Cerrado"} height="30" />
            <span className="store-meta">
              <strong>{store.name}</strong>
              <span>
                {now.toLocaleDateString("es-CL", { weekday: "short", day: "numeric", month: "short" })} ·{" "}
                {now.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false })}
              </span>
            </span>
          </Link>
          {/* Botón de la demo: muestra un aviso de Alma por toque, desde cualquier pantalla. */}
          <button
            className="icon-btn"
            onClick={() => window.dispatchEvent(new Event("alma:demo-push"))}
            aria-label="Simular notificación"
            title="Simular notificación"
          >
            <BellRinging size={22} weight="bold" />
          </button>
          <button
            className="icon-btn"
            onClick={actions.toggleVoice}
            aria-pressed={state.voice}
            aria-label={state.voice ? "Silenciar la voz de Alma" : "Activar la voz de Alma"}
            title={state.voice ? "Voz de Alma activada" : "Alma en silencio"}
          >
            {state.voice ? <SpeakerHigh size={22} weight="bold" /> : <SpeakerSlash size={22} weight="bold" />}
          </button>
          <button className="icon-btn" onClick={() => setAccount(true)} aria-label="Tu cuenta" title={`Cuenta: ${store.name}`}>
            <UserCircle size={24} weight="bold" />
          </button>
          {!home && (
            <button className="icon-btn menu-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Menú">
              {open ? <X size={24} weight="bold" /> : <List size={24} weight="bold" />}
            </button>
          )}
        </div>
      </div>
      <AccountModal open={account} onClose={() => setAccount(false)} />
    </header>
  );
}

// Fuera del inicio, Alma acompaña desde la esquina y habla desde ahí.
function AlmaCorner() {
  const speech = useSpeech();
  const navigate = useNavigate();
  const talking = speech.speaking && speech.source === "corner";
  return (
    <div className={`alma-corner ${talking ? "is-talking" : ""}`}>
      <button className="corner-face" onClick={() => navigate("/")} aria-label="Volver a hablar con Alma">
        <AlmaLive mood={speech.mood || "smile"} size={78} source="corner" />
      </button>
      {talking && (
        <p className="corner-bubble" aria-live="polite">
          {speech.text}
        </p>
      )}
    </div>
  );
}

function Toasts() {
  const toasts = useToasts();
  const ref = useRef(null);

  // Las ventanas (escáner, formularios) se dibujan en la "capa superior" del navegador y tapan todo lo demás.
  // Un popover también va ahí; al mostrarlo de nuevo con cada aviso queda por encima de la ventana abierta.
  useEffect(() => {
    const el = ref.current;
    if (!el?.showPopover) return;
    try {
      if (el.matches(":popover-open")) el.hidePopover();
      if (toasts.length) el.showPopover();
    } catch {
      /* sin soporte: el aviso se ve solo fuera de las ventanas */
    }
  }, [toasts]);

  return (
    <div className="toasts" popover="manual" ref={ref} aria-live="polite">
      {toasts.map((t) => (
        <div className="toast" key={t.id}>
          <AlmaFace mood={t.mood} size={40} animate={false} alt="" />
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  const home = pathname === "/";
  const [intro, setIntro] = useState(() => home && !introSeen());

  useEffect(preloadFaces, []);
  useEffect(() => {
    // En iPad el audio se habilita con el primer toque.
    window.addEventListener("pointerdown", unlockAudio, { once: true });
    return () => window.removeEventListener("pointerdown", unlockAudio);
  }, []);

  return (
    <div className={`site ${home ? "site-home" : ""}`}>
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <Header home={home} />
      <div className="awning" aria-hidden="true" />
      <Push />
      <main id="contenido" className="site-main">
        <Outlet />
      </main>
      {!home && <AlmaCorner />}
      <Toasts />
      {intro && (
        <Intro
          onDone={() => {
            markIntroSeen();
            setIntro(false);
          }}
        />
      )}
      <ScrollRestoration />
    </div>
  );
}
