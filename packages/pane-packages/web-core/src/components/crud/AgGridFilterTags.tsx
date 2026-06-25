'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

import { Tag } from 'antd';

import type { ColumnFilterTag } from './ag-grid-filter-utils';
import styles from './AgGridFilterTags.module.css';

const DEFAULT_MAX_ROWS = 3;
const DEFAULT_ROW_HEIGHT = 26;

export interface AgGridFilterTagsProps {
  tags: ColumnFilterTag[];
  onRemove?: (tag: ColumnFilterTag) => void;
  onClearAll?: () => void;
  maxRows?: number;
  className?: string;
}

export default function AgGridFilterTags({
  tags,
  onRemove,
  onClearAll,
  maxRows = DEFAULT_MAX_ROWS,
  className,
}: AgGridFilterTagsProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [hasOverflow, setHasOverflow] = useState(false);
  const [canScrollBack, setCanScrollBack] = useState(false);
  const [canScrollForward, setCanScrollForward] = useState(false);

  const updateScrollState = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const nextHasOverflow = viewport.scrollHeight > viewport.clientHeight + 1;
    setHasOverflow(nextHasOverflow);
    setCanScrollBack(viewport.scrollTop > 0);
    setCanScrollForward(viewport.scrollTop + viewport.clientHeight < viewport.scrollHeight - 1);
  }, []);

  useEffect(() => {
    updateScrollState();
    const viewport = viewportRef.current;
    if (!viewport || typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver(updateScrollState);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [tags, updateScrollState]);

  const scrollByRow = useCallback((direction: 'back' | 'forward') => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const top = direction === 'back' ? -DEFAULT_ROW_HEIGHT : DEFAULT_ROW_HEIGHT;
    viewport.scrollBy({ top, behavior: 'smooth' });
    window.setTimeout(updateScrollState, 120);
  }, [updateScrollState]);

  if (tags.length === 0) return null;

  const maxHeight = Math.max(1, maxRows) * DEFAULT_ROW_HEIGHT;
  const rootClassName = className ? `${styles.root} ${className}` : styles.root;

  return (
    <div className={rootClassName} data-ag-grid-filter-tags="true">
      {hasOverflow && (
        <button
          type="button"
          className={styles.navButton}
          disabled={!canScrollBack}
          onClick={() => scrollByRow('back')}
          aria-label="向上翻一行查询条件"
        >
          {'<'}
        </button>
      )}
      <div
        ref={viewportRef}
        className={styles.viewport}
        style={{ maxHeight }}
        onScroll={updateScrollState}
      >
        <div className={styles.tagFlow}>
          {tags.map((tag) => (
            <Tag
              key={tag.id ?? tag.fieldName}
              closable={!!onRemove}
              color="blue"
              className={styles.filterTag}
              onClose={(event) => {
                event.preventDefault();
                onRemove?.(tag);
              }}
            >
              {tag.description}
            </Tag>
          ))}
          {tags.length >= 2 && onClearAll && (
            <Tag color="red" className={styles.clearAllTag} onClick={onClearAll}>
              清除全部
            </Tag>
          )}
        </div>
      </div>
      {hasOverflow && (
        <button
          type="button"
          className={styles.navButton}
          disabled={!canScrollForward}
          onClick={() => scrollByRow('forward')}
          aria-label="向下翻一行查询条件"
        >
          {'>'}
        </button>
      )}
    </div>
  );
}
