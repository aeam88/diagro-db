"use client";

import { useRef, type ChangeEvent } from "react";

import {
  CloudUpload,
  Download,
  Upload,
  type LucideIcon,
} from "lucide-react";

import { AccountMenu } from "@/features/auth/AccountMenu";
import { INTENT_MESSAGES } from "@/features/auth/intent";
import { useNoticeStore } from "@/features/auth/noticeStore";
import { useRequireAuth } from "@/features/auth/useRequireAuth";
import { saveCurrentDiagram } from "@/features/cloud/saveDiagram";
import { importSchemaFile } from "@/features/schema/import";

function ActionButton({
  label,
  icon: Icon,
  onClick,
  title,
}: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? `${label} · requiere cuenta`}
      className="flex h-9 items-center gap-2 rounded-full px-3 text-xs font-medium text-muted transition-colors hover:bg-overlay hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

/**
 * Acciones de nivel documento. Importar lee un schema de Prisma o Drizzle;
 * Guardar envía el diagrama a la nube; Exportar aún muestra el aviso de la
 * Fase 8.
 */
export function TopBar() {
  const requireAuth = useRequireAuth();
  const showNotice = useNoticeStore((state) => state.show);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSave = () => {
    if (!requireAuth("save")) return;
    void saveCurrentDiagram();
  };

  const handleExport = () => {
    if (!requireAuth("export")) return;
    showNotice(INTENT_MESSAGES.export);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) void importSchemaFile(file);
    event.target.value = "";
  };

  return (
    <div className="absolute top-5 right-5 z-10 flex items-center gap-2">
      <input
        ref={fileInputRef}
        type="file"
        accept=".prisma,.ts,.tsx,.js,.jsx,.mts,.cts"
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onChange={handleFileChange}
      />

      <div className="flex items-center gap-1 rounded-full border border-line bg-raised/80 p-1 shadow-lg shadow-black/30 backdrop-blur">
        <ActionButton
          label="Importar"
          icon={Upload}
          onClick={() => fileInputRef.current?.click()}
          title="Importar schema de Prisma o Drizzle"
        />
        <ActionButton label="Guardar" icon={CloudUpload} onClick={handleSave} />
        <ActionButton
          label="Exportar"
          icon={Download}
          onClick={handleExport}
        />
      </div>

      <AccountMenu />
    </div>
  );
}
