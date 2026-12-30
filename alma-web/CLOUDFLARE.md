# Plan para publicar Alma en Cloudflare

Guía de principio a fin para dejar Alma en **https://soyalma.cl** con Cloudflare Workers. Está pensada para hacerse en orden: cada paso termina con una comprobación, y no conviene seguir si no pasa.

**Estado al 29 de diciembre de 2026**

| | |
| --- | --- |
| Código | Listo para Workers: `worker.js`, `wrangler.jsonc` y `public/_headers`. Probado en local con el motor de Workers. |
| Publicado hoy | En Vercel (https://alma-web-omega.vercel.app). En Cloudflare no hay nada desplegado desde este repositorio. |
| `soyalma.cl` | Sus DNS ya están en Cloudflare. No tiene registro A, así que hoy no abre ningún sitio. |
| Correo | En Zoho (registros MX, SPF y DMARC). **No se toca.** |
| Falta probar | Chat y voz con claves reales en Cloudflare. |

## Antes de empezar

- [ ] Acceso a **la cuenta de Cloudflare donde está `soyalma.cl`**. El Worker tiene que quedar en esa misma cuenta: en otra no se puede conectar el dominio.
- [ ] Node 22.19 o superior, y Git.
- [ ] Acceso a OpenRouter y ElevenLabs para crear claves y poner topes de gasto.
- [ ] Que `main` tenga la versión que se quiere publicar.

> El repositorio es público. Las claves nunca van en el código, en `wrangler.jsonc`, en variables `VITE_` ni en un commit.

## 1. Claves nuevas y topes de gasto

Hazlo primero: es el único límite que de verdad protege la plata. Los del código son aproximados (ver [Límites](#límites-de-uso)).

1. En OpenRouter, crea una clave solo para Cloudflare y ponle un límite de crédito.
2. En ElevenLabs, crea una clave con permiso únicamente de *Text to Speech* y un tope de créditos. Revisa que el plan no compre más créditos solo.
3. Guarda las claves en un gestor de contraseñas. No reutilices las de Vercel: así podrás apagar una sin cortar la otra.

**Comprobación:** las dos claves tienen un tope que estarías dispuesto a perder.

## 2. Probar en tu computador

```bash
git clone https://github.com/remplenque/ALMA.git
```

```bash
cd ALMA/alma-web && npm ci
```

```bash
npm run test:seguridad
```

```bash
npm run cf:dev
```

Abre http://localhost:8787. Sin claves, Alma responde con su cerebro local y la voz del dispositivo: es lo esperado. Para probar con claves, crea `alma-web/.dev.vars` (Git lo ignora) con las mismas variables del paso 4.

**Comprobación:** los cinco `PASS` de seguridad, y se ven la portada, `/privacidad` y `/login`.

## 3. Primer despliegue, sin claves ni dominio

```bash
npx wrangler login
```

```bash
npx wrangler whoami
```

Confirma que es la cuenta de `soyalma.cl`. En **Workers & Pages**, revisa dos cosas:

- Que no exista ya un Worker llamado `alma-web` de otro proyecto: el despliegue lo reemplazaría. Si existe, cambia `name` en `wrangler.jsonc`.
- Que ningún otro Worker use los `namespace_id` `4101` y `4102`: compartirían el conteo de visitas. Si se usan, cámbialos.

```bash
npm run deploy
```

Wrangler muestra una dirección `https://alma-web.<subdominio>.workers.dev`. Es pública, pero lleva `noindex` para no salir en buscadores.

**Comprobación:** la portada abre en esa dirección. Con `curl -sI` a la misma dirección aparecen `content-security-policy` y `x-frame-options: DENY`.

## 4. Cargar las claves como secretos

Cada comando pide el valor en pantalla y publica una versión nueva al tiro.

La base de las cuentas (la misma `DATABASE_URL` de Vercel). Sin ella nadie puede entrar:

```bash
npx wrangler secret put DATABASE_URL
```

```bash
npx wrangler secret put OPENROUTER_API_KEY
```

```bash
npx wrangler secret put ELEVENLABS_API_KEY
```

```bash
npx wrangler secret put ELEVENLABS_VOICE_ID
```

```bash
npx wrangler secret put ELEVENLABS_MODEL
```

| Variable | Obligatoria | Para qué |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | Sí, para el chat con IA | Sin ella Alma usa su cerebro local |
| `ELEVENLABS_API_KEY` | Sí, para la voz natural | Sin ella usa la voz del dispositivo |
| `ELEVENLABS_VOICE_ID` | Recomendada | La voz elegida. Sin ella suena con acento extranjero |
| `ELEVENLABS_MODEL` | No | Hoy está definida en Vercel; copia el mismo valor |

Los valores de Vercel están marcados como sensibles y no se pueden volver a leer ahí: el id de voz y el modelo se sacan de ElevenLabs.

**Comprobación, en la dirección `workers.dev`:**

- [ ] Crea una cuenta de prueba y pregúntale a Alma “¿cuánto llevo vendido?”. Tiene que responder con voz natural.
- [ ] Dile “anota dos cocas” y revisa que aparezcan una sola vez en Vender.
- [ ] En Network, `/api/chat` y `/api/tts` responden 200.

Si algo falla, este comando muestra el motivo exacto, que al visitante no se le cuenta:

```bash
npx wrangler tail
```

## 5. Conectar soyalma.cl

Antes, en **DNS → Records**:

1. **Exporta los registros** (Import and Export → Export) y guarda el archivo.
2. Mira los de `soyalma.cl` y `www`. Si hay un CNAME en `soyalma.cl`, bórralo: impide conectar el dominio.
3. **No toques** los MX de Zoho ni los TXT (SPF, DMARC, verificación y DKIM de Zoho). De ellos depende contacto@soyalma.cl.
4. No agregues el registro A de Vercel. Cloudflare crea solo el que necesita, y el dominio apunta a uno de los dos, no a ambos.

Después agrega esto en `wrangler.jsonc`, debajo de `"main"`, y súbelo a Git:

```jsonc
"routes": [{ "pattern": "soyalma.cl", "custom_domain": true }],
"workers_dev": false,
"preview_urls": false,
```

Lo primero conecta el dominio y emite el certificado. Lo demás cierra las direcciones de prueba, para que Alma tenga una sola entrada.

```bash
npm run deploy
```

**www:** crea un registro `A` llamado `www` hacia `192.0.2.0` con el proxy activado (nube naranja), y en **Rules → Redirect Rules** una redirección 301 de `www.soyalma.cl` a `https://soyalma.cl`, conservando la ruta.

**HTTPS:** en **SSL/TLS → Edge Certificates**, activa *Always Use HTTPS*. La cámara y el micrófono no funcionan sin HTTPS.

**Comprobación:** https://soyalma.cl abre con candado y `www` redirige.

## 6. Pruebas finales

```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST https://soyalma.cl/api/chat -H "Content-Type: application/json" -H "Origin: https://otro.example" -d "{}"
```

Tiene que responder `403`: otro sitio no puede usar el chat.

```bash
for i in $(seq 40); do curl -s -o /dev/null -w "%{http_code} " -X POST https://soyalma.cl/api/chat -H "Content-Type: application/json" -H "Origin: https://soyalma.cl" -d '{"messages":[]}'; done
```

Tiene que empezar con `400` y terminar en `429`. No gasta crédito, porque la conversación va vacía. Los `429` pueden tardar un poco más de 30 intentos en aparecer; espera un minuto antes de volver a usar el chat.

```bash
BASE_URL=https://soyalma.cl CHROME_PATH=/ruta/a/chrome npm run test:acceso
```

En el iPad del mostrador y en un celular:

- [ ] Crear cuenta, cerrar sesión y volver a entrar.
- [ ] Conversar con el micrófono y oír la respuesta.
- [ ] Vender con la cámara y leer un código de barras.
- [ ] Leer un código que Alma no conozca (consulta Open Food Facts).
- [ ] Abrir la consola: no debe haber avisos de *Content Security Policy*.
- [ ] Tocar “Escríbenos”, enviar un correo a contacto@soyalma.cl y **confirmar que llega**.

## 7. Cerrar la versión de Vercel

Cuando soyalma.cl lleve unos días bien:

1. Avisa a quien haya creado una cuenta en la dirección de Vercel. Las cuentas viven en el navegador y **no pasan al dominio nuevo**: hay que crearlas otra vez.
2. Quita las claves de Vercel (Settings → Environment Variables), vuelve a desplegar y revoca las claves antiguas en OpenRouter y ElevenLabs.
3. Decide si esa dirección redirige a soyalma.cl o se elimina.

## Si algo sale mal

| Problema | Qué hacer |
| --- | --- |
| La versión nueva falla | `npx wrangler rollback`, o en el panel: Worker → Deployments → ⋯ → Rollback |
| Gasto raro o abuso | Revoca la clave en OpenRouter o ElevenLabs. Alma sigue con su cerebro local y la voz del dispositivo |
| El dominio no abre | Settings → Domains & Routes: revisa el estado del certificado. Los primeros minutos puede estar pendiente |
| Se cayó el correo | Compara los MX y TXT con el archivo que exportaste en el paso 5 |
| `403` en el chat desde el propio sitio | Hay un proxy que cambia el `Host`, o se entra por otro dominio |
| `429` seguidos en un local | Varios equipos comparten la misma IP: sube `limit` en `wrangler.jsonc` **y** `perMinute` en `api/_chat.js` y `api/_tts.js` |
| La cámara o una foto no carga | Mira la consola. Si es la CSP, agrega el dominio en `public/_headers` y `vercel.json` |

## Límites de uso

- **Por visitante:** 30 consultas por minuto y 400 al día, en el chat y en la voz por separado. Una pregunta usa entre 1 y 6 consultas de chat.
- **No son exactos:** el conteo diario vive en la memoria de cada instancia y se reinicia con ella, y el de Cloudflare se lleva por centro de datos. Frenan a una persona insistente, no a un ataque repartido entre muchas IP. Contra eso están los topes del paso 1.
- **Plan gratis de Workers:** 100.000 solicitudes al día y 10 ms de procesador por solicitud. Solo cuentan `/api/chat` y `/api/tts`; las páginas e imágenes se sirven sin pasar por el Worker. Si `wrangler tail` muestra *exceeded CPU*, toca pasar al plan pagado.

## Lo que falta antes de tener almacenes reales

Publicar en Cloudflare deja lista la portada y la demo. **No** resuelve esto:

- [ ] **Ventas que se pierden:** si no se cierra el día, al siguiente se borran y aparecen ventas de ejemplo (`src/lib/store.jsx`, `loadState`).
- [ ] **Datos falsos en cuentas nuevas:** parten con ventas, productos y vecinos de ejemplo, y los promedios son inventados.
- [ ] **Cuentas de verdad:** hoy viven en el navegador, la clave se puede saltar y no hay respaldo ni recuperación. Hace falta un servidor con base de datos (en Cloudflare sería D1, o un servicio como Supabase). Con sesiones reales, los límites pasan de ser por IP a ser por cuenta.
- [ ] **“Reiniciar datos”** borra todo sin preguntar, y no hay forma de anular una venta.
- [ ] **SII:** la “boleta” de Alma no es un documento tributario.
- [ ] **Revisión legal** de `/privacidad` y `/terminos`: falta la razón social y el RUT del responsable, y que un abogado los revise frente a la Ley 21.719.
- [ ] **Respuesta a errores:** monitoreo con alertas y pruebas automáticas en GitHub.
- [ ] **Correo:** DMARC está en `p=none`, que no bloquea a quien suplante a @soyalma.cl. Conviene subirlo a `quarantine` tras confirmar que el correo legítimo pasa.

## Documentación oficial

[Dominios](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) · [Secretos](https://developers.cloudflare.com/workers/configuration/secrets/) · [Límite de solicitudes](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) · [Cabeceras](https://developers.cloudflare.com/workers/static-assets/headers/) · [Volver atrás](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) · [Límites del plan](https://developers.cloudflare.com/workers/platform/limits/)
