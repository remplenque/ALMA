import { useEffect, useId, useState } from "react";
import { PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import Modal from "./Modal.jsx";
import { CATEGORIES } from "../data/seed.js";
import { useStore, useToast } from "../lib/store.jsx";
import { priceKeepingMargin, soldFrom, suppliers } from "../lib/compras.js";
import { clp, kgInput, parseMoney, parseQty, pct, qtyLabel } from "../lib/format.js";

const each = (unit) => (unit === "kg" ? "kilo" : "unidad");
const qtyText = (n, unit) => (unit === "kg" ? kgInput(n) : String(n));
const moneyText = (n) => (n > 0 ? String(Math.round(n)) : "");

// Fechas del campo <input type="date">, en hora local.
function dateInput(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function dateTs(value) {
  if (!value || value === dateInput(Date.now())) return Date.now();
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d, 12).getTime();
}
export const lotDate = (lot) => (lot.ts ? new Date(lot.ts).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" }) : "Lo que ya tenías");

function SupplierInput({ value, onChange }) {
  const { state } = useStore();
  const id = useId();
  return (
    <>
      <input className="input" value={value} onChange={(e) => onChange(e.target.value)} list={id} maxLength={60} placeholder="Opcional" />
      <datalist id={id}>
        {suppliers(state.products).map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </>
  );
}

// Un número que se corrige ahí mismo: se toca, se escribe y Enter (o tocar fuera) lo guarda.
export function EditableNumber({ value, text, label, onSave, parse = parseMoney, min = 1, children }) {
  const [draft, setDraft] = useState(null);

  function save() {
    const n = parse(draft);
    if (draft !== text && n >= min && n !== value) onSave(n);
    setDraft(null);
  }

  if (draft === null) {
    return (
      <button className="price-edit" onClick={() => setDraft(text)} aria-label={label}>
        {children}
        <PencilSimple size={14} weight="bold" />
      </button>
    );
  }
  return (
    <form
      className="price-form"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <input
        className="input input-sm"
        autoFocus
        inputMode="decimal"
        value={draft}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Escape" && setDraft(null)}
        aria-label={label}
      />
    </form>
  );
}

/* ---------- anotar una compra ---------- */

function BuyForm({ start, startQty, onClose }) {
  const { state, actions } = useStore();
  const toast = useToast();
  const [id, setId] = useState(start || "");
  const p = state.products.find((x) => x.id === id);
  const lastCost = (x) => (x && !x.costGuess ? moneyText(x.cost) : "");
  const [qty, setQty] = useState(p && startQty ? qtyText(startQty, p.unit) : "");
  // Se anota lo que diga la factura: el precio de cada uno o el total. El otro se calcula solo.
  const [paid, setPaid] = useState({ by: "unit", text: lastCost(p) });
  const [price, setPrice] = useState(p ? String(p.price) : "");
  const [supplier, setSupplier] = useState(p?.lots?.at(-1)?.supplier || "");
  const [date, setDate] = useState(() => dateInput(Date.now()));

  function choose(next) {
    const x = state.products.find((y) => y.id === next);
    setId(next);
    setPaid({ by: "unit", text: lastCost(x) });
    setPrice(x ? String(x.price) : "");
    setSupplier(x?.lots?.at(-1)?.supplier || "");
  }

  const n = p ? parseQty(qty, p.unit) : NaN;
  const amount = parseMoney(paid.text);
  const cost = paid.by === "unit" ? amount : n > 0 ? Math.round((amount / n) * 100) / 100 : 0;
  const total = paid.by === "total" ? amount : n > 0 ? cost * n : 0;
  const sell = parseMoney(price);
  const valid = p && n > 0 && cost > 0 && sell > 0;
  const gain = sell - cost;
  const diff = p && !p.costGuess ? Math.round(cost - p.cost) : 0;
  const better = p && diff > 0 ? priceKeepingMargin(p, cost) : 0;

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        actions.buy(p.id, { qty: n, cost, supplier, ts: dateTs(date) }, sell);
        toast(`Compra anotada: ${qtyLabel(n, p.unit)} de ${p.name} a ${clp(cost)}.`, "happy");
        onClose();
      }}
    >
      {!start && (
        <label className="field">
          <span className="field-label">¿Qué compraste?</span>
          <select className="input" value={id} onChange={(e) => choose(e.target.value)} required>
            <option value="">Elige el producto…</option>
            {[...state.products].sort((a, b) => a.name.localeCompare(b.name, "es")).map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="form-row">
        <label className="field">
          <span className="field-label">{p?.unit === "kg" ? "Kilos que llegaron" : "Cuántos llegaron"}</span>
          <input className="input" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" required />
        </label>
        <label className="field">
          <span className="field-label">Pagaste por {each(p?.unit)}</span>
          <input className="input" inputMode="numeric" value={paid.by === "unit" ? paid.text : moneyText(cost)} onChange={(e) => setPaid({ by: "unit", text: e.target.value })} placeholder="$" />
        </label>
        <label className="field">
          <span className="field-label">O el total pagado</span>
          <input className="input" inputMode="numeric" value={paid.by === "total" ? paid.text : moneyText(total)} onChange={(e) => setPaid({ by: "total", text: e.target.value })} placeholder="$" />
        </label>
      </div>
      <div className="form-row">
        <label className="field">
          <span className="field-label">Lo vendes a</span>
          <input className="input" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="$" required />
        </label>
        <label className="field">
          <span className="field-label">Proveedor</span>
          <SupplierInput value={supplier} onChange={setSupplier} />
        </label>
        <label className="field">
          <span className="field-label">Fecha</span>
          <input className="input" type="date" value={date} max={dateInput(Date.now())} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>
      {p && cost > 0 && sell > 0 && (
        <div className={`buy-note ${gain <= 0 ? "is-loss" : ""}`} aria-live="polite">
          <p>
            {gain > 0 ? (
              <>
                Ganas <strong>{clp(gain)}</strong> por {each(p.unit)} ({pct(gain / sell)}).
              </>
            ) : (
              <>
                <strong>Ojo:</strong> a ese precio no ganas nada.
              </>
            )}{" "}
            {diff !== 0 && `Te costó ${clp(Math.abs(diff))} ${diff > 0 ? "más" : "menos"} que la última vez.`}
          </p>
          {better > sell && (
            <button type="button" className="btn btn-sm btn-paper" onClick={() => setPrice(String(better))}>
              Vender a {clp(better)} para ganar igual
            </button>
          )}
        </div>
      )}
      <div className="modal-actions">
        <button type="button" className="btn btn-paper" onClick={onClose}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-pink" disabled={!valid}>
          Guardar compra
        </button>
      </div>
    </form>
  );
}

// target: null (cerrada) o { id?, qty? }
export function BuyModal({ target, onClose }) {
  const { state } = useStore();
  const p = state.products.find((x) => x.id === target?.id);
  return (
    <Modal open={Boolean(target)} onClose={onClose} title="Anotar compra" kicker={p ? p.name : "Lo que llegó y cuánto pagaste"}>
      {target && <BuyForm key={p?.id || "any"} start={p?.id} startQty={target.qty} onClose={onClose} />}
    </Modal>
  );
}

/* ---------- ficha del producto ---------- */

function Lot({ p, lot }) {
  const { actions } = useStore();
  const toast = useToast();
  const [mode, setMode] = useState("view");
  const [f, setF] = useState(null);
  const set = (k) => (e) => setF((cur) => ({ ...cur, [k]: e.target.value }));
  const sold = soldFrom(lot);

  if (mode === "edit") {
    const qty = parseQty(f.qty, p.unit);
    const cost = f.cost === moneyText(lot.cost) ? lot.cost : parseMoney(f.cost);
    const short = qty < sold;
    return (
      <li className="lot lot-edit">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!(qty > 0) || !(cost > 0) || short) return;
            actions.editPurchase(p.id, lot.id, { qty, cost, supplier: f.supplier.trim() });
            toast("Compra corregida.", "smile");
            setMode("view");
          }}
        >
          <div className="form-row">
            <label className="field">
              <span className="field-label">Llegaron</span>
              <input className="input input-sm" autoFocus inputMode="decimal" value={f.qty} onChange={set("qty")} />
            </label>
            <label className="field">
              <span className="field-label">Costo por {each(p.unit)}</span>
              <input className="input input-sm" inputMode="numeric" value={f.cost} onChange={set("cost")} />
            </label>
            <label className="field">
              <span className="field-label">Proveedor</span>
              <SupplierInput value={f.supplier} onChange={(supplier) => setF((cur) => ({ ...cur, supplier }))} />
            </label>
          </div>
          {short && <p className="small lot-warn">Ya vendiste {qtyLabel(sold, p.unit)} de esta compra: no puede ser menos.</p>}
          <div className="lot-buttons">
            <button type="button" className="btn btn-sm btn-paper" onClick={() => setMode("view")}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-sm btn-pink" disabled={!(qty > 0) || !(cost > 0) || short}>
              Guardar
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className={`lot ${lot.left <= 0 ? "is-empty" : ""}`}>
      <div className="lot-info">
        <strong>{lotDate(lot)}</strong>
        <small>
          {lot.supplier ? `${lot.supplier} · ` : ""}
          {lot.left > 0 ? `quedan ${qtyLabel(lot.left, p.unit)} de ${qtyLabel(lot.qty, p.unit)}` : `${qtyLabel(lot.qty, p.unit)}, ya se vendió`}
        </small>
      </div>
      <span className="lot-cost">{clp(lot.cost)}</span>
      {mode === "confirm" ? (
        <div className="lot-buttons">
          <button type="button" className="btn btn-sm btn-paper" onClick={() => setMode("view")}>
            No
          </button>
          <button
            type="button"
            className="btn btn-sm btn-pink"
            onClick={() => {
              actions.removePurchase(p.id, lot.id);
              toast(lot.left > 0 ? `Compra borrada: −${qtyLabel(lot.left, p.unit)} de stock.` : "Compra borrada.", "smile");
            }}
          >
            Sí, borrar
          </button>
        </div>
      ) : (
        <div className="lot-buttons">
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              setF({ qty: qtyText(lot.qty, p.unit), cost: moneyText(lot.cost), supplier: lot.supplier || "" });
              setMode("edit");
            }}
            aria-label={`Corregir compra: ${lotDate(lot)}`}
          >
            <PencilSimple size={18} weight="bold" />
          </button>
          <button type="button" className="icon-btn" onClick={() => setMode("confirm")} aria-label={`Borrar compra: ${lotDate(lot)}`}>
            <Trash size={18} weight="bold" />
          </button>
        </div>
      )}
    </li>
  );
}

function ProductForm({ p, onClose, onBuy }) {
  const { actions } = useStore();
  const toast = useToast();
  const [f, setF] = useState(() => ({ name: p.name, category: p.category, price: String(p.price), minStock: qtyText(p.minStock, p.unit) }));
  const [confirm, setConfirm] = useState(false);
  const set = (k) => (e) => setF((cur) => ({ ...cur, [k]: e.target.value }));
  const price = parseMoney(f.price);
  const minStock = parseQty(f.minStock, p.unit);
  const valid = f.name.trim() && price > 0 && minStock >= 0;

  return (
    <>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          actions.updateProduct(p.id, { name: f.name.trim(), category: f.category, price, minStock });
          toast(`${f.name.trim()} quedó al día.`, "happy");
          onClose();
        }}
      >
        <div className="form-row">
          <label className="field">
            <span className="field-label">Nombre</span>
            <input className="input" value={f.name} onChange={set("name")} required />
          </label>
          <label className="field">
            <span className="field-label">Categoría</span>
            <select className="input" value={f.category} onChange={set("category")}>
              {CATEGORIES.map((c) => (
                <option key={c.id}>{c.id}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="form-row">
          <label className="field">
            <span className="field-label">Lo vendes a (por {each(p.unit)})</span>
            <input className="input" inputMode="numeric" value={f.price} onChange={set("price")} required />
          </label>
          <label className="field">
            <span className="field-label">Avísame cuando queden</span>
            <input className="input" inputMode="decimal" value={f.minStock} onChange={set("minStock")} required />
          </label>
        </div>
        <div className="modal-actions">
          {confirm ? (
            <>
              <span className="lot-warn">¿Sacarlo de la vitrina, con sus compras?</span>
              <button type="button" className="btn btn-paper" onClick={() => setConfirm(false)}>
                No
              </button>
              <button
                type="button"
                className="btn btn-ink"
                onClick={() => {
                  actions.removeProduct(p.id);
                  toast(`${p.name} ya no está en la vitrina.`, "smile");
                  onClose();
                }}
              >
                Sí, eliminar
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-quiet" onClick={() => setConfirm(true)}>
                Eliminar producto
              </button>
              <button type="submit" className="btn btn-pink" disabled={!valid}>
                Guardar cambios
              </button>
            </>
          )}
        </div>
      </form>

      <section className="lots">
        <header>
          <div>
            <h3>Tus compras</h3>
            <p className="muted small">Cada una con lo que pagaste. Al vender, sale primero la más antigua.</p>
          </div>
          <button type="button" className="btn btn-sm btn-ink" onClick={onBuy}>
            <Plus size={16} weight="bold" /> Anotar compra
          </button>
        </header>
        {p.lots.length ? (
          <ul>
            {[...p.lots].reverse().map((lot) => (
              <Lot key={lot.id} p={p} lot={lot} />
            ))}
          </ul>
        ) : (
          <p className="empty">Todavía no hay compras anotadas.</p>
        )}
      </section>
    </>
  );
}

export function ProductModal({ id, onClose, onBuy }) {
  const { state } = useStore();
  const p = state.products.find((x) => x.id === id);
  // Si el producto se eliminó con la ventana abierta, se cierra.
  useEffect(() => {
    if (id && !p) onClose();
  }, [id, p, onClose]);
  return (
    <Modal open={Boolean(p)} onClose={onClose} title="Editar producto" kicker={p?.name} size="edit">
      {p && <ProductForm key={p.id} p={p} onClose={onClose} onBuy={() => onBuy(p.id)} />}
    </Modal>
  );
}

/* ---------- últimas compras de todo el almacén ---------- */

export function RecentPurchases({ onOpen }) {
  const { state } = useStore();
  const list = state.products
    .flatMap((p) => p.lots.filter((l) => l.ts).map((lot) => ({ p, lot })))
    .sort((a, b) => b.lot.ts - a.lot.ts)
    .slice(0, 6);
  if (!list.length) return null;
  return (
    <section className="card recent-buys">
      <h2 className="display">Últimas compras</h2>
      <ul>
        {list.map(({ p, lot }) => (
          <li key={lot.id}>
            <button onClick={() => onOpen(p.id)}>
              <span className="lot-info">
                <strong>{p.name}</strong>
                <small>
                  {lotDate(lot)}
                  {lot.supplier ? ` · ${lot.supplier}` : ""}
                </small>
              </span>
              <span>
                {qtyLabel(lot.qty, p.unit)} a {clp(lot.cost)}
              </span>
              <strong>{clp(lot.qty * lot.cost)}</strong>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
