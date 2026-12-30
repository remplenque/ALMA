// Entrada para Cloudflare Workers. En Vercel no se usa (ahí corren los archivos de api/ sin guion bajo).
import { handleAccounts, handleSession } from "./api/_accounts.js";
import { handleChat } from "./api/_chat.js";
import { handleVoice } from "./api/_tts.js";

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const ip = request.headers.get("cf-connecting-ip"); // la pone Cloudflare
    if (pathname === "/api/chat") return handleChat(request, env, { ip, shared: env.CHAT_LIMIT });
    if (pathname === "/api/tts") return handleVoice(request, env, { ip, shared: env.VOICE_LIMIT });
    if (pathname === "/api/sesion") return handleSession(request, env, { ip });
    if (pathname === "/api/cuentas") return handleAccounts(request, env);
    return new Response(null, { status: 404 });
  },
};
