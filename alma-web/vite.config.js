import { Readable } from "node:stream";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import basicSsl from "@vitejs/plugin-basic-ssl";
import { handleChat } from "./api/_chat.js";
import { handleVoice } from "./api/_tts.js";

// En desarrollo, /api/tts y /api/chat pasan por el mismo código que en producción (leen .env.local).
function almaApiDev(env) {
  const route = (server, path, handle) =>
    server.middlewares.use(path, async (req, res) => {
      const hasBody = !["GET", "HEAD"].includes(req.method);
      const request = new Request(`http://${req.headers.host}${path}`, {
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
    configureServer(server) {
      route(server, "/api/tts", handleVoice);
      route(server, "/api/chat", handleChat);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // HTTPS=1 para probar cámara y micrófono desde el iPad en la red local.
  const https = process.env.HTTPS === "1";
  return {
    plugins: [react(), almaApiDev(env), ...(https ? [basicSsl()] : [])],
    server: { host: https ? true : undefined },
  };
});
