import React, { useRef, useEffect } from 'react';

import { FormulaTokenChip } from './FormulaTokenChip';
import styles from './FormulaTokenEditor.module.css';
import type { FormulaToken } from './types';
import { designTokens } from '@pane/web-core';

interface Props {
  tokens: FormulaToken[];
  cursorIndex: number;
  selectedIndex: number | null;
  onCursorChange: (index: number) => void;
  onSelect: (index: number | null) => void;
  onDelete: () => void;
}

export function FormulaTokenEditor({
  tokens,
  cursorIndex,
  selectedIndex,
  onCursorChange,
  onSelect,
  onDelete,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  // 键盘事件
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onCursorChange(Math.max(0, cursorIndex - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onCursorChange(Math.min(tokens.length, cursorIndex + 1));
      } else if (
        e.key === 'Backspace' ||
        (e.key === 'Delete' && selectedIndex !== null)
      ) {
        e.preventDefault();
        onDelete();
      }
    };
    el.addEventListener('keydown', handler);
    return () => el.removeEventListener('keydown', handler);
  }, [cursorIndex, tokens.length, selectedIndex, onCursorChange, onDelete]);

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      style={{
        minHeight: 60,
        padding: '8px 12px',
        border: '1px solid designTokens.borderDefault',
        borderRadius: 0,
        background: designTokens.background,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 0,
        cursor: 'text',
        outline: 'none',
      }}
      onClick={(e) => {
        // 点击空白区域 → 光标移到末尾
        if (e.target === containerRef.current) {
          onCursorChange(tokens.length);
          onSelect(null);
        }
        containerRef.current?.focus();
      }}
    >
      {tokens.length === 0 && (
        <span style={{ color: designTokens.textPlaceholder, fontSize: designTokens.fontSizeBody, userSelect: 'none' }}>
          点击左侧字段或下方运算符构建公式...
        </span>
      )}

      {tokens.map((token, idx) => (
        <React.Fragment key={idx}>
          {/* 光标指示器 */}
          {idx === cursorIndex && (
            <span style={{
              width: 2,
              height: 20,
              background: designTokens.interactive,
              borderRadius: 0,
              margin: '0 1px',
              animation: 'blink 1s step-end infinite',
            }} />
          )}
          {/* Token 块间的点击区域 */}
          <span
            className={styles.styled}
            onClick={(e) => { e.stopPropagation(); onCursorChange(idx); onSelect(null); }}
          />
          <FormulaTokenChip
            token={token}
            selected={selectedIndex === idx}
            onClick={() => {
              onSelect(selectedIndex === idx ? null : idx);
              onCursorChange(idx + 1);
            }}
          />
        </React.Fragment>
      ))}

      {/* 末尾光标 */}
      {cursorIndex === tokens.length && tokens.length > 0 && (
        <span style={{
          width: 2,
          height: 20,
          background: designTokens.interactive,
          borderRadius: 0,
          marginLeft: designTokens.spacing01,
          animation: 'blink 1s step-end infinite',
        }} />
      )}

      <style>{`@keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }`}</style>
    </div>
  );
}
