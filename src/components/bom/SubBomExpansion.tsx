import { PartitionOutlined } from '@ant-design/icons';
import { Spin, designTokens } from '@pane/web-core';
import { Button } from 'antd';
import React, { useState } from 'react';


import styles from './SubBomExpansion.module.css';
import type { BomStepView } from './bom-types';

import { useBomDetailQuery } from '@/hooks/useBomQueries';

// ── Props ────────────────────────────────────────────────────────

interface SubBomExpansionProps {
  subBomId: string;
  /** 递归深度限制（防止过深嵌套） */
  maxDepth?: number;
}

// ── Main Component ───────────────────────────────────────────────

/**
 * 子BOM递归展开组件
 *
 * 当物料行标记为制造件（isMfgItem=true）且引用了子BOM模板时，
 * 允许用户按需展开查看子BOM的工艺路线结构。
 *
 * 使用懒加载模式：点击展开时才请求子BOM数据。
 */
export function SubBomExpansion({ subBomId, maxDepth = 3 }: SubBomExpansionProps) {
  const [expanded, setExpanded] = useState(false);

  const { data, isLoading, error } = useBomDetailQuery(subBomId, { enabled: expanded });

  const subBom = data as { code?: string; displayName?: string; steps?: BomStepView[] } | undefined;

  if (!expanded) {
    return (
      <Button
        size="small"
        type="text"
        icon={<PartitionOutlined />}
        onClick={() => setExpanded(true)}
        style={{
          fontSize: designTokens.fontSizeCaption,
          color: designTokens.interactive,
        }}
      >
        展开子BOM工艺路线
      </Button>
    );
  }

  if (isLoading) {
    return (
      <div style={{
        padding: `${designTokens.spacing03}px 0`,
        display: 'flex', alignItems: 'center', gap: designTokens.spacing03,
      }}>
        <Spin size="small" />
        <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder }}>
          加载子BOM...
        </span>
      </div>
    );
  }

  if (error || !subBom) {
    return (
      <div style={{
        fontSize: designTokens.fontSizeCaption, color: designTokens.supportError,
        padding: `${designTokens.spacing02}px 0`,
      }}>
        加载子BOM失败
      </div>
    );
  }

  const steps = subBom.steps ?? [];

  return (
    <div style={{
      marginTop: designTokens.spacing02,
      padding: `${designTokens.spacing03}px ${designTokens.spacing04}px`,
      borderLeft: `2px solid ${designTokens.supportInfo}`,
      background: `${designTokens.supportInfo}04`,
      borderRadius: designTokens.borderRadius,
    }}>
      {/* 子BOM标题 */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: designTokens.spacing03,
        marginBottom: designTokens.spacing03,
      }}>
        <PartitionOutlined style={{ color: designTokens.supportInfo, fontSize: designTokens.fontSizeBody }} />
        <span style={{ fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightSemibold, color: designTokens.textPrimary }}>
          {subBom.displayName || subBom.code || '子BOM'}
        </span>
        <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder }}>
          {steps.length}道工序
        </span>
        <Button
          size="small"
          type="text"
          onClick={() => setExpanded(false)}
          style={{ marginLeft: 'auto', fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder }}
        >
          收起
        </Button>
      </div>

      {/* 子BOM简化工序列表 */}
      {steps.length === 0 ? (
        <div style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder }}>
          暂无工序步骤
        </div>
      ) : (
        <div className={styles.flexCol}>
          {steps.map((step, idx) => (
            <SubBomStepRow key={step.id ?? idx} step={step} index={idx} isLast={idx === steps.length - 1} maxDepth={maxDepth} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── SubBomStepRow ────────────────────────────────────────────────

function SubBomStepRow({
  step,
  index,
  isLast,
  maxDepth,
}: {
  step: BomStepView;
  index: number;
  isLast: boolean;
  maxDepth: number;
}) {
  const configured = !!(step.operationId || step.operationTypeCode);
  const label = step.overrideName || step.operationName || step.operationTypeName || `步骤 ${step.stepNo}`;

  return (
    <div className={styles.flexAlign}>
      {/* Mini timeline */}
      <div className={styles.flexCol2}>
        <div style={{ width: 1, height: 4, background: index === 0 ? 'transparent' : designTokens.borderSubtle }} />
        <div style={{
          width: 14, height: 14, borderRadius: '50%',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: configured ? designTokens.supportInfo : designTokens.borderSubtle,
          color: configured ? designTokens.background : designTokens.textPlaceholder,
          fontSize: designTokens.fontSizeCaption, fontWeight: 700,
        }}>
          {index + 1}
        </div>
        <div style={{
          width: 1, flex: 1, minHeight: 4,
          background: isLast ? 'transparent' : designTokens.borderSubtle,
        }} />
      </div>

      {/* Content */}
      <div style={{
        flex: 1, display: 'flex', flexDirection: 'column', gap: designTokens.spacing01,
        padding: `2px ${designTokens.spacing02}px`,
        minWidth: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing02 }}>
          <span style={{
            fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightMedium,
            color: configured ? designTokens.textPrimary : designTokens.textPlaceholder,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {configured ? label : '未配置'}
          </span>
          <span style={{
            fontSize: designTokens.fontSizeCaption, padding: '0 3px',
            background: step.required ? `${designTokens.interactive}14` : `${designTokens.borderSubtle}40`,
            color: step.required ? designTokens.interactive : designTokens.textPlaceholder,
            borderRadius: designTokens.borderRadius, fontWeight: designTokens.fontWeightMedium,
          }}>
            {step.required ? '必经' : '可跳'}
          </span>
          {step.lines.length > 0 && (
            <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder }}>
              {step.lines.length}料
            </span>
          )}
        </div>

        {/* 物料摘要 */}
        {step.lines.length > 0 && (
          <div style={{
            display: 'flex', gap: designTokens.spacing02, flexWrap: 'wrap',
            paddingLeft: designTokens.spacing02,
          }}>
            {step.lines.slice(0, 4).map((line, li) => (
              <span key={li} style={{
                fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder,
                padding: '0 3px', background: `${designTokens.borderSubtle}40`,
                borderRadius: designTokens.borderRadius,
              }}>
                {line.position || `#${li + 1}`}
              </span>
            ))}
            {step.lines.length > 4 && (
              <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textPlaceholder }}>
                +{step.lines.length - 4}
              </span>
            )}
          </div>
        )}

        {/* 递归子BOM展开（深度限制） */}
        {maxDepth > 1 && step.lines.filter(l => l.isMfgItem && l.subBomTemplateId).map((line, li) => (
          <SubBomExpansion key={li} subBomId={line.subBomTemplateId!} maxDepth={maxDepth - 1} />
        ))}
      </div>
    </div>
  );
}
