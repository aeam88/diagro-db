"use client";

import { Maximize, Minus, Plus, Redo2, Undo2 } from "lucide-react";
import type { ReactNode } from "react";

interface ZoomControlsProps {
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  onFit: () => void;
}

function ControlButton({
  label,
  onClick,
  disabled = false,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-overlay hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      {children}
    </button>
  );
}

export function ZoomControls({
  zoom,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onZoomIn,
  onZoomOut,
  onReset,
  onFit,
}: ZoomControlsProps) {
  return (
    <div
      className="absolute right-5 bottom-5 flex items-center gap-1 rounded-xl border border-line bg-raised/80 p-1 shadow-lg shadow-black/30 backdrop-blur"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <ControlButton
        label="Deshacer (Ctrl+Z)"
        onClick={onUndo}
        disabled={!canUndo}
      >
        <Undo2 className="h-4 w-4" />
      </ControlButton>
      <ControlButton
        label="Rehacer (Ctrl+Y)"
        onClick={onRedo}
        disabled={!canRedo}
      >
        <Redo2 className="h-4 w-4" />
      </ControlButton>

      <div className="mx-1 h-5 w-px bg-line" />

      <ControlButton label="Reducir zoom" onClick={onZoomOut}>
        <Minus className="h-4 w-4" />
      </ControlButton>

      <button
        type="button"
        onClick={onReset}
        title="Restablecer zoom"
        className="h-8 w-14 rounded-lg text-center text-xs font-medium text-muted tabular-nums transition-colors hover:bg-overlay hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        {Math.round(zoom * 100)}%
      </button>

      <ControlButton label="Aumentar zoom" onClick={onZoomIn}>
        <Plus className="h-4 w-4" />
      </ControlButton>

      <div className="mx-1 h-5 w-px bg-line" />

      <ControlButton label="Encajar contenido" onClick={onFit}>
        <Maximize className="h-4 w-4" />
      </ControlButton>
    </div>
  );
}
