// Función serverless de Vercel: la cuenta admin lista, crea, cambia y elimina cuentas.
import { handleAccounts } from "./_accounts.js";

const run = (request) => handleAccounts(request, process.env);
export { run as DELETE, run as GET, run as PATCH, run as POST };
