"use client";

import { useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { useSession } from "@/lib/auth-client";

import { saveCurrentDiagram } from "@/features/cloud/saveDiagram";
import { useNoticeStore } from "./noticeStore";
import { INTENT_MESSAGES, isAuthIntent } from "./intent";

/**
 * Retoma la acción pendiente tras volver del login/registro. `save` guarda en
 * la nube; `export` muestra el aviso de la Fase 8. El parámetro se limpia de
 * la URL.
 */
export function PendingIntentHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  const showNotice = useNoticeStore((state) => state.show);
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
      showNotice(INTENT_MESSAGES.export);
    }

    const url = new URL(window.location.href);
    url.searchParams.delete("intent");
    router.replace(`${url.pathname}${url.search}`, { scroll: false });
  }, [router, searchParams, session, showNotice]);

  return null;
}
