import { useTabStore } from '@pane/web-core';
import { useEffect } from 'react';

export default function DamageClaimsRoutePage() {
  const openTab = useTabStore((s) => s.openTab);
  useEffect(() => {
    openTab({ key: 'damage-claims', label: '损坏索赔', componentKey: 'DamageClaimsPage' });
  }, [openTab]);
  return null;
}
