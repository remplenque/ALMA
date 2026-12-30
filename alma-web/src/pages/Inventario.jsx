import { useCallback, useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router";
import { ArrowRight, Barcode, MagnifyingGlass, Minus, PencilSimple, Plus, Truck, X } from "@phosphor-icons/react";
import { AlmaFace, BrandIcon, SectionTitle, productIcon } from "../components/Brand.jsx";
import Modal from "../components/Modal.jsx";
import BarcodeField from "../components/BarcodeField.jsx";
import { BuyModal, EditableNumber, ProductModal, RecentPurchases } from "../components/Compras.jsx";
import { useStore, useToast } from "../lib/store.jsx";
import { canonical } from "../lib/barcode.js";
import { stockValue } from "../lib/compras.js";
import { lowStock, margin, priceSuggestions, suggestedOrder } from "../lib/metrics.js";
import { clp, kgInput, normalize, parseMoney, parseQty, pct, qtyLabel } from "../lib/format.js";
import { CATEGORIES } from "../data/seed.js";

function Suggestions() {
  const { state, actions } = useStore();
  const toast = useToast();
  const list = priceSuggestions(state.products, state.dismissed.suggestions);
  if (!list.length) return null;

  return (
    <section className="card suggestions" id="consejos">
      <div className="card-head">
        <div className="sugg-title">
          <AlmaFace mood="wink" size={56} animate={false} alt="" />
          <SectionTitle title="Consejos de precio" kicker="Para no regalar tu margen" size="sm" />
        </div>
        <span className="muted small">Calculados con tu costo y lo que se vende</span>
      </div>
      <div className="sugg-grid">
        {list.map((s) => (
          <article key={s.id} className={`sugg sugg-${s.kind}`}>
            <span className="tag">{s.tag}</span>
            <h3>{s.name}</h3>
            <p>{s.reason}</p>
            <div className="sugg-prices">
              <span className="old">{clp(s.current)}</span>
              <ArrowRight size={18} weight="bold" />
              <strong>{clp(s.suggested)}</strong>
              <em>{s.gain}</em>
            </div>
            <div className="sugg-actions">
              <button
                className="btn btn-sm btn-ink"
                onClick={() => {
                  actions.updateProduct(s.id, { price: s.suggested });
                  actions.dismissSuggestion(s.id);
                  toast(`${s.name} ahora a ${clp(s.suggested)}.`, "wink");
                }}
              >
                Aplicar {clp(s.suggested)}
              </button>
              <button className="btn btn-sm btn-quiet" onClick={() => actions.dismissSuggestion(s.id)}>
                Ahora no
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

const EMPTY_FORM = { name: "", category: "Abarrotes", price: "", cost: "", stock: "", unit: "u", barcode: "" };

function AddProduct({ open, onClose }) {
  const { actions } = useStore();
  const toast = useToast();
  const [f, setF] = useState(EMPTY_FORM);
  const set = (k) => (e) => setF((cur) => ({ ...cur, [k]: e.target.value }));
  const valid = f.name.trim() && parseMoney(f.price) > 0;

  return (
    <Modal open={open} onClose={onClose} title="Agregar producto" kicker="A la vitrina en un minuto">
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          const name = f.name.trim();
          actions.addProduct({
            name,
            category: f.category,
            price: parseMoney(f.price),
            cost: parseMoney(f.cost) || Math.round(parseMoney(f.price) * 0.7),
            ...(parseMoney(f.cost) ? {} : { costGuess: true }),
            stock: Math.max(0, parseQty(f.stock, f.unit) || 0),
            minStock: f.unit === "kg" ? 3 : 4,
            unit: f.unit,
            speed: "media",
            aliases: [normalize(name).split(" ")[0]],
            barcode: canonical(f.barcode) || null,
          });
          toast(`${name} agregado a la vitrina.`, "happy");
          setF(EMPTY_FORM);
          onClose();
        }}
      >
        <BarcodeField
          label="Escanea el código y Alma llena el resto"
          value={f.barcode}
          onChange={(barcode) => setF((cur) => ({ ...cur, barcode }))}
          lookup
          onFound={(info) => setF((cur) => ({ ...cur, name: cur.name.trim() && !cur.auto ? cur.name : info.name, category: info.category, auto: true }))}
        />
        <label className="field">
          <span className="field-label">Nombre</span>
          <input className="input" value={f.name} onChange={(e) => setF((cur) => ({ ...cur, name: e.target.value, auto: false }))} placeholder="Ej: Mermelada de durazno 250 g" required />
        </label>
        <div className="form-row">
          <label className="field">
            <span className="field-label">Categoría</span>
            <select className="input" value={f.category} onChange={set("category")}>
              {CATEGORIES.map((c) => (
                <option key={c.id}>{c.id}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Se vende por</span>
            <select className="input" value={f.unit} onChange={set("unit")}>
              <option value="u">Unidad</option>
              <option value="kg">Kilo</option>
            </select>
          </label>
        </div>
        <div className="form-row">
          <label className="field">
            <span className="field-label">Precio de venta</span>
            <input className="input" inputMode="numeric" value={f.price} onChange={set("price")} placeholder="$" required />
          </label>
          <label className="field">
            <span className="field-label">Te cuesta</span>
            <input className="input" inputMode="numeric" value={f.cost} onChange={set("cost")} placeholder="$ (opcional)" />
          </label>
          <label className="field">
            <span className="field-label">Stock</span>
            <input className="input" inputMode="decimal" value={f.stock} onChange={set("stock")} placeholder="0" />
          </label>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-paper" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-pink" disabled={!valid}>
            Agregar a la vitrina
          </button>
        </div>
      </form>
    </Modal>
  );
}

function EditBarcode({ product, onClose }) {
  const { actions } = useStore();
  const toast = useToast();
  const [code, setCode] = useState("");
  useEffect(() => {
    if (product) setCode(product.barcode || "");
  }, [product]);

  return (
    <Modal open={Boolean(product)} onClose={onClose} title="Código de barras" kicker={product?.name}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          actions.setBarcode(product.id, code);
          toast(canonical(code) ? `Código guardado para ${product.name}.` : `Le saqué el código a ${product.name}.`, "happy");
          onClose();
        }}
      >
        <BarcodeField value={code} onChange={setCode} ownId={product?.id} />
        <div className="modal-actions">
          <button type="button" className="btn btn-paper" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-pink">
            Guardar
          </button>
        </div>
      </form>
    </Modal>
  );
}

// Cuando lo que queda se compró a distintos precios, se avisa junto al costo.
function CostNote({ p }) {
  if (p.costGuess) return <small className="cost-guess">Estimado: anota el tuyo</small>;
  const costs = p.lots.filter((l) => l.left > 0).map((l) => Math.round(l.cost));
  const lo = Math.min(...costs);
  const hi = Math.max(...costs);
  return costs.length > 1 && lo !== hi ? <small>Queda de {clp(lo)} a {clp(hi)}</small> : null;
}

export default function Inventario() {
  const { state, actions } = useStore();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("Todos");
  const [onlyLow, setOnlyLow] = useState(false);
  const [adding, setAdding] = useState(false);
  const [codeFor, setCodeFor] = useState(null);
  const [editing, setEditing] = useState(null);
  const [params, setParams] = useSearchParams();
  // "Encargar" desde otras pantallas llega como /inventario?compra=p2&cantidad=20
  const [buying, setBuying] = useState(null);
  const asked = params.get("compra");
  const askedQty = Number(params.get("cantidad")) || 0;
  useEffect(() => {
    if (asked) setBuying({ id: asked, qty: askedQty });
  }, [asked, askedQty]);
  const closeEdit = useCallback(() => setEditing(null), []);

  function closeBuy() {
    setBuying(null);
    if (asked) setParams({}, { replace: true });
  }

  const { hash } = useLocation();
  useEffect(() => {
    if (hash === "#consejos") document.getElementById("consejos")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [hash]);

  const low = lowStock(state.products);
  const value = state.products.reduce((s, p) => s + stockValue(p), 0);
  const list = state.products.filter(
    (p) => (cat === "Todos" || p.category === cat) && (!onlyLow || p.stock <= p.minStock) && normalize(p.name).includes(normalize(query))
  );

  return (
    <div className="container page inventario">
      <header className="page-head">
        <SectionTitle as="h1" title="Inventario" kicker="Tu vitrina, sin anotar al ojo" size="lg" />
        <div className="head-actions">
          <button className="btn btn-paper" onClick={() => setAdding(true)}>
            <Plus size={20} weight="bold" /> Agregar producto
          </button>
          <button className="btn btn-pink" onClick={() => setBuying({})} disabled={!state.products.length}>
            <Truck size={22} weight="bold" /> Anotar compra
          </button>
        </div>
      </header>

      <section className="stats-grid stats-3">
        <div className="stat">
          <div className="stat-top">
            <span className="stat-label">Productos</span>
            <BrandIcon name="basket" size={34} />
          </div>
          <div className="stat-value">{state.products.length}</div>
          <div className="stat-sub">en {CATEGORIES.length} categorías</div>
        </div>
        <div className={`stat ${low.length ? "stat-pink" : ""}`}>
          <div className="stat-top">
            <span className="stat-label">Por encargar</span>
            <BrandIcon name="megaphone" size={34} />
          </div>
          <div className="stat-value">{low.length}</div>
          <div className="stat-sub">{low.length ? low.map((p) => p.name).join(", ") : state.products.length ? "Todo bien surtido" : "Aún no hay productos"}</div>
        </div>
        <div className="stat">
          <div className="stat-top">
            <span className="stat-label">Plata en la vitrina</span>
            <BrandIcon name="bills" size={34} />
          </div>
          <div className="stat-value">{clp(value)}</div>
          <div className="stat-sub">lo que pagaste por lo que queda</div>
        </div>
      </section>

      <Suggestions />

      <section className="card">
        <div className="toolbar">
          <div className="search">
            <MagnifyingGlass size={20} weight="bold" />
            <input className="input" placeholder="Buscar en la vitrina…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar producto" />
            {query && (
              <button className="search-clear" onClick={() => setQuery("")} aria-label="Limpiar búsqueda">
                <X size={16} weight="bold" />
              </button>
            )}
          </div>
          <label className="switch">
            <input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} />
            <span className="switch-ui" />
            Solo por encargar
          </label>
        </div>
        <div className="chips cat-chips">
          {[{ id: "Todos", icon: "basket" }, ...CATEGORIES].map((c) => (
            <button key={c.id} className={`chip chip-icon ${cat === c.id ? "is-on" : ""}`} onClick={() => setCat(c.id)} aria-pressed={cat === c.id}>
              <BrandIcon name={c.icon} size={22} />
              {c.id}
            </button>
          ))}
        </div>

        <div className="inv-table" role="table" aria-label="Productos">
          <div className="inv-row inv-headrow" role="row">
            <span role="columnheader">Producto</span>
            <span role="columnheader">Lo vendes a</span>
            <span role="columnheader">Te cuesta</span>
            <span role="columnheader">Ganas</span>
            <span role="columnheader">Stock</span>
            <span role="columnheader" className="sr-only">
              Acciones
            </span>
          </div>
          {list.map((p) => {
            const m = margin(p);
            const isLow = p.stock <= p.minStock;
            const step = p.unit === "kg" ? 0.5 : 1;
            const fill = Math.min(1, p.stock / (p.minStock * 4));
            return (
              <div className={`inv-row ${isLow ? "is-low" : ""}`} role="row" key={p.id}>
                <span className="inv-product" role="cell">
                  <BrandIcon name={productIcon(p)} size={40} />
                  <span>
                    <strong>{p.name}</strong>
                    <small>
                      {p.category} · se vende {p.speed}
                    </small>
                    <button className="inv-code-btn" onClick={() => setCodeFor(p)} aria-label={`Código de barras de ${p.name}`}>
                      <Barcode size={14} weight="bold" />
                      <span className="inv-code">{p.barcode || "Sin código"}</span>
                    </button>
                  </span>
                </span>
                <span role="cell" data-label="Lo vendes a">
                  <EditableNumber
                    value={p.price}
                    text={String(p.price)}
                    label={`Cambiar precio de ${p.name}`}
                    onSave={(price) => {
                      actions.updateProduct(p.id, { price });
                      toast(`${p.name}: nuevo precio ${clp(price)}.`, "smile");
                    }}
                  >
                    {clp(p.price)}
                  </EditableNumber>
                </span>
                <span role="cell" data-label="Te cuesta" className="inv-cost">
                  <EditableNumber
                    value={p.cost}
                    text={String(Math.round(p.cost))}
                    label={`Cambiar costo de ${p.name}`}
                    onSave={(cost) => {
                      actions.setCost(p.id, cost);
                      toast(`${p.name}: ahora te cuesta ${clp(cost)}.`, "smile");
                    }}
                  >
                    {clp(p.cost)}
                  </EditableNumber>
                  <CostNote p={p} />
                </span>
                <span role="cell" data-label="Ganas" className="inv-gain">
                  <strong>{clp(p.price - p.cost)}</strong>
                  <span className={`tag ${m < 0.28 ? "tag-warn" : ""}`}>{pct(m)}</span>
                </span>
                <span role="cell" data-label="Stock" className="inv-stock">
                  <span className="stepper">
                    <button onClick={() => actions.setStock(p.id, p.stock - Math.min(step, p.stock))} aria-label={`Restar stock de ${p.name}`} disabled={p.stock <= 0}>
                      <Minus size={14} weight="bold" />
                    </button>
                    <EditableNumber
                      value={p.stock}
                      text={p.unit === "kg" ? kgInput(p.stock) : String(p.stock)}
                      label={`Corregir stock de ${p.name}`}
                      parse={(t) => parseQty(t, p.unit)}
                      min={0}
                      onSave={(n) => {
                        actions.setStock(p.id, n);
                        toast(`${p.name}: quedan ${qtyLabel(n, p.unit)}.`, "smile");
                      }}
                    >
                      {qtyLabel(p.stock, p.unit)}
                    </EditableNumber>
                    <button onClick={() => actions.setStock(p.id, p.stock + step)} aria-label={`Sumar stock de ${p.name}`}>
                      <Plus size={14} weight="bold" />
                    </button>
                  </span>
                  <span className="meter" aria-hidden="true">
                    <i style={{ width: `${fill * 100}%` }} />
                  </span>
                </span>
                <span role="cell" className="inv-actions">
                  <button className={`btn btn-sm ${isLow ? "btn-pink" : "btn-paper"}`} onClick={() => setBuying({ id: p.id, qty: isLow ? suggestedOrder(p) : 0 })} aria-label={`Anotar compra de ${p.name}`}>
                    <Truck size={18} weight="bold" /> Compra
                  </button>
                  <button className="btn btn-sm btn-paper" onClick={() => setEditing(p.id)} aria-label={`Editar ${p.name}`}>
                    <PencilSimple size={16} weight="bold" /> Editar
                  </button>
                </span>
              </div>
            );
          })}
          {state.products.length === 0 && (
            <div className="empty">
              <p>Tu vitrina está vacía. Agrega lo que vendes: con escanear el código, Alma llena casi todo.</p>
              <button className="btn btn-pink" onClick={() => setAdding(true)}>
                <Plus size={20} weight="bold" /> Agregar mi primer producto
              </button>
            </div>
          )}
          {state.products.length > 0 && list.length === 0 && <p className="empty">Nada por aquí. {onlyLow ? "¡Todo está bien surtido!" : "Prueba otra búsqueda."}</p>}
        </div>
      </section>

      <RecentPurchases onOpen={setEditing} />

      <AddProduct open={adding} onClose={() => setAdding(false)} />
      <ProductModal
        id={editing}
        onClose={closeEdit}
        onBuy={(id) => {
          setEditing(null);
          setBuying({ id });
        }}
      />
      <BuyModal target={buying} onClose={closeBuy} />
      <EditBarcode product={codeFor} onClose={() => setCodeFor(null)} />
    </div>
  );
}
