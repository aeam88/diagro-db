"use client";

import { useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";

import {
  CloudUpload,
  Download,
  ImageDown,
  LayoutDashboard,
  LayoutTemplate,
  Link2,
  Upload,
  Users,
  type LucideIcon,
} from "lucide-react";

import { AccountMenu } from "@/features/auth/AccountMenu";
import { useRequireAuth } from "@/features/auth/useRequireAuth";
import { useSession } from "@/lib/auth-client";
import { saveCurrentDiagram } from "@/features/cloud/saveDiagram";
import { ShareDialog } from "@/features/cloud/ShareDialog";
import { useCloudStore } from "@/features/cloud/cloudStore";
import { downloadCanvasPng, downloadCanvasSvg } from "@/features/canvas/exportImage";
import { isCollabActive, startCollab, stopCollab } from "@/features/collab/collab";
import { importSchemaFile } from "@/features/schema/import";
import { useExportStore } from "@/features/schema/exportStore";
import { TemplateDialog } from "@/features/templates/TemplateDialog";

function ActionButton({
  label,
  icon: Icon,
  onClick,
  title,
  active = false,
}: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  title?: string;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title ?? `${label} · requiere cuenta`}
      className={`flex h-9 items-center gap-2 rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        active
          ? "bg-accent-soft text-accent"
          : "text-muted hover:bg-overlay hover:text-foreground"
      }`}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

function LinkButton({
  label,
  icon: Icon,
  href,
  title,
}: {
  label: string;
  icon: LucideIcon;
  href: string;
  title?: string;
}) {
  return (
    <Link
      href={href}
      title={title ?? label}
      className="flex h-9 items-center gap-2 rounded-full px-3 text-xs font-medium text-muted transition-colors hover:bg-overlay hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <Icon className="h-4 w-4" />
      {label}
    </Link>
  );
}

export function TopBar() {
  const requireAuth = useRequireAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { data: session } = useSession();
  const currentId = useCloudStore((state) => state.currentId);

  const [imageOpen, setImageOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [collab, setCollab] = useState(() => isCollabActive());

  const toggleCollab = () => {
    if (collab) {
      stopCollab();
      setCollab(false);
      return;
    }
    startCollab();
    setCollab(true);
  };

  const handleSave = () => {
    if (!requireAuth("save")) return;
    void saveCurrentDiagram();
  };

  const handleExport = () => {
    if (!requireAuth("export")) return;
    useExportStore.getState().open();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) void importSchemaFile(file);
    event.target.value = "";
  };

  const handleSvg = () => {
    setImageOpen(false);
    downloadCanvasSvg();
  };

  const handlePng = () => {
    setImageOpen(false);
    void downloadCanvasPng();
  };

  const canShare = Boolean(session?.user) && Boolean(currentId);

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
        <LinkButton
          label="Panel"
          icon={LayoutDashboard}
          href="/dashboard"
          title="Ir a mis diagramas"
        />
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

        <div className="relative">
          <ActionButton
            label="Imagen"
            icon={ImageDown}
            onClick={() => setImageOpen((open) => !open)}
            title="Exportar el lienzo como SVG o PNG"
          />
          {imageOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setImageOpen(false)}
                aria-hidden
              />
              <div className="absolute right-0 z-20 mt-2 w-40 overflow-hidden rounded-xl border border-line bg-raised p-1 shadow-xl shadow-black/40">
                <button
                  type="button"
                  onClick={handleSvg}
                  className="flex h-8 w-full items-center rounded-lg px-2.5 text-xs text-muted transition-colors hover:bg-overlay hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Descargar SVG
                </button>
                <button
                  type="button"
                  onClick={handlePng}
                  className="flex h-8 w-full items-center rounded-lg px-2.5 text-xs text-muted transition-colors hover:bg-overlay hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Descargar PNG
                </button>
              </div>
            </>
          )}
        </div>

        <ActionButton
          label="Plantillas"
          icon={LayoutTemplate}
          onClick={() => setTemplateOpen(true)}
          title="Empezar desde una plantilla"
        />
        <ActionButton
          label={collab ? "En vivo" : "Colaborar"}
          icon={Users}
          onClick={toggleCollab}
          active={collab}
          title={
            collab
              ? "Colaboración activa en esta pestaña · desactivar"
              : "Colaborar en tiempo real entre pestañas"
          }
        />
        {canShare && (
          <ActionButton
            label="Compartir"
            icon={Link2}
            onClick={() => setShareOpen(true)}
            title="Enlace público de solo lectura"
          />
        )}
      </div>

      <AccountMenu />

      {templateOpen && <TemplateDialog onClose={() => setTemplateOpen(false)} />}
      {shareOpen && <ShareDialog onClose={() => setShareOpen(false)} />}
    </div>
  );
}
