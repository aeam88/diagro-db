"use client";

import { usePathname, useRouter } from "next/navigation";

import { useSession } from "@/lib/auth-client";

import { buildLoginHref, type AuthIntent } from "./intent";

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
