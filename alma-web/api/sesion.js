// Función serverless de Vercel: GET (quién soy), POST { email, password } (entrar) y DELETE (salir).
import { handleSession } from "./_accounts.js";
import { vercelIp } from "./_guard.js";

const run = (request) => handleSession(request, process.env, { ip: vercelIp(request) });
export { run as DELETE, run as GET, run as POST };
