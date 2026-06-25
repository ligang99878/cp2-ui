;
import { PaneSplitCard } from '@pane/web-core';
import React from 'react';

import styles from './BomEditorLayout.module.css';
import { BomSaveBar } from './BomSaveBar';
import { StepOutline } from './StepOutline';

import { useBomEditorStore } from '@/stores/useBomEditorStore';


interface BomEditorLayoutProps {
  /** Whether the BOM is editable (DRAFT status) */
  editable: boolean;
  /** Content rendered in the right detail pane (active step's lines) */
  children: React.ReactNode;
}

const OUTLINE_WIDTH = 421; // 原 260，+35% → 351，+20% → 421

/**
 * BomEditorLayout — 双栏编辑器布局
 *
 * 左侧：StepOutline（步骤列表导航 + 增/删/排序）
 * 右侧：当前选中步骤的物料行编辑区（由 children 传入）
 * 底部：BomSaveBar（dirty 时浮出）
 */
export function BomEditorLayout({ editable, children }: BomEditorLayoutProps) {
  const steps = useBomEditorStore((s) => s.steps);
  const activeStepId = useBomEditorStore((s) => s.activeStepId);
  const setActiveStep = useBomEditorStore((s) => s.setActiveStep);
  const addStep = useBomEditorStore((s) => s.addStep);
  const deleteStep = useBomEditorStore((s) => s.deleteStep);
  const moveStep = useBomEditorStore((s) => s.moveStep);

  return (
    <PaneSplitCard
      navStyle={{ width: OUTLINE_WIDTH, minWidth: OUTLINE_WIDTH }}
      nav={(
        <StepOutline
          steps={steps}
          activeStepId={activeStepId}
          editable={editable}
          onSelect={setActiveStep}
          onAdd={addStep}
          onDelete={deleteStep}
          onMove={moveStep}
        />
      )}
      content={(
        <>
          <div className={styles.styled}>
            {children}
          </div>
          {editable && <BomSaveBar />}
        </>
      )}
    />
  );
}
