'use client';

import React, { useRef } from 'react';
import { Button } from 'antd';
import { PaperClipOutlined, DeleteOutlined, UploadOutlined } from '@ant-design/icons';
import { Modal } from 'antd';
import { designTokens } from '../../styles/design-tokens';

// ── 类型定义 ──────────────────────────────────────────────────────

export interface AttachmentItem {
  uid: string;
  name: string;
  size?: number;
  url?: string;
  file?: File;
}

export interface AttachmentManagerModalProps {
  open: boolean;
  onClose: () => void;
  attachments: AttachmentItem[];
  onAdd: (files: FileList) => void;
  onRemove: (uid: string) => void;
  /** 点击文件名时的预览回调，不传则文件名不可点击 */
  onPreview?: (item: AttachmentItem) => void;
  /** 是否显示文件大小，默认 false */
  showSize?: boolean;
  /** file input accept 属性 */
  accept?: string;
  /** 是否允许多选，默认 true */
  multiple?: boolean;
  /** Modal 标题，默认 "附件管理" */
  title?: string;
}

// ── 工具函数 ──────────────────────────────────────────────────────

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ── 组件 ──────────────────────────────────────────────────────────

export default function AttachmentManagerModal({
  open,
  onClose,
  attachments,
  onAdd,
  onRemove,
  onPreview,
  showSize = false,
  accept,
  multiple = true,
  title = '附件管理',
}: AttachmentManagerModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <Modal
      title={title}
      open={open}
      onCancel={onClose}
      footer={null}
      width={480}
      destroyOnHidden
    >
      <div>
        {attachments.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '16px 24px', color: 'rgba(0,0,0,0.45)' }}>
            暂无附件
          </div>
        ) : (
          <div style={{ marginBottom: designTokens.spacing03 }}>
            {attachments.map((att) => (
              <div
                key={att.uid}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '6px 0',
                  borderBottom: '1px solid #f0f0f0',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, overflow: 'hidden' }}>
                  <PaperClipOutlined style={{ color: '#999', flexShrink: 0 }} />
                  {onPreview ? (
                    <a
                      title={att.name}
                      style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13 }}
                      onClick={() => onPreview(att)}
                    >
                      {att.name}
                    </a>
                  ) : (
                    <span
                      title={att.name}
                      style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13 }}
                    >
                      {att.name}
                    </span>
                  )}
                  {showSize && att.size != null && (
                    <span style={{ color: '#999', fontSize: 12, flexShrink: 0 }}>
                      {formatFileSize(att.size)}
                    </span>
                  )}
                </span>
                <Button
                  type="link"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => onRemove(att.uid)}
                />
              </div>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Button
            icon={<UploadOutlined />}
            onClick={() => fileInputRef.current?.click()}
          >
            上传附件
          </Button>
          <Button onClick={onClose}>关闭</Button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          multiple={multiple}
          accept={accept}
          style={{ display: 'none' }}
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onAdd(e.target.files);
            }
            if (e.target) e.target.value = '';
          }}
        />
      </div>
    </Modal>
  );
}
