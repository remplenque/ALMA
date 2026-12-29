// Función serverless de Vercel: POST /api/tts { text, mood?, format? } → la voz de Alma, enviada a medida que se genera
// (audio/mpeg, o audio/pcm si se pide format "pcm" y la voz es de ElevenLabs).
import { vercelIp } from "./_guard.js";
import { handleVoice } from "./_tts.js";

export const POST = (request) => handleVoice(request, process.env, { ip: vercelIp(request) });
