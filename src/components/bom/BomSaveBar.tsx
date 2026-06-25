import { SaveOutlined, UndoOutlined, RedoOutlined } from '@ant-design/icons';

import { Button, App } from 'antd';
import React from 'react';

import styles from './BomSaveBar.module.css';

import { useBomEditorStore } from '@/stores/useBomEditorStore';
import { designTokens } from '@pane/web-core';

/**
 * BomSaveBar — 浮动保存栏
 *
 * 当编辑器有未保存变更时显示在底部，提供：
 * - 保存按钮（调用 store.save()）
 * - 撤销/重做按钮
 * - 脏状态指示
 */
export function BomSaveBar() {
  const { message } = App.useApp();
  const isDirty = useBomEditorStore((s) => s.isDirty());
  const canUndo = useBomEditorStore((s) => s.canUndo());
  const canRedo = useBomEditorStore((s) => s.canRedo());
  const saving = useBomEditorStore((s) => s.saving);
  const saveError = useBomEditorStore((s) => s.saveError);
  const undo = useBomEditorStore((s) => s.undo);
  const redo = useBomEditorStore((s) => s.redo);
  const save = useBomEditorStore((s) => s.save);

  const handleSave = React.useCallback(async () => {
    try {
      await save();
      message.success('保存成功');
    } catch {
      // Error is already set in store
    }
  }, [save, message]);

  // Keyboard shortcut: Ctrl+Z / Ctrl+Shift+Z / Ctrl+S
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (isDirty && !saving) {
          handleSave();
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        if (canUndo) undo();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && e.shiftKey) {
        e.preventDefault();
        if (canRedo) redo();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isDirty, saving, canUndo, canRedo, handleSave, undo, redo]);

  if (!isDirty && !saveError) return null;

  return (
    <div style={{
      position: 'sticky',
      bottom: 0,
      left: 0,
      right: 0,
      zIndex: 100,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '8px 16px',
      background: 'var(--background)',
      borderTop: `1px solid ${designTokens.borderSubtle}`,
      boxShadow: designTokens.shadowFloat, // TODO: 底部阴影无精确 Token 匹配
    }}>
      <div className={styles.flexAlign}>
        <Button
          size="small"
          icon={<UndoOutlined />}
          disabled={!canUndo}
          onClick={undo}
          title="撤销 (Ctrl+Z)"
        />
        <Button
          size="small"
          icon={<RedoOutlined />}
          disabled={!canRedo}
          onClick={redo}
          title="重做 (Ctrl+Shift+Z)"
        />
        {saveError && (
          <span className={styles.colored}>
            {saveError}
          </span>
        )}
      </div>

      <div className={styles.flexAlign}>
        {isDirty && (
          <span className={styles.colored2}>
            有未保存的变更
          </span>
        )}
        <Button
          type="primary"
          size="small"
          icon={<SaveOutlined />}
          loading={saving}
          disabled={!isDirty}
          onClick={handleSave}
        >
          保存
        </Button>
      </div>
    </div>
  );
}
