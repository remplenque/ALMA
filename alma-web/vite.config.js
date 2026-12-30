import { cpSync } from "node:fs";
import { Readable } from "node:stream";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import basicSsl from "@vitejs/plugin-basic-ssl";
import { handleAccounts, handleSession } from "./api/_accounts.js";
import { handleChat } from "./api/_chat.js";
import { handleVoice } from "./api/_tts.js";

// En desarrollo, /api pasa por el mismo código que en producción (lee .env.local).
// Sin DATABASE_URL, las cuentas viven en una base en memoria: ver scripts/base-local.mjs.
function almaApiDev(env) {
  const route = (server, path, handle) =>
    server.middlewares.use(path, async (req, res) => {
      const hasBody = !["GET", "HEAD"].includes(req.method);
      const request = new Request(`${server.config.server.https ? "https" : "http"}://${req.headers.host}${path}`, {
        method: req.method,
        headers: Object.entries(req.headers).filter(([name, value]) => !name.startsWith(":") && typeof value === "string"),
        ...(hasBody ? { body: Readable.toWeb(req), duplex: "half" } : {}),
      });
      const out = await handle(request, env, { ip: req.socket.remoteAddress });
      res.statusCode = out.status;
      out.headers.forEach((value, name) => res.setHeader(name, value));
      if (out.body) Readable.fromWeb(out.body).pipe(res);
      else res.end();
    });
  return {
    name: "alma-api-dev",
    async configureServer(server) {
      if (!env.DATABASE_URL) env.ALMA_DB = await (await import("./scripts/base-local.mjs")).localDb();
      route(server, "/api/tts", handleVoice);
      route(server, "/api/chat", handleChat);
      route(server, "/api/sesion", handleSession);
      route(server, "/api/cuentas", handleAccounts);
    },
  };
}

// "vite build --mode portada" deja en dist-portada solo la portada, para soyalma.cl.
function onlyLanding() {
  return {
    name: "alma-portada",
    transformIndexHtml: { order: "pre", handler: (html) => html.replace("/src/main.jsx", "/src/portada.jsx") },
    closeBundle() {
      cpSync("public/brand", "dist-portada/brand", { recursive: true });
      cpSync("portada/_headers", "dist-portada/_headers");
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // HTTPS=1 para probar cámara y micrófono desde el iPad en la red local.
  const https = process.env.HTTPS === "1";
  const landing = mode === "portada";
  return {
    ...(landing ? { build: { outDir: "dist-portada", copyPublicDir: false } } : {}),
    plugins: [react(), landing ? onlyLanding() : almaApiDev(env), ...(https ? [basicSsl()] : [])],
    server: { host: https ? true : undefined },
  };
});
