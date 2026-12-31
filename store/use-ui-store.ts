"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_VIEW, type MitigationView } from "@/lib/mitigation-view";

export { parseView, serializeView } from "@/lib/mitigation-view";

export const NO_SYSTEM_FILTERS = { search: "", riskLevel: "", status: "", systemType: "", deploymentStage: "" };
export type SystemFilters = typeof NO_SYSTEM_FILTERS;

type UiState = {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  systemFilters: SystemFilters;
  setSystemFilters: (patch: Partial<SystemFilters>) => void;
  // Null until the tracker has read its URL.
  mitigationView: MitigationView | null;
  setMitigationView: (view: MitigationView) => void;
  // Changing anything but the page number returns to page 1.
  updateMitigationView: (patch: Partial<MitigationView>) => void;
};

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      systemFilters: NO_SYSTEM_FILTERS,
      setSystemFilters: (patch) => set((s) => ({ systemFilters: { ...s.systemFilters, ...patch } })),
      mitigationView: null,
      setMitigationView: (view) => set({ mitigationView: view }),
      updateMitigationView: (patch) =>
        set((s) => ({ mitigationView: { ...(s.mitigationView ?? DEFAULT_VIEW), page: 1, ...patch } })),
    }),
    {
      name: "ai-governance-ui",
      skipHydration: true,
      partialize: ({ sidebarCollapsed }) => ({ sidebarCollapsed }),
    },
  ),
);
