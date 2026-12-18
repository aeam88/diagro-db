"use client";

import { create } from "zustand";

import type { Orm } from "./orm";

interface ExportState {
  isOpen: boolean;
  orm: Orm;
  open: () => void;
  close: () => void;
  setOrm: (orm: Orm) => void;
}

export const useExportStore = create<ExportState>()((set) => ({
  isOpen: false,
  orm: "prisma",
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  setOrm: (orm) => set({ orm }),
}));
