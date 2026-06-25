'use client';

import React, { useState, forwardRef, useImperativeHandle, useCallback } from 'react';
import type { ICellEditorParams, ICellRendererParams } from 'ag-grid-community';
import FileUploadInput from './FileUploadInput';
import type { UploadFileInfo } from './FileUploadInput';
import { PaperClipOutlined } from '@ant-design/icons';
import { designTokens } from '../../styles/design-tokens';

// ── 工具函数：JSON 字符串 ↔ UploadFileInfo[] ──

function parseFileValue(value: unknown): UploadFileInfo[] {
  if (!value) return [];
  if (Array.isArray(value)) return value as UploadFileInfo[];
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function serializeFileValue(files: UploadFileInfo[]): string {
  return files.length > 0 ? JSON.stringify(files) : '';
}

// ── FileUploadCellEditor ──

/**
 * AG Grid 自定义文件上传编辑器
 *
 * 配合 cellEditorPopup = true 在弹出层中渲染，
 * 内部包装现有 FileUploadInput 组件。
 */
const FileUploadCellEditor = forwardRef((props: ICellEditorParams, ref) => {
  const [files, setFiles] = useState<UploadFileInfo[]>(() => parseFileValue(props.value));

  useImperativeHandle(ref, () => ({
    getValue: () => serializeFileValue(files),
  }));

  const handleChange = useCallback((newFiles: UploadFileInfo[]) => {
    setFiles(newFiles);
  }, []);

  const editorParams = (props.colDef?.cellEditorParams ?? {}) as Record<string, unknown>;

  return (
    <div style={{ padding: 12, minWidth: 280, background: '#fff' }}>
      <FileUploadInput
        value={files}
        onChange={handleChange}
        uploadConfig={{
          uploadEndpoint: '/files/upload',
          accept: editorParams.accept as string | undefined,
          maxCount: editorParams.maxCount as number | undefined,
        }}
      />
    </div>
  );
});

FileUploadCellEditor.displayName = 'FileUploadCellEditor';

export default FileUploadCellEditor;

// ── fileUploadCellRenderer ──

/**
 * 文件上传列的非编辑态渲染函数（inline 函数模式，与项目现有 cellRenderer 一致）
 */
export function fileUploadCellRenderer(params: ICellRendererParams): React.ReactNode {
  const files = parseFileValue(params.value);

  if (files.length === 0) {
    return (
      <span style={{ color: designTokens.colorTextQuaternary, fontSize: designTokens.fontSizeGrid }}>
        点击上传
      </span>
    );
  }

  if (files.length <= 2) {
    return (
      <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: designTokens.fontSizeGrid }}>
        <PaperClipOutlined style={{ color: designTokens.colorTextQuaternary, flexShrink: 0 }} />
        {files.map((f) => f.name).join('、')}
      </span>
    );
  }

  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: designTokens.fontSizeGrid }}>
      <PaperClipOutlined style={{ color: designTokens.colorTextQuaternary, flexShrink: 0 }} />
      {files.length} 个文件
    </span>
  );
}
