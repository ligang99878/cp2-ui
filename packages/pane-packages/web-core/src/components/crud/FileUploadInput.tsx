'use client';

import React, { useMemo } from 'react';
import { Upload, Button, App } from 'antd';
import { UploadOutlined, DeleteOutlined, PaperClipOutlined } from '@ant-design/icons';
import type { UploadFile, UploadProps } from 'antd';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { designTokens } from '../../styles/design-tokens';

const DEFAULT_MAX_SIZE = 10 * 1024 * 1024; // 10MB
const DEFAULT_MAX_COUNT = 5;

export interface UploadFileInfo {
  url: string;
  name: string;
  size: number;
}

export interface FileUploadInputProps {
  value?: UploadFileInfo[];
  onChange?: (files: UploadFileInfo[]) => void;
  uploadConfig?: {
    accept?: string;
    maxSize?: number;
    maxCount?: number;
    uploadEndpoint?: string;
  };
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function FileUploadInput({
  value = [],
  onChange,
  uploadConfig,
}: FileUploadInputProps) {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const maxSize = uploadConfig?.maxSize ?? DEFAULT_MAX_SIZE;
  const maxCount = uploadConfig?.maxCount ?? DEFAULT_MAX_COUNT;
  const accept = uploadConfig?.accept;
  const uploadEndpoint = uploadConfig?.uploadEndpoint ?? '/upload';

  // Convert our UploadFileInfo[] to antd UploadFile[] for display
  const fileList: UploadFile[] = useMemo(
    () =>
      value.map((f, idx) => ({
        uid: `existing-${idx}`,
        name: f.name,
        size: f.size,
        status: 'done' as const,
        url: f.url,
      })),
    [value],
  );

  const handleRemove = (file: UploadFile) => {
    const idx = fileList.findIndex((f) => f.uid === file.uid);
    if (idx >= 0 && onChange) {
      const next = [...value];
      next.splice(idx, 1);
      onChange(next);
    }
  };

  const beforeUpload: UploadProps['beforeUpload'] = (file) => {
    // Check file size
    if (file.size > maxSize) {
      message.error(`${file.name} 超过大小限制（最大 ${formatFileSize(maxSize)}）`);
      return Upload.LIST_IGNORE;
    }
    // Check max count
    if (value.length >= maxCount) {
      message.error(`最多上传 ${maxCount} 个文件`);
      return Upload.LIST_IGNORE;
    }
    return true;
  };

  const customRequest: UploadProps['customRequest'] = async (options) => {
    const { file, onSuccess, onError, onProgress } = options;
    const formData = new FormData();
    formData.append('file', file as File);

    try {
      onProgress?.({ percent: 30 });
      const res = await apiClient.post(uploadEndpoint, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => {
          if (e.total) {
            onProgress?.({ percent: Math.round((e.loaded / e.total) * 100) });
          }
        },
      });
      onProgress?.({ percent: 100 });

      const fileInfo: UploadFileInfo = res.data?.data ?? res.data;
      if (onChange) {
        onChange([...value, fileInfo]);
      }
      onSuccess?.(fileInfo);
    } catch (err) {
      message.error(`${(file as File).name} 上传失败`);
      onError?.(err as Error);
    }
  };

  return (
    <div>
      <Upload
        fileList={fileList}
        beforeUpload={beforeUpload}
        customRequest={customRequest}
        onRemove={handleRemove}
        accept={accept}
        maxCount={maxCount}
        showUploadList={false}
      >
        {value.length < maxCount && (
          <Button icon={<UploadOutlined />}>点击上传</Button>
        )}
      </Upload>
      {value.length > 0 && (
        <div style={{ marginTop: designTokens.spacingSm }}>
          {value.map((f, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '4px 0',
                fontSize: designTokens.fontSizeGrid,
                color: designTokens.colorTextQuinary,
              }}
            >
              <PaperClipOutlined style={{ color: designTokens.colorTextQuaternary }} />
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {f.url ? (
                  <a href={f.url} target="_blank" rel="noopener noreferrer" style={{ color: designTokens.colorPrimary }}>
                    {f.name}
                  </a>
                ) : (
                  f.name
                )}
              </span>
              <span style={{ color: designTokens.colorTextQuaternary, fontSize: designTokens.fontSizeSm, flexShrink: 0 }}>
                {formatFileSize(f.size)}
              </span>
              <DeleteOutlined
                style={{ color: designTokens.colorTextQuaternary, cursor: 'pointer', flexShrink: 0 }}
                onClick={() => handleRemove({ uid: `existing-${idx}` } as UploadFile)}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
