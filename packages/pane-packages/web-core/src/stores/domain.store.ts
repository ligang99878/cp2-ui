import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type DomainScope = 'platform' | 'tenant' | 'partner';

interface DomainState {
  /** 当前激活的域，null 表示未选择（显示域选择器） */
  activeDomain: DomainScope | null;
  /** 设置当前域 */
  setDomain: (domain: DomainScope) => void;
  /** 清除域选择，回到域选择器 */
  clearDomain: () => void;
}

export const useDomainStore = create<DomainState>()(
  persist(
    (set) => ({
      activeDomain: null,
      setDomain: (domain) => set({ activeDomain: domain }),
      clearDomain: () => set({ activeDomain: null }),
    }),
    {
      name: 'domain-storage',
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);
