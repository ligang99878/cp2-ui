'use client';

import { useState, useCallback } from 'react';

export interface ModalState<T = null> {
  open: boolean;
  mode: 'create' | 'edit' | 'view';
  id: string | null;
  data: T | null;
}

export function useModalState<T = null>() {
  const [state, setState] = useState<ModalState<T>>({
    open: false,
    mode: 'create',
    id: null,
    data: null,
  });

  const openCreate = useCallback(() => {
    setState({ open: true, mode: 'create', id: null, data: null });
  }, []);

  const openEdit = useCallback((id: string, data?: T) => {
    setState({ open: true, mode: 'edit', id, data: data ?? null });
  }, []);

  const openView = useCallback((id: string, data?: T) => {
    setState({ open: true, mode: 'view', id, data: data ?? null });
  }, []);

  const close = useCallback(() => {
    setState(prev => ({ ...prev, open: false }));
  }, []);

  return {
    ...state,
    openCreate,
    openEdit,
    openView,
    close,
  };
}
