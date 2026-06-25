import {
  PartitionOutlined, ExperimentOutlined, AppstoreOutlined,
  RightOutlined, DownOutlined,
} from '@ant-design/icons';
import { Tag, designTokens } from '@pane/web-core';
import { Tooltip, Empty, Button } from 'antd';
import React, { useState } from 'react';

import styles from './BomTreeView.module.css';
import type { OperationConfigItem, OperationDetailItem } from './bom-types';


// ═══════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════

/** BOM树节点（物料位） */
export interface BomTreeNode {
  /** 物料位名称 */
  position: string;
  /** 物料编码（标准BOM已选定） */
  materialCode?: string | null;
  /** 物料名称 */
  materialName?: string | null;
  /** 节点类型（物料为主线——工序不独立为节点，内嵌于物料位） */
  nodeType: 'finished' | 'semi-finished' | 'raw-material';
  /** 是否必选 */
  required: boolean;
  /** 工序链（模板或标准） */
  operations: Array<{
    code: string;
    name: string;
    mandatory: boolean;
    selected?: boolean;
    processOptions?: string[];
    paramCount?: number;
  }>;
  /** 算料公式 */
  formula?: string | null;
  /** 用量 */
  quantity?: number;
  /** 子节点（半成品展开后的子BOM） */
  children?: BomTreeNode[];
}

interface Props {
  /** 树根节点列表 */
  nodes: BomTreeNode[];
  /** 产品名称 */
  productName?: string;
  /** 点击节点回调 */
  onNodeClick?: (node: BomTreeNode) => void;
}

// ═══════════════════════════════════════════════════════════════════
// Style constants
// ═══════════════════════════════════════════════════════════════════

const NODE_TYPE_STYLES: Record<BomTreeNode['nodeType'], { bg: string; fg: string; icon: React.ReactNode; label: string }> = {
  'finished': { bg: designTokens.supportSuccessBg, fg: designTokens.supportSuccess, icon: <AppstoreOutlined />, label: '成品' },
  'semi-finished': { bg: designTokens.blue10, fg: designTokens.blue60, icon: <PartitionOutlined />, label: '半成品' },
  'raw-material': { bg: designTokens.supportWarningBg, fg: designTokens.supportWarning, icon: <ExperimentOutlined />, label: '原料' },
};

// ═══════════════════════════════════════════════════════════════════
// Main Component
// ═══════════════════════════════════════════════════════════════════

/**
 * BOM 层级树形视图
 *
 * 以缩进树形结构展示产品的物料组成和工序关系：
 * - 成品（顶层）包含多个半成品/物料子节点
 * - 半成品节点可展开，显示其自身的物料和工序
 * - 每个节点旁显示工序链的简要摘要
 * - 点击节点可聚焦到详情编辑
 */
export function BomTreeView({ nodes, productName, onNodeClick }: Props) {
  if (nodes.length === 0) {
    return (
      <Empty
        description="暂无BOM结构数据"
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        className={styles.p24px0}
      />
    );
  }

  return (
    <div style={{ fontSize: designTokens.fontSizeCaption }}>
      {/* Product header */}
      {productName && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: designTokens.spacing03,
          padding: '8px 12px', marginBottom: designTokens.spacing03,
          background: designTokens.supportSuccessBg, borderRadius: 0,
          border: '1px solid designTokens.supportSuccess',
        }}>
          <AppstoreOutlined style={{ color: designTokens.supportSuccess, fontSize: designTokens.fontSizeBodyLg }} />
          <span style={{ fontSize: designTokens.fontSizeBody, fontWeight: designTokens.fontWeightSemibold, color: designTokens.textPrimary }}>
            {productName}
          </span>
          <Tag color="green" style={{ fontSize: designTokens.fontSizeCaption, margin: 0 }}>成品</Tag>
        </div>
      )}

      {/* Tree nodes */}
      <div style={{ paddingLeft: productName ? 12 : 0 }}>
        {nodes.map((node, idx) => (
          <TreeNodeRow
            key={`${node.position}-${idx}`}
            node={node}
            depth={0}
            isLast={idx === nodes.length - 1}
            onNodeClick={onNodeClick}
          />
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// Tree Node Row
// ═══════════════════════════════════════════════════════════════════

function TreeNodeRow({
  node,
  depth,
  isLast: _isLast,
  onNodeClick,
}: {
  node: BomTreeNode;
  depth: number;
  isLast: boolean;
  onNodeClick?: (node: BomTreeNode) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = node.children && node.children.length > 0;
  const style = NODE_TYPE_STYLES[node.nodeType];

  return (
    <div>
      {/* Node itself */}
      <div
        style={{
          display: 'flex', alignItems: 'center', gap: designTokens.spacing03,
          padding: '6px 10px', borderRadius: 0,
          marginBottom: designTokens.spacing02, cursor: onNodeClick ? 'pointer' : 'default',
          border: '1px solid transparent',
          transition: 'all 0.15s',
        }}
        onClick={() => onNodeClick?.(node)}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLDivElement).style.background = designTokens.layer01;
          (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(0,0,0,0.06)';
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLDivElement).style.background = 'transparent';
          (e.currentTarget as HTMLDivElement).style.borderColor = 'transparent';
        }}
      >
        {/* Expand/collapse toggle */}
        {hasChildren ? (
          <Button
            type="text"
            size="small"
            onClick={(e) => { e.stopPropagation(); setExpanded(!expanded); }}
            style={{
              width: 16, height: 16, border: 'none', background: 'none',
              cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: designTokens.textHelper, fontSize: designTokens.fontSizeCaption,
            }}
          >
            {expanded ? <DownOutlined /> : <RightOutlined />}
          </Button>
        ) : (
          <div className={styles.w16} />
        )}

        {/* Tree line decoration */}
        <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing02 }}>
          {/* Depth indicators */}
          {Array.from({ length: depth }).map((_, i) => (
            <div key={i} style={{ width: 1, height: 20, background: designTokens.backgroundHover, marginRight: designTokens.spacing03 }} />
          ))}
        </div>

        {/* Node type badge */}
        <div style={{
          width: 22, height: 22, borderRadius: 0, flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: style.bg, color: style.fg, fontSize: designTokens.fontSizeCaption,
        }}>
          {style.icon}
        </div>

        {/* Position name */}
        <span style={{ fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightSemibold, color: designTokens.textPrimary }}>
          {node.position}
        </span>

        {/* Material info */}
        {node.materialCode && (
          <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper }}>
            {node.materialName || node.materialCode}
          </span>
        )}

        {/* Required badge */}
        <Tag
          color={node.required ? 'blue' : undefined}
          style={{ fontSize: designTokens.fontSizeCaption, margin: 0, lineHeight: designTokens.lineHeightCaption }}
        >
          {node.required ? '必选' : '可选'}
        </Tag>

        {/* Node type label */}
        <Tag color={style.fg} style={{ fontSize: designTokens.fontSizeCaption, margin: 0, lineHeight: designTokens.lineHeightCaption, background: style.bg, border: 'none' }}>
          {style.label}
        </Tag>

        {/* Operations summary */}
        {node.operations.length > 0 && (
          <div style={{ display: 'flex', gap: designTokens.spacing01, marginLeft: 'auto', flexShrink: 0 }}>
            {node.operations.slice(0, 4).map((op) => (
              <Tooltip key={op.code} title={`${op.name}${op.mandatory ? ' (必选)' : ' (可选)'}${op.selected === false ? ' — 已跳过' : ''}`}>
                <Tag
                  style={{
                    fontSize: designTokens.fontSizeCaption, margin: 0, lineHeight: designTokens.lineHeightCaption,
                    opacity: op.selected === false ? 0.4 : 1,
                    textDecoration: op.selected === false ? 'line-through' : 'none',
                  }}
                  color={op.selected === false ? undefined : (op.mandatory ? 'blue' : 'default')}
                >
                  {op.name}
                </Tag>
              </Tooltip>
            ))}
            {node.operations.length > 4 && (
              <Tag style={{ fontSize: designTokens.fontSizeCaption, margin: 0, lineHeight: designTokens.lineHeightCaption }}>
                +{node.operations.length - 4}
              </Tag>
            )}
          </div>
        )}

        {/* Quantity / formula hint */}
        {node.formula && (
          <Tooltip title={`算料公式: ${node.formula}`}>
            <Tag color="geekblue" style={{ fontSize: designTokens.fontSizeCaption, margin: 0, lineHeight: designTokens.lineHeightCaption, marginLeft: designTokens.spacing02 }}>
              f(x)
            </Tag>
          </Tooltip>
        )}
        {!node.formula && node.quantity != null && node.quantity !== 1 && (
          <span style={{ fontSize: designTokens.fontSizeCaption, color: designTokens.textHelper, marginLeft: designTokens.spacing02 }}>
            x{node.quantity}
          </span>
        )}
      </div>

      {/* Children (expanded) */}
      {hasChildren && expanded && (
        <div style={{ paddingLeft: designTokens.spacing07 }}>
          {node.children!.map((child, idx) => (
            <TreeNodeRow
              key={`${child.position}-${idx}`}
              node={child}
              depth={depth + 1}
              isLast={idx === node.children!.length - 1}
              onNodeClick={onNodeClick}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// Helper: Build tree from flat BOM items
// ═══════════════════════════════════════════════════════════════════

/**
 * 将标准BOM的扁平 items 构建为树形节点列表
 *
 * 当前为单层结构（所有 items 是成品的直接子件）。
 * 未来如果有 sub-BOM 递归展开，此处扩展即可。
 */
export function buildBomTreeFromItems(
  items: Array<{
    position: string;
    materialCode?: string | null;
    materialName?: string | null;
    required?: boolean;
    operationConfigs?: OperationConfigItem[] | null;
    operationDetails?: OperationDetailItem[] | null;
    calculationFormula?: string | null;
    quantity?: number;
  }>,
  /** 已知的半成品编码集合（这些物料自身也有 BOM） */
  semiFinishedCodes?: Set<string>,
): BomTreeNode[] {
  return items.map((item) => {
    // 判断节点类型（物料为主线：只有物料节点类型，无工序节点）
    let nodeType: BomTreeNode['nodeType'] = 'raw-material';
    if (item.materialCode && semiFinishedCodes?.has(item.materialCode)) {
      nodeType = 'semi-finished';
    }

    // 提取工序摘要
    const operations: BomTreeNode['operations'] = [];
    if (item.operationDetails && item.operationDetails.length > 0) {
      for (const od of item.operationDetails) {
        operations.push({
          code: od.operationCode,
          name: od.operationName || od.operationCode,
          mandatory: true, // standard BOM doesn't keep mandatory flag separately
          selected: od.selected,
          processOptions: od.processOptions,
          paramCount: Object.keys(od.params).length,
        });
      }
    } else if (item.operationConfigs && item.operationConfigs.length > 0) {
      for (const oc of item.operationConfigs) {
        operations.push({
          code: oc.operationCode,
          name: oc.operationName || oc.operationCode,
          mandatory: oc.mandatory,
        });
      }
    }

    return {
      position: item.position,
      materialCode: item.materialCode,
      materialName: item.materialName,
      nodeType,
      required: item.required ?? true,
      operations,
      formula: item.calculationFormula,
      quantity: item.quantity,
      children: undefined, // TODO: recursive sub-BOM expansion
    };
  });
}
