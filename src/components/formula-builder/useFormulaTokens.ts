import { useState, useCallback } from 'react';

import { parseInfixToTokens, normalizeLegacyFormula, buildFieldMap } from './formula-serializer';
import type { FormulaToken, FieldDef } from './types';

interface UseFormulaTokensReturn {
  tokens: FormulaToken[];
  cursorIndex: number;
  selectedIndex: number | null;
  insertToken: (token: FormulaToken) => void;
  removeAtCursor: () => void;
  removeToken: (index: number) => void;
  setCursor: (index: number) => void;
  selectToken: (index: number | null) => void;
  clear: () => void;
  loadFromInfix: (infix: string, fields: FieldDef[]) => void;
  setTokens: (tokens: FormulaToken[]) => void;
}

export function useFormulaTokens(): UseFormulaTokensReturn {
  const [tokens, setTokens] = useState<FormulaToken[]>([]);
  const [cursorIndex, setCursorIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const insertToken = useCallback((token: FormulaToken) => {
    setTokens((prev) => {
      const next = [...prev];
      next.splice(cursorIndex, 0, token);
      return next;
    });
    setCursorIndex((prev) => prev + 1);
    setSelectedIndex(null);
  }, [cursorIndex]);

  const removeAtCursor = useCallback(() => {
    if (cursorIndex <= 0) return;
    setTokens((prev) => {
      const next = [...prev];
      next.splice(cursorIndex - 1, 1);
      return next;
    });
    setCursorIndex((prev) => Math.max(0, prev - 1));
    setSelectedIndex(null);
  }, [cursorIndex]);

  const removeToken = useCallback((index: number) => {
    setTokens((prev) => prev.filter((_, i) => i !== index));
    setCursorIndex((prev) => (index < prev ? prev - 1 : prev));
    setSelectedIndex(null);
  }, []);

  const setCursor = useCallback((index: number) => {
    setCursorIndex(index);
    setSelectedIndex(null);
  }, []);

  const selectToken = useCallback((index: number | null) => {
    setSelectedIndex(index);
  }, []);

  const clear = useCallback(() => {
    setTokens([]);
    setCursorIndex(0);
    setSelectedIndex(null);
  }, []);

  const loadFromInfix = useCallback((infix: string, fields: FieldDef[]) => {
    const normalized = normalizeLegacyFormula(infix, fields);
    const fieldMap = buildFieldMap(fields);
    const parsed = parseInfixToTokens(normalized, fieldMap);
    setTokens(parsed);
    setCursorIndex(parsed.length);
    setSelectedIndex(null);
  }, []);

  return {
    tokens,
    cursorIndex,
    selectedIndex,
    insertToken,
    removeAtCursor,
    removeToken,
    setCursor,
    selectToken,
    clear,
    loadFromInfix,
    setTokens,
  };
}
