import { Tag, designTokens } from '@pane/web-core';
import React from 'react';

import type { BomStepView } from './bom-types';
import { getStepCompleteness, COMPLETENESS_META } from './bom-types';

// ── Props ────────────────────────────────────────────────────────

interface ProcessRouteToolbarProps {
  steps: BomStepView[];
  mode: 'template' | 'standard';
}

// ── Main Component ───────────────────────────────────────────────

/**
 * 工艺路线工具栏
 *
 * 显示工序总数和各步骤的配置完整性指示（彩色圆点），
 * 让用户一目了然哪些步骤还需要配置。
 */
export function ProcessRouteToolbar({ steps, mode }: ProcessRouteToolbarProps) {
  const completeCount = steps.filter(s => getStepCompleteness(s) === 'complete').length;
  const totalCount = steps.length;
  const allComplete = completeCount === totalCount && totalCount > 0;

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: designTokens.spacing03,
      padding: `${designTokens.spacing03}px ${designTokens.spacing05}px`,
      borderBottom: `1px solid ${designTokens.borderSubtle}`,
    }}>
      <span style={{ fontSize: designTokens.fontSizeBodyLg }}>
        🔧
      </span>
      <span style={{
        fontWeight: designTokens.fontWeightSemibold, fontSize: designTokens.fontSizeBody,
        color: designTokens.textPrimary,
      }}>
        工艺路线
      </span>
      {totalCount > 0 && (
        <Tag style={{
          margin: 0, fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightSemibold,
          border: 'none',
          color: designTokens.interactive,
          background: `${designTokens.interactive}14`,
        }}>
          {totalCount}
        </Tag>
      )}

      {/* 完整性摘要 */}
      {totalCount > 0 && (
        <span style={{
          fontSize: designTokens.fontSizeCaption,
          color: allComplete ? designTokens.supportSuccess : designTokens.textPlaceholder,
          marginLeft: designTokens.spacing02,
        }}>
          {allComplete ? '全部配置完整' : `${completeCount}/${totalCount} 已完整`}
        </span>
      )}

      {/* 步骤完整性圆点指示器 */}
      {totalCount > 0 && (
        <div style={{ display: 'flex', gap: designTokens.spacing01, marginLeft: 'auto', alignItems: 'center' }}>
          {steps.map((step, idx) => {
            const completeness = getStepCompleteness(step);
            const meta = COMPLETENESS_META[completeness];
            return (
              <span
                key={step.id ?? idx}
                title={`步骤${idx + 1}: ${step.overrideName || step.operationName || '未命名'} (${meta.label})`}
                style={{
                  width: 8, height: 8, borderRadius: '50%',
                  background: meta.color,
                }}
              />
            );
          })}
        </div>
      )}

      {/* 模式标签 */}
      <span style={{
        fontSize: designTokens.fontSizeCaption,
        padding: '1px 6px',
        borderRadius: designTokens.borderRadius,
        fontWeight: designTokens.fontWeightMedium,
        ...(mode === 'template'
          ? { background: `${designTokens.interactive}10`, color: designTokens.interactive }
          : { background: `${designTokens.supportSuccess}10`, color: designTokens.supportSuccess }),
      }}>
        {mode === 'template' ? '模板' : '标准'}
      </span>
    </div>
  );
}
