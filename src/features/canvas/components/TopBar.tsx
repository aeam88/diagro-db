"use client";

import { CloudUpload, Download, type LucideIcon } from "lucide-react";

import { AccountMenu } from "@/features/auth/AccountMenu";
import { INTENT_MESSAGES, type AuthIntent } from "@/features/auth/intent";
import { useNoticeStore } from "@/features/auth/noticeStore";
import { useRequireAuth } from "@/features/auth/useRequireAuth";

function ActionButton({
  label,
  icon: Icon,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={`${label} · requiere cuenta`}
      className="flex h-9 items-center gap-2 rounded-full px-3 text-xs font-medium text-muted transition-colors hover:bg-overlay hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

/**
 * Acciones de nivel documento. Guardado en la nube y exportación están
 * protegidos con login contextual; hasta que lleguen las Fases 6 y 8 solo
 * muestran el aviso correspondiente.
 */
export function TopBar() {
  const requireAuth = useRequireAuth();
  const showNotice = useNoticeStore((state) => state.show);

  const run = (intent: AuthIntent) => {
    if (!requireAuth(intent)) return;
    showNotice(INTENT_MESSAGES[intent]);
  };

  return (
    <div className="absolute top-5 right-5 z-10 flex items-center gap-2">
      <div className="flex items-center gap-1 rounded-full border border-line bg-raised/80 p-1 shadow-lg shadow-black/30 backdrop-blur">
        <ActionButton
          label="Guardar"
          icon={CloudUpload}
          onClick={() => run("save")}
        />
        <ActionButton
          label="Exportar"
          icon={Download}
          onClick={() => run("export")}
        />
      </div>

      <AccountMenu />
    </div>
  );
}
