import { headers } from "next/headers";

import { auth } from "./auth";

/** Sesión actual obtenida desde la base de datos (uso en servidor). */
export async function getSession() {
  return auth.api.getSession({
    headers: await headers(),
  });
}
