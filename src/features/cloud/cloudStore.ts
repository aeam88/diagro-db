"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export interface ConflictInfo {
  id: string;
  name: string;
  serverUpdatedAt: string;
}

interface CloudState {
  /** Diagrama remoto al que corresponde el documento local. */
  currentId: string | null;
  /** `updatedAt` del servidor la última vez que se guardó o cargó. */
  lastSavedUpdatedAt: string | null;
  conflict: ConflictInfo | null;
  setCurrent: (id: string, updatedAt: string) => void;
  clearCurrent: () => void;
  setConflict: (conflict: ConflictInfo | null) => void;
}

/**
 * Relación entre el documento abierto en el lienzo y su diagrama en la nube.
 * Se persiste en localStorage para no perder el destino al recargar.
 */
export const useCloudStore = create<CloudState>()(
  persist(
    (set) => ({
      currentId: null,
      lastSavedUpdatedAt: null,
      conflict: null,

      setCurrent: (id, updatedAt) =>
        set({ currentId: id, lastSavedUpdatedAt: updatedAt }),

      clearCurrent: () =>
        set({
          currentId: null,
          lastSavedUpdatedAt: null,
          conflict: null,
        }),

      setConflict: (conflict) => set({ conflict }),
    }),
    {
      name: "diagro:cloud",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        currentId: state.currentId,
        lastSavedUpdatedAt: state.lastSavedUpdatedAt,
      }),
    },
  ),
);
