import { POST as chat } from "./api/chat.js";
import { POST as voice } from "./api/tts.js";

export default {
  async fetch(request) {
    const { pathname, origin } = new URL(request.url);
    const handler = pathname === "/api/chat" ? chat : pathname === "/api/tts" ? voice : null;
    if (!handler) return new Response(null, { status: 404 });
    if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
    if (request.headers.get("Origin") !== origin) return new Response(null, { status: 403 });
    return handler(request);
  },
};
