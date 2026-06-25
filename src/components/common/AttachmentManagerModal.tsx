/**
 * AttachmentManagerModal - 附件弹窗（双模式）
 *
 * - mode='edit'（默认）：附件管理，支持上传/删除，用于新建订单、入账、退款
 * - mode='readonly'：附件列表，只读预览/下载，用于订单列表查看
 *
 * 原属 @pane/web-core，因上游 antd v6 迁移被移除，
 * 迁移至 OMS 项目本地以保持功能可用。
 */

import {
  PaperClipOutlined, DeleteOutlined, UploadOutlined,
  FileImageOutlined, FilePdfOutlined, FileExcelOutlined,
  FileOutlined, EyeOutlined, DownloadOutlined, LoadingOutlined,
} from '@ant-design/icons';
import { Spin, Modal } from '@pane/web-core';
import { Button } from 'antd';
import React, { useRef } from 'react';

import {
  type AttachmentInfo,
  getFileCategory, isPreviewable, triggerDownload,
} from '../../utils/file-preview';

import styles from './AttachmentManagerModal.module.css';
import { designTokens } from '@pane/web-core';




// ── 类型定义 ──────────────────────────────────────────────────────

export interface AttachmentItem {
  uid: string;
  name: string;
  size?: number;
  url?: string;
  file?: File;
  fileId?: string;
  uploading?: boolean;
}

interface BaseProps {
  open: boolean;
  onClose: () => void;
  /** 是否显示文件大小，默认 false */
  showSize?: boolean;
  /** Modal 宽度，默认 480 */
  width?: number;
}

/** 编辑模式 props — 与原接口完全一致，mode 可选默认 'edit' */
interface EditModeProps extends BaseProps {
  mode?: 'edit';
  /** Modal 标题，默认 "附件管理" */
  title?: string;
  attachments: AttachmentItem[];
  onAdd: (files: FileList) => void;
  onRemove: (uid: string) => void;
  /** 点击文件名时的预览回调，不传则文件名不可点击 */
  onPreview?: (item: AttachmentItem) => void;
  /** file input accept 属性 */
  accept?: string;
  /** 是否允许多选，默认 true */
  multiple?: boolean;
}

/** 只读模式 props — 用于查看附件列表 */
interface ReadonlyModeProps extends BaseProps {
  mode: 'readonly';
  /** Modal 标题，默认 "附件列表" */
  title?: string;
  items: AttachmentInfo[];
  /** 点击预览/下载时的回调，不传则使用内置默认行为 */
  onItemAction?: (item: AttachmentInfo) => void;
}

export type AttachmentManagerModalProps = EditModeProps | ReadonlyModeProps;

// ── 工具函数 ──────────────────────────────────────────────────────

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** 根据文件分类返回对应图标组件 */
function getFileIcon(filename: string) {
  const cat = getFileCategory(filename);
  if (cat === 'image') return FileImageOutlined;
  if (cat === 'pdf') return FilePdfOutlined;
  if (cat === 'office') return FileExcelOutlined;
  return FileOutlined;
}

/** readonly 模式的默认点击行为 */
function defaultItemAction(item: AttachmentInfo): void {
  if (isPreviewable(item.name)) {
    window.open(item.url, '_blank');
  } else {
    triggerDownload(item.url, item.name);
  }
}

// ── 组件 ──────────────────────────────────────────────────────────

export default function AttachmentManagerModal(props: AttachmentManagerModalProps) {
  const isReadonly = props.mode === 'readonly';
  const fileInputRef = useRef<HTMLInputElement>(null);

  const modalTitle = props.title ?? (isReadonly ? '附件列表' : '附件管理');

  return (
    <Modal
      title={modalTitle}
      open={props.open}
      onCancel={props.onClose}
      footer={null}
      width={props.width ?? 480}
      destroyOnHidden
    >
      <div>
        {isReadonly ? (
          // ── 只读模式 ──────────────────────────────────────
          <ReadonlyContent
            items={props.items}
            showSize={props.showSize}
            onItemAction={props.onItemAction ?? defaultItemAction}
            onClose={props.onClose}
          />
        ) : (
          // ── 编辑模式 ──────────────────────────────────────
          <EditContent
            attachments={props.attachments}
            showSize={props.showSize}
            onPreview={props.onPreview}
            onRemove={props.onRemove}
            onAdd={props.onAdd}
            onClose={props.onClose}
            accept={props.accept}
            multiple={props.multiple}
            fileInputRef={fileInputRef}
          />
        )}
      </div>
    </Modal>
  );
}

// ── 编辑模式内容（保持原逻辑不变） ────────────────────────────────

function EditContent({
  attachments,
  showSize = false,
  onPreview,
  onRemove,
  onAdd,
  onClose,
  accept,
  multiple = true,
  fileInputRef,
}: {
  attachments: AttachmentItem[];
  showSize?: boolean;
  onPreview?: (item: AttachmentItem) => void;
  onRemove: (uid: string) => void;
  onAdd: (files: FileList) => void;
  onClose: () => void;
  accept?: string;
  multiple?: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}) {
  return (
    <>
      {attachments.length === 0 ? (
        <div className={styles.padded}>
          暂无附件
        </div>
      ) : (
        <div className={styles.mb12}>
          {attachments.map((att) => (
            <div
              key={att.uid}
              className={styles.flexCenter}
            >
              <span className={styles.flexAlign}>
                {att.uploading ? (
                  <Spin size="small" indicator={<LoadingOutlined spin />} />
                ) : (
                  <PaperClipOutlined className={styles.colored} />
                )}
                {onPreview && !att.uploading ? (
                  <a
                    title={att.name}
                    className={styles.styled}
                    onClick={() => onPreview(att)}
                  >
                    {att.name}
                  </a>
                ) : (
                  <span
                    title={att.name}
                    style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      fontSize: designTokens.fontSizeBody,
                      color: att.uploading ? designTokens.textPlaceholder : undefined,
                    }}
                  >
                    {att.name}
                    {att.uploading && ' (上传中...)'}
                  </span>
                )}
                {showSize && att.size != null && (
                  <span className={styles.colored2}>
                    {formatFileSize(att.size)}
                  </span>
                )}
              </span>
              <Button
                type="link"
                size="small"
                danger
                icon={<DeleteOutlined />}
                disabled={att.uploading}
                onClick={() => onRemove(att.uid)}
              />
            </div>
          ))}
        </div>
      )}
      <div className={styles.flexCenter2}>
        <Button
          icon={<UploadOutlined />}
          onClick={() => fileInputRef.current?.click()}
        >
          上传附件
        </Button>
        <Button type="primary" onClick={onClose}>关闭</Button>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        multiple={multiple}
        accept={accept}
        className={styles.hidden}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onAdd(e.target.files);
          }
          if (e.target) e.target.value = '';
        }}
      />
    </>
  );
}

// ── 只读模式内容 ──────────────────────────────────────────────────

function ReadonlyContent({
  items,
  showSize = false,
  onItemAction,
  onClose,
}: {
  items: AttachmentInfo[];
  showSize?: boolean;
  onItemAction: (item: AttachmentInfo) => void;
  onClose: () => void;
}) {
  return (
    <>
      {items.length === 0 ? (
        <div className={styles.padded}>
          暂无附件
        </div>
      ) : (
        <div className={styles.mb12}>
          {items.map((att, idx) => {
            const IconComp = getFileIcon(att.name);
            const canPreview = isPreviewable(att.name);
            return (
              <div
                key={att.url || idx}
                className={styles.flexCenter3}
              >
                <span className={styles.flexAlign2}>
                  <IconComp className={styles.colored3} />
                  <span
                    title={att.name}
                    className={styles.styled}
                  >
                    {att.name}
                  </span>
                  {showSize && att.size != null && (
                    <span className={styles.colored2}>
                      {formatFileSize(att.size)}
                    </span>
                  )}
                </span>
                <Button
                  type="link"
                  size="small"
                  icon={canPreview ? <EyeOutlined /> : <DownloadOutlined />}
                  onClick={() => onItemAction(att)}
                >
                  {canPreview ? '预览' : '下载'}
                </Button>
              </div>
            );
          })}
        </div>
      )}
      <div className={styles.flexJustify}>
        <Button type="primary" onClick={onClose}>关闭</Button>
      </div>
    </>
  );
}
