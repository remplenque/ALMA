// Cada compra de mercadería queda anotada por separado, con lo que se pagó esa vez.
// Al vender sale primero lo más antiguo: así la ganancia usa el costo real de cada unidad.
//
// Compra: { id, ts, qty, left, cost, supplier }
//   qty: lo que llegó · left: lo que queda de esa compra · cost: lo pagado por unidad (o kilo)
//   ts: null cuando es la mercadería que ya estaba al empezar a usar Alma
// En el producto, `stock` es siempre la suma de los `left` y `cost` es lo pagado en la compra más nueva.
import { round3, uid } from "./format.js";

const KEEP_EMPTY = 20; // compras ya vendidas que se conservan como historial

const byDate = (a, b) => (a.ts ?? 0) - (b.ts ?? 0);
const sumLeft = (lots) => round3(lots.reduce((s, l) => s + l.left, 0));

// Los productos guardados antes de existir las compras parten con una sola: lo que ya había.
export function withLots(p) {
  if (Array.isArray(p.lots)) return p;
  const stock = Math.max(0, p.stock || 0);
  return { ...p, stock, lots: stock > 0 ? [{ id: uid("c"), ts: null, qty: stock, left: stock, cost: p.cost, supplier: "" }] : [] };
}

function settle(p, lots) {
  const sorted = [...lots].sort(byDate);
  const empty = sorted.filter((l) => l.left <= 0);
  const drop = new Set(empty.slice(0, Math.max(0, empty.length - KEEP_EMPTY)));
  const kept = sorted.filter((l) => !drop.has(l));
  return { ...p, lots: kept, stock: sumLeft(kept), cost: kept.length ? kept[kept.length - 1].cost : p.cost };
}

export function buy(product, { qty, cost, supplier = "", ts = Date.now() }) {
  const p = withLots(product);
  const { costGuess, ...rest } = p;
  return settle(rest, [...p.lots, { id: uid("c"), ts, qty: round3(qty), left: round3(qty), cost, supplier: supplier.trim() }]);
}

// Saca mercadería empezando por la compra más antigua. `spent` es lo que costó lo que salió.
export function take(product, qty) {
  const p = withLots(product);
  let need = qty;
  let spent = 0;
  const lots = p.lots.map((l) => {
    const out = Math.min(l.left, Math.max(0, need));
    if (out <= 0) return l;
    need = round3(need - out);
    spent += out * l.cost;
    return { ...l, left: round3(l.left - out) };
  });
  if (need > 0) spent += need * p.cost;
  return { product: settle(p, lots), spent };
}

// Corregir el conteo: lo que sobra se suma a la compra más nueva; lo que falta sale de la más antigua.
export function setStock(product, stock) {
  const p = withLots(product);
  const diff = round3(Math.max(0, stock) - p.stock);
  if (diff < 0) return take(p, -diff).product;
  if (diff === 0) return p;
  const last = p.lots.at(-1);
  if (!last) return settle(p, [{ id: uid("c"), ts: null, qty: diff, left: diff, cost: p.cost, supplier: "" }]);
  const left = round3(last.left + diff);
  return settle(p, [...p.lots.slice(0, -1), { ...last, left, qty: Math.max(last.qty, left) }]);
}

// "Me cuesta otra cosa": corrige la compra más nueva. Las anteriores conservan lo suyo.
export function setCost(product, cost) {
  const { costGuess, ...p } = withLots(product);
  return { ...p, cost, lots: p.lots.map((l, i) => (i === p.lots.length - 1 ? { ...l, cost } : l)) };
}

export const soldFrom = (lot) => round3(lot.qty - lot.left);

export function editLot(product, id, { qty, ...patch }) {
  const { costGuess, ...p } = withLots(product);
  return settle(
    p,
    p.lots.map((l) => {
      if (l.id !== id) return l;
      const next = { ...l, ...patch };
      if (qty === undefined) return next;
      // No puede quedar en menos de lo que ya se vendió de esa compra.
      const total = Math.max(qty, soldFrom(l));
      return { ...next, qty: round3(total), left: round3(total - soldFrom(l)) };
    })
  );
}

// Borra una compra mal anotada: se descuenta del stock lo que quedaba de ella.
export function removeLot(product, id) {
  const p = withLots(product);
  return settle(p, p.lots.filter((l) => l.id !== id));
}

export function stockValue(p) {
  return withLots(p).lots.reduce((s, l) => s + l.left * l.cost, 0);
}

// Precio para seguir ganando la misma proporción cuando cambia el costo, terminado en 0 o 50.
export function priceKeepingMargin(p, cost) {
  return p.cost > 0 ? Math.ceil((p.price / p.cost) * cost / 50) * 50 : p.price;
}

export function suppliers(products) {
  return [...new Set(products.flatMap((p) => (p.lots || []).map((l) => l.supplier)).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
}
