// Herramientas del agente de chat. El navegador las ejecuta (agent.js) y el servidor las declara al
// modelo (api/_chat.js): quien llame a /api/chat no puede traer las suyas.

export const SCREENS = {
  inicio: { to: "/", label: "Volver al inicio" },
  vender: { to: "/vender", label: "Ir a cobrar" },
  inventario: { to: "/inventario", label: "Ver inventario" },
  consejos: { to: "/inventario#consejos", label: "Ver consejos" },
  fiados: { to: "/fiados", label: "Abrir cuaderno" },
  hoy: { to: "/hoy", label: "Ver resumen" },
  cierre: { to: "/cierre", label: "Cuadrar caja" },
};

const fn = (name, description, properties = {}, required = []) => ({
  type: "function",
  function: { name, description, parameters: { type: "object", properties, required } },
});
const str = (description) => ({ type: "string", description });
const num = (description) => ({ type: "number", description });

export const TOOLS = [
  fn(
    "consultar_inventario",
    "Lista los productos del inventario con precio, costo, ganancia por unidad, stock, stock mínimo, unidad (u o kg) y rotación. Úsala para stock, precios, qué falta encargar o cuánta mercadería queda.",
    { buscar: str("Texto para filtrar por nombre, alias o categoría (opcional)"), solo_bajo_stock: { type: "boolean", description: "true para ver solo lo que se está acabando" } }
  ),
  fn(
    "resumen_del_dia",
    "Números del día en curso: total vendido, cantidad de ventas, ganancia limpia, ticket promedio, ventas por medio de pago, ventas por hora, productos más vendidos, plata esperada en caja y comparación con el mismo día de la semana pasada y con un día promedio.",
  ),
  fn(
    "consultar_ventas",
    "Lista las boletas del día (hora, total, medio de pago, productos y vecino si fue fiado). La más reciente primero.",
    {
      producto: str("Solo boletas que incluyan este producto (opcional)"),
      metodo: { type: "string", enum: ["efectivo", "debito", "fiado"], description: "Filtrar por medio de pago (opcional)" },
      desde_hora: num("Solo desde esta hora del día, 0 a 23 (opcional)"),
      limite: num("Máximo de boletas, por defecto 15"),
    }
  ),
  fn(
    "consultar_fiados",
    "Cuaderno de fiados: cada vecino con su saldo, días de su deuda más antigua, teléfono, nota y últimos movimientos. Sin parámetros devuelve a todos los vecinos y el total por cobrar.",
    { vecino: str("Nombre del vecino (opcional)") }
  ),
  fn("consultar_boleta", "Muestra lo que está anotado ahora en la boleta (el carrito) sin cobrar."),
  fn("historial_cierres", "Resúmenes de los días que ya se cerraron: total, ganancia, medios de pago y cuadre de caja."),
  fn("consejos_de_precios", "Precios que conviene subir o bajar según costo y rotación, y cuánto encargar de lo que se está acabando."),
  fn(
    "agregar_a_boleta",
    "Anota productos en la boleta actual (no cobra). Respeta el stock disponible.",
    {
      productos: {
        type: "array",
        description: "Productos a anotar",
        items: { type: "object", properties: { producto: str("Nombre o alias del producto"), cantidad: num("Unidades, o kilos si el producto es a granel (0,5 = medio kilo)") }, required: ["producto", "cantidad"] },
      },
    },
    ["productos"]
  ),
  fn(
    "reponer_stock",
    "Anota una compra de mercadería que llegó: suma al stock y guarda lo que se pagó esa vez. Cada compra tiene su propio costo. Si el dueño no dijo a cuánto la compró, pregúntaselo antes de anotar.",
    {
      producto: str("Nombre o alias"),
      cantidad: num("Unidades (o kilos) que llegaron"),
      costo_por_unidad: num("Lo que pagó por cada unidad o kilo, en pesos. Si dio el total, divídelo por la cantidad"),
      proveedor: str("A quién se la compró (opcional)"),
      precio_venta: num("Nuevo precio de venta, solo si el dueño pide cambiarlo"),
    },
    ["producto", "cantidad"]
  ),
  fn("cambiar_precio", "Cambia el precio de venta de un producto.", { producto: str("Nombre o alias"), precio: num("Nuevo precio en pesos chilenos") }, ["producto", "precio"]),
  fn("anotar_fiado", "Anota una deuda nueva en el cuaderno de un vecino.", { vecino: str("Nombre del vecino"), monto: num("Monto en pesos"), detalle: str("Qué se llevó (opcional)") }, ["vecino", "monto"]),
  fn("registrar_abono", "Registra un abono o pago de un vecino en el cuaderno. Para saldar todo usa su saldo completo.", { vecino: str("Nombre del vecino"), monto: num("Monto en pesos") }, ["vecino", "monto"]),
  fn(
    "abrir_pantalla",
    "Deja un botón en la respuesta para ir a una pantalla de la app (por ejemplo para cobrar la boleta o cerrar la caja).",
    { pantalla: { type: "string", enum: Object.keys(SCREENS) } },
    ["pantalla"]
  ),
];
