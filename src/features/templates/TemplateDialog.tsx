"use client";

import { LayoutTemplate } from "lucide-react";

import { useDiagramStore } from "@/features/canvas/store";

import { Modal } from "@/components/Modal";

import { TEMPLATES } from "./templates";

interface TemplateDialogProps {
  onClose: () => void;
}

export function TemplateDialog({ onClose }: TemplateDialogProps) {
  const setDiagram = useDiagramStore((state) => state.setDiagram);

  const apply = (templateId: string) => {
    const template = TEMPLATES.find((item) => item.id === templateId);
    if (!template) return;
    setDiagram(template.build());
    onClose();
  };

  return (
    <Modal title="Plantillas" onClose={onClose}>
      <p className="mb-3 text-xs text-muted">
        Sustituye el diagrama actual por una plantilla. Puedes deshacerlo con
        Ctrl+Z.
      </p>
      <div className="flex flex-col gap-2">
        {TEMPLATES.map((template) => (
          <button
            key={template.id}
            type="button"
            onClick={() => apply(template.id)}
            className="flex items-start gap-3 rounded-xl border border-line bg-overlay p-3 text-left transition-colors hover:border-accent/50 hover:bg-accent-soft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <LayoutTemplate className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium text-foreground">
                {template.name}
              </span>
              <span className="mt-0.5 block text-xs text-muted">
                {template.description}
              </span>
            </span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
