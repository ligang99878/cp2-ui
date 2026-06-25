import { createContext } from 'react';

export interface AgCrudToolbarPortalContextValue {
  /** CSS 选择器，用于定位 toolbar portal 的目标 DOM 元素 */
  targetSelector: string;
}

export const AgCrudToolbarPortalContext = createContext<AgCrudToolbarPortalContextValue | null>(null);
