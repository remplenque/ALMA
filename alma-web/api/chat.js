// Función serverless de Vercel: POST /api/chat { messages, context? } → respuesta de OpenRouter.
import { handleChat } from "./_chat.js";
import { vercelIp } from "./_guard.js";

export const POST = (request) => handleChat(request, process.env, { ip: vercelIp(request) });
