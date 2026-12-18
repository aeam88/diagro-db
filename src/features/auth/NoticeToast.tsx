"use client";

import { Info, X } from "lucide-react";

import { useNoticeStore } from "./noticeStore";

export function NoticeToast() {
  const message = useNoticeStore((state) => state.message);
  const dismiss = useNoticeStore((state) => state.dismiss);

  if (!message) return null;

  return (
    <div
      role="status"
      className="absolute bottom-24 left-1/2 z-50 flex max-w-md -translate-x-1/2 items-center gap-3 rounded-xl border border-line bg-raised px-4 py-2.5 text-sm text-muted shadow-xl shadow-black/30"
    >
      <Info className="h-4 w-4 shrink-0 text-accent" />
      <span>{message}</span>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Cerrar aviso"
        className="text-faint transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
