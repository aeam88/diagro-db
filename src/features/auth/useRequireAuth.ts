"use client";

import { usePathname, useRouter } from "next/navigation";

import { useSession } from "@/lib/auth-client";

import { buildLoginHref, type AuthIntent } from "./intent";

/**
 * Puerta de autenticación para acciones que requieren cuenta.
 * Devuelve `true` si la acción puede continuar; si no hay sesión, redirige
 * a `/login` con retorno a la página y la acción, y devuelve `false`.
 */
export function useRequireAuth() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending } = useSession();

  return (intent: AuthIntent): boolean => {
    if (isPending) return false;
    if (!session) {
      router.push(buildLoginHref(pathname ?? "/", intent));
      return false;
    }
    return true;
  };
}
