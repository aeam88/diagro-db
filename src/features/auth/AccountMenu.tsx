"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { LogOut } from "lucide-react";

import { signOut, useSession } from "@/lib/auth-client";

import { useCloudStore } from "@/features/cloud/cloudStore";

export function AccountMenu() {
  const router = useRouter();
  const { data: session, isPending } = useSession();

  if (isPending) {
    return (
      <div className="h-9 w-28 animate-pulse rounded-full border border-line bg-raised/80" />
    );
  }

  const user = session?.user;

  if (!user) {
    return (
      <div className="flex items-center gap-1 rounded-full border border-line bg-raised/80 p-1 shadow-lg shadow-black/30 backdrop-blur">
        <Link
          href="/login"
          className="flex h-8 items-center rounded-full px-3 text-xs font-medium text-muted transition-colors hover:bg-overlay hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Entrar
        </Link>
        <Link
          href="/register"
          className="flex h-8 items-center rounded-full bg-accent px-3 text-xs font-medium text-white transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Crear cuenta
        </Link>
      </div>
    );
  }

  const label = user.name || user.email;
  const initial = (label || "?").charAt(0).toUpperCase();

  const handleSignOut = async () => {
    await signOut();
    // El diagrama abierto no pertenece al siguiente usuario de este navegador.
    useCloudStore.getState().clearCurrent();
    router.push("/");
    router.refresh();
  };

  return (
    <div className="flex items-center gap-1 rounded-full border border-line bg-raised/80 p-1 shadow-lg shadow-black/30 backdrop-blur">
      <span
        className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent"
        aria-hidden
      >
        {initial}
      </span>
      <span
        title={user.email}
        className="max-w-32 truncate px-1 text-xs text-muted"
      >
        {label}
      </span>
      <button
        type="button"
        onClick={handleSignOut}
        aria-label="Cerrar sesión"
        title="Cerrar sesión"
        className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-overlay hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}
