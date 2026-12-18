"use client";

import { useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { useSession } from "@/lib/auth-client";

import { saveCurrentDiagram } from "@/features/cloud/saveDiagram";
import { useExportStore } from "@/features/schema/exportStore";
import { isAuthIntent } from "./intent";

/**
 * Retoma la acción pendiente tras volver del login/registro. `save` guarda en
 * la nube; `export` abre el diálogo de exportación. El parámetro se limpia de
 * la URL.
 */
export function PendingIntentHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    const intent = searchParams.get("intent");

    if (!intent) {
      handled.current = null;
      return;
    }
    if (!session || !isAuthIntent(intent)) return;
    if (handled.current === intent) return;

    handled.current = intent;

    if (intent === "save") {
      void saveCurrentDiagram();
    } else {
      useExportStore.getState().open();
    }

    const url = new URL(window.location.href);
    url.searchParams.delete("intent");
    router.replace(`${url.pathname}${url.search}`, { scroll: false });
  }, [router, searchParams, session]);

  return null;
}
