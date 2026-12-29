// Entrada para Cloudflare Workers. En Vercel no se usa (ahí corren api/chat.js y api/tts.js).
import { handleChat } from "./api/_chat.js";
import { handleVoice } from "./api/_tts.js";

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const ip = request.headers.get("cf-connecting-ip"); // la pone Cloudflare
    if (pathname === "/api/chat") return handleChat(request, env, { ip, shared: env.CHAT_LIMIT });
    if (pathname === "/api/tts") return handleVoice(request, env, { ip, shared: env.VOICE_LIMIT });
    return new Response(null, { status: 404 });
  },
};
