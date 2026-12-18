"use client";

import { create } from "zustand";

const NOTICE_DURATION = 4500;

interface NoticeState {
  message: string | null;
  show: (message: string) => void;
  dismiss: () => void;
}

let timer: ReturnType<typeof setTimeout> | null = null;

export const useNoticeStore = create<NoticeState>()((set) => ({
  message: null,

  show: (message) => {
    if (timer) clearTimeout(timer);
    set({ message });
    timer = setTimeout(() => set({ message: null }), NOTICE_DURATION);
  },

  dismiss: () => {
    if (timer) clearTimeout(timer);
    set({ message: null });
  },
}));
