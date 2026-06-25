'use client';

import { PaperClipOutlined } from '@ant-design/icons';
import { AgGridCrudPage, type AgCrudAction, designTokens, CapsuleTabs, PaneCard } from '@pane/web-core';
import { PARTNER_LEDGER_META } from '@pane-pane-order/shared';
import type { ICellRendererParams } from '@pane/web-core';

import dayjs from 'dayjs';
import React, { useState, useCallback, useMemo } from 'react';

import styles from './PartnerLedgersPage.module.css';
import { PartnerLedgerDownloadModal } from './modals/PartnerLedgerDownloadModal';

import AttachmentManagerModal from '@/components/common/AttachmentManagerModal';
import {
  type AttachmentInfo,
  parseAttachments,
  classifyAttachments,
  isImageFile,
  isPreviewable,
  triggerDownload
} from '@/utils/file-preview';

// Ledger row type
type LedgerRow = { id?: string | number } & Record<string, unknown>;

/** 根据流水类型渲染金额：匹配时显示带颜色的金额，不匹配时显示空 */
function amountByLedgerTypeCellRenderer(targetType: string): React.FC<ICellRendererParams> {
  const Renderer = (params: ICellRendererParams) => {
    if (!params.data || params.data.ledger_type !== targetType) return null;
    const n = Number(params.data.amount);
    const color = n >= 0 ? designTokens.supportSuccess : designTokens.supportError;
    return <span style={{ color, fontWeight: designTokens.fontWeightMedium }}>{n.toFixed(2)}</span>;
  };
  Renderer.displayName = `AmountByLedgerType_${targetType}`;
  return Renderer;
}

export default function PartnerLedgersPage() {
  const [selectedRows, setSelectedRows] = useState<LedgerRow[]>([]);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);

  const [attachmentListState, setAttachmentListState] = useState<{
    open: boolean;
    items: AttachmentInfo[];
  }>({ open: false, items: [] });

  const handleAttachmentClick = useCallback((items: AttachmentInfo[]) => {
    const result = classifyAttachments(items);
    switch (result.type) {
      case 'all-images':
        window.open(result.items[0]?.url, '_blank');
        break;
      case 'single': {
        const item = result.item;
        if (isImageFile(item.name)) {
          window.open(item.url, '_blank');
        } else if (isPreviewable(item.name)) {
          window.open(item.url, '_blank');
        } else {
          triggerDownload(item.url, item.name);
        }
        break;
      }
      case 'mixed':
        setAttachmentListState({ open: true, items: result.items });
        break;
    }
  }, []);

  const columnOverrides = useMemo(
    () => ({
      operatedAt: {
        cellRenderer: (params: ICellRendererParams) => {
          if (!params.value) return '-';
          return dayjs(params.value as string).format('YYYY/MM/DD HH:mm:ss');
        }
      },
      contractAmount: {
        cellRenderer: amountByLedgerTypeCellRenderer('CONTRACT')
      },
      depositAmount: {
        cellRenderer: amountByLedgerTypeCellRenderer('DEPOSIT')
      },
      progressAmount: {
        cellRenderer: amountByLedgerTypeCellRenderer('PROGRESS')
      },
      collectionAmount: {
        cellRenderer: amountByLedgerTypeCellRenderer('COLLECTION')
      },
      attachments: {
        cellRenderer: (params: ICellRendererParams) => {
          const items = parseAttachments(params.value);
          if (items.length === 0) return '-';
          return (
            <a
              className={styles.attachmentLink}
              onClick={(e) => {
                e.stopPropagation();
                handleAttachmentClick(items);
              }}
            >
              <PaperClipOutlined /> {items.length}
            </a>
          );
        }
      },
      businessDate: {
        cellRenderer: (params: ICellRendererParams) => {
          if (!params.value) return '-';
          return dayjs(params.value as string).format('YYYY/MM/DD HH:mm:ss');
        }
      },
    }),
    [handleAttachmentClick]
  );

  const actions: AgCrudAction[] = useMemo(
    () => [
      {
        key: 'download',
        label: '下载',
        scope: 'toolbar' as const,
        onClick: () => setDownloadModalOpen(true)
      }
    ],
    []
  );

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '往来台账',
          children: (
            <>
              <PaneCard className="panel-content">
                <AgGridCrudPage
                  meta={PARTNER_LEDGER_META}
                  columnOverrides={columnOverrides}
                  actions={actions}
                  showRowIndex
                  onSelectionChange={setSelectedRows}
                />
              </PaneCard>
              <PartnerLedgerDownloadModal
                open={downloadModalOpen}
                selectedRows={selectedRows}
                onClose={() => setDownloadModalOpen(false)}
              />

              {/* 混合附件列表 Modal */}
              <AttachmentManagerModal
                mode='readonly'
                open={attachmentListState.open}
                onClose={() => setAttachmentListState({ open: false, items: [] })}
                items={attachmentListState.items}
                onItemAction={(att) => {
                  if (isImageFile(att.name)) {
                    window.open(att.url, '_blank');
                  } else if (isPreviewable(att.name)) {
                    window.open(att.url, '_blank');
                  } else {
                    triggerDownload(att.url, att.name);
                  }
                }}
              />
            </>
          )
        }
      ]}
    />
  );
}
