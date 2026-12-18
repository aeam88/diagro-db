"use client";

import { create } from "zustand";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

interface SaveState {
  status: SaveStatus;
  markSaving: () => void;
  markSaved: () => void;
  markError: () => void;
  /** Guardado manual (Cmd/Ctrl+S): muestra el indicador. */
  saveNow: () => void;
}

let timer: ReturnType<typeof setTimeout> | null = null;

export const useSaveStore = create<SaveState>()((set) => ({
  status: "saved",

  markSaving: () => set({ status: "saving" }),
  markSaved: () => set({ status: "saved" }),
  markError: () => set({ status: "error" }),

  saveNow: () => {
    set({ status: "saving" });
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => set({ status: "saved" }), 600);
  },
}));
