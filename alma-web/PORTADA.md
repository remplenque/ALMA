# Subir la portada a soyalma.cl

Deja en **https://soyalma.cl** solo la portada, Privacidad y Términos, para que la gente vea Alma y escriba a contacto@soyalma.cl. No lleva inicio de sesión, app, claves ni base de datos.

Hace falta Node 22.19 o superior y acceso a **la cuenta de Cloudflare donde está `soyalma.cl`**.

## 1. Revisar los DNS

En Cloudflare, `soyalma.cl` → **DNS → Records**:

1. Exporta los registros (Import and Export → Export) y guarda el archivo.
2. **No toques los MX ni los TXT.** De ellos depende que lleguen los correos a contacto@soyalma.cl.
3. Si `soyalma.cl` tiene un registro A, AAAA o CNAME, revisa de qué es antes de borrarlo. Al 30 de diciembre de 2026 no tenía ninguno.
4. No agregues un registro para `soyalma.cl` a mano: Cloudflare crea solo el que necesita.

## 2. Ver la portada en tu computador

```bash
git clone -b claude/sleepy-clarke-ioh8r7 https://github.com/remplenque/ALMA.git
```

```bash
cd ALMA/alma-web
```

```bash
npm ci
```

```bash
npm run ver:portada
```

Abre la dirección que aparece, normalmente http://localhost:8787. Se cierra con Ctrl+C.

## 3. Publicar

```bash
npx wrangler login
```

```bash
npx wrangler whoami
```

Confirma que es la cuenta de `soyalma.cl` y que en **Workers & Pages** no hay otro proyecto llamado `alma-portada`: lo reemplazaría.

```bash
npm run deploy:portada
```

Esto sube la portada, conecta el dominio y pide el certificado, que puede tardar unos minutos.

## 4. www y HTTPS

- **HTTPS:** en **SSL/TLS → Edge Certificates**, activa *Always Use HTTPS*.
- **www:** crea un registro `A` llamado `www` hacia `192.0.2.0` con la nube naranja activada, y en **Rules → Redirect Rules** una redirección 301 de `www.soyalma.cl` a `https://soyalma.cl`, conservando la ruta.

## 5. Comprobar

- [ ] https://soyalma.cl abre con candado, en computador y en celular, y `www` redirige.
- [ ] No aparece "Iniciar sesión", y https://soyalma.cl/login muestra la portada.
- [ ] Privacidad y Términos abren desde el pie de página.
- [ ] "Escríbenos" abre un correo a contacto@soyalma.cl. Envía uno desde otra cuenta y **confirma que llega**.

## Después

- **Cambiar la portada:** baja los cambios y repite `npm run deploy:portada`. No se publica sola.
- **Volver a la versión anterior:** en Cloudflare, `alma-portada` → Deployments → ⋯ → Rollback.
- **Pasar la app completa a soyalma.cl:** sigue `CLOUDFLARE.md`. Antes hay que quitarle el dominio a `alma-portada` en Settings → Domains & Routes.
