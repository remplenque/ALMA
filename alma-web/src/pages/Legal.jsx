import { useEffect } from "react";
import { Link } from "react-router";
import { Logo } from "../components/Brand.jsx";
import { EMAIL } from "../lib/contacto.js";

const UPDATED = "30 de diciembre de 2026";
const Mail = () => <a href={`mailto:${EMAIL}`}>{EMAIL}</a>;
const Out = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;

function Page({ title, children }) {
  useEffect(() => {
    const before = document.title;
    document.title = `${title} · Alma`;
    window.scrollTo(0, 0);
    return () => { document.title = before; };
  }, [title]);
  return (
    <main className="legal">
      <header>
        <Link to="/" aria-label="Volver al inicio"><Logo /></Link>
        <nav aria-label="Documentos">
          <Link to="/privacidad">Privacidad</Link>
          <Link to="/terminos">Términos</Link>
        </nav>
      </header>
      <article>
        <h1 className="display">{title}</h1>
        <p className="muted">Última actualización: {UPDATED}</p>
        {children}
      </article>
    </main>
  );
}

// Describe lo que el código hace hoy. Si cambia un proveedor o a dónde van los datos, hay que cambiarlo aquí.
export function Privacy() {
  return (
    <Page title="Política de privacidad">
      <p>Alma es una asistente para almacenes de barrio. Aquí te contamos qué datos usa este sitio, a dónde van y cómo pedirnos lo que necesites. El responsable es el equipo de Alma, y nos escribes a <Mail />.</p>

      <h2>Lo que guardamos nosotros</h2>
      <p>Para que puedas entrar guardamos tu nombre, el de tu almacén, tu correo, tu contraseña cifrada (no la podemos leer), la fecha en que se creó la cuenta y la última vez que entraste. También contamos por unos minutos los intentos fallidos de entrar, para frenar a quien trate de adivinar una clave. Todo está en una base de datos de <Out href="https://neon.com/privacy-policy">Neon</Out>. La sesión usa una cookie necesaria para mantenerla abierta.</p>

      <h2>Lo que se guarda en tu equipo</h2>
      <p>Tus ventas, tu inventario y tu cuaderno de fiados se guardan en el navegador donde los anotas. Nosotros no tenemos una copia: si borras los datos del sitio, se pierden y no los podemos recuperar.</p>
      <p>Quien pueda usar ese equipo podría ver esos datos. Protégelo con clave.</p>

      <h2>Lo que sale de tu equipo</h2>
      <div className="legal-table">
        <table>
          <thead><tr><th>Cuándo</th><th>Qué se envía</th><th>A quién</th></tr></thead>
          <tbody>
            <tr>
              <td>Conversas con Alma en el inicio</td>
              <td>Tu pregunta y los datos del almacén que hagan falta para responderla. Puede incluir tu nombre, ventas, precios, y el nombre, teléfono, notas y deudas de tus vecinos.</td>
              <td><Out href="https://openrouter.ai/privacy">OpenRouter</Out>, que lo pasa al modelo de inteligencia artificial</td>
            </tr>
            <tr>
              <td>Alma te responde en voz alta</td>
              <td>El texto que va a decir, que puede nombrar a un vecino y lo que debe.</td>
              <td><Out href="https://elevenlabs.io/privacy-policy">ElevenLabs</Out>, que lo convierte en voz</td>
            </tr>
            <tr>
              <td>Le hablas por el micrófono</td>
              <td>El audio, mientras el micrófono está abierto.</td>
              <td>El servicio de dictado de tu navegador (por ejemplo, Google en Chrome o Apple en Safari)</td>
            </tr>
            <tr>
              <td>Lees un código de barras que Alma no conoce</td>
              <td>Solo el número del código.</td>
              <td>Open Food Facts y Open Products Facts</td>
            </tr>
            <tr>
              <td>Tocas «Recordar» en un fiado</td>
              <td>El teléfono del vecino y el mensaje, que tú decides si enviar.</td>
              <td>WhatsApp</td>
            </tr>
            <tr>
              <td>Nos escribes un correo</td>
              <td>Tu correo y lo que nos cuentes.</td>
              <td>Nuestro proveedor de correo, Zoho</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>La cámara funciona dentro de tu equipo: las imágenes no se envían a ninguna parte.</p>
      <p>Como en cualquier sitio web, esos servicios y el que aloja esta página reciben también datos técnicos, como tu dirección IP. La usamos para limitar el abuso del chat y de la voz. Algunos de estos proveedores están fuera de Chile y tratan los datos según sus propias políticas.</p>

      <h2>Lo que no hacemos</h2>
      <p>No vendemos tus datos, no mostramos publicidad y no usamos cookies de seguimiento.</p>

      <h2>Los datos de tus vecinos</h2>
      <p>El cuaderno de fiados tiene datos de otras personas. Anota solo lo necesario, cuéntales que los guardas y borra o corrige lo que te pidan. Si prefieres que esos datos no pasen por la inteligencia artificial, no preguntes por ellos en el chat y usa la pantalla de Fiados. Ten en cuenta que, al conversar, Alma siempre recibe un resumen del día que incluye el total por cobrar y quién debe más.</p>

      <h2>Tus derechos</h2>
      <p>Puedes pedirnos saber qué datos tuyos tenemos, corregirlos, eliminarlos u oponerte a que los usemos. Escríbenos a <Mail />. Si nos pides eliminar tu cuenta, la borramos de nuestra base de datos. Lo que está en tu navegador lo borras tú, eliminando los datos del sitio.</p>

      <h2>Cambios</h2>
      <p>Si cambiamos esta política, publicaremos aquí la nueva versión con su fecha.</p>
    </Page>
  );
}

export function Terms() {
  return (
    <Page title="Términos de uso">
      <p>Estos términos son para quienes usan el sitio web de Alma. Si tienes dudas, escríbenos a <Mail />.</p>

      <h2>Esta versión es de demostración</h2>
      <p>La versión web sirve para conocer Alma. Las cuentas demo traen productos, ventas y vecinos de ejemplo, y cada día aparecen ventas nuevas inventadas. Las de los locales parten vacías. <strong>No la uses como único registro de tu negocio:</strong> lo que anotes se puede perder.</p>

      <h2>La boleta de Alma no es una boleta del SII</h2>
      <p>Lo que Alma llama «boleta» es la lista de lo que lleva el cliente. No es un documento tributario y no reemplaza la boleta electrónica que tienes que emitir. Alma tampoco cobra tarjetas: solo anota cómo te pagaron.</p>

      <h2>Alma se puede equivocar</h2>
      <p>Las respuestas del chat las genera una inteligencia artificial, y el micrófono y la cámara pueden confundir un producto o una cantidad. Revisa los montos antes de cobrar, cambiar un precio o cerrar la caja. Los consejos son una ayuda y la decisión es tuya.</p>

      <h2>Tu cuenta</h2>
      <p>La cuenta la creamos nosotros y te entregamos la contraseña. Cuídala, y si la pierdes escríbenos para ponerte una nueva. Lo que anotas vive en tu equipo: no podemos recuperar datos borrados. Podemos poner en pausa una cuenta que no cumpla estos términos.</p>

      <h2>Buen uso</h2>
      <p>No uses Alma para dañar a otras personas, para hacer cobros abusivos ni para sobrecargar el servicio. El chat y la voz tienen un límite de uso, y podemos bloquear el acceso a quien abuse.</p>

      <h2>Precio y equipo</h2>
      <p>Usar esta versión web no tiene costo. Las condiciones del equipo de mostrador y del plan mensual se acuerdan aparte, antes de contratar.</p>

      <h2>Privacidad</h2>
      <p>Qué datos usamos y a dónde van está en la <Link to="/privacidad">Política de privacidad</Link>.</p>

      <h2>Ley aplicable</h2>
      <p>Se aplica la ley chilena. Nada de lo que dice aquí limita los derechos que te da la ley como consumidor.</p>
    </Page>
  );
}
