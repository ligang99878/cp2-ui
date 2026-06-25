import { create } from 'zustand';

interface UIState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  expandedGroups: Record<string, boolean>;
  toggleGroup: (key: string) => void;
}

export const useUIStore = create<UIState>()((set) => ({
  sidebarCollapsed: true,
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  expandedGroups: {},
  toggleGroup: (key) =>
    set((state) => ({
      expandedGroups: {
        ...state.expandedGroups,
        [key]: !state.expandedGroups[key],
      },
    })),
}));
