/**
 * 状态流转时间轴组件（Status Timeline Component）
 *
 * 职责（Responsibility）：
 * - 在单据详情页顶部展示该单据"走到哪一步了"
 * - 折叠态（collapsed）：一行进度条样式，显示当前状态 + 已完成步数
 * - 展开态（expanded）：垂直 Timeline，每个节点包含操作者与时间戳
 *
 * 数据来源（Data sources）：
 * - statusFlow：流程定义（流程节点列表，由调用方根据业务定义传入）
 * - history（可选）：实际操作历史；若缺失，组件退化为静态进度条
 *   （仅根据 currentStatus 在 statusFlow 中的位置标亮已过节点）
 *
 * 参考（Reference）：
 *  - Oracle WMS Cloud 状态历史展示（status history widget）
 *  - Ant Design Steps（步骤条）+ Timeline（时间轴）官方推荐用法
 */

import {
  CheckCircleFilled,
  ClockCircleFilled,
  DownOutlined,
  RightOutlined,
} from '@ant-design/icons';
import { Steps, Timeline, Typography, Tag } from 'antd';
import type { StepsProps } from 'antd';
import React, { useMemo, useState, useCallback } from 'react';

import styles from './StatusTimeline.module.css';

const { Text } = Typography;

// ============================================================================
// 类型定义（Type Definitions）
// ============================================================================

/** 流程节点定义（Status flow node） */
export interface StatusFlowNode {
  /** 状态码（Status code），与单据 status 字段一致 */
  status: string;
  /** 显示文案（Display label，中文） */
  label: string;
  /** 可选图标（Optional icon） */
  icon?: React.ReactNode;
  /** 可选描述（Optional description / hint） */
  description?: string;
}

/** 状态历史条目（Status history item） */
export interface StatusHistoryItem {
  /** 进入的状态码（Status code that was entered） */
  status: string;
  /** 操作者（Operator name / id），可选 */
  operator?: string;
  /** 操作时间（ISO 时间戳或可被 dayjs/Date 解析的字符串） */
  timestamp?: string;
  /** 备注（Remark），如驳回原因、作废原因 */
  remark?: string;
}

/** 组件 Props（Component props） */
export interface StatusTimelineProps {
  /** 当前状态码（Current status code） */
  currentStatus: string;
  /** 流程节点列表，按顺序排列（Status flow definition, ordered） */
  statusFlow: StatusFlowNode[];
  /** 实际操作历史（Optional real history list） */
  history?: StatusHistoryItem[];
  /** 受控折叠状态（Controlled collapsed state） */
  collapsed?: boolean;
  /** 折叠/展开切换回调（Toggle callback） */
  onToggle?: (next: boolean) => void;
  /** 默认是否折叠（Initial collapsed state when uncontrolled，默认 true） */
  defaultCollapsed?: boolean;
}

// ============================================================================
// 工具函数（Utilities）
// ============================================================================

/**
 * 在 statusFlow 中查找当前状态的索引
 * （Find index of current status in flow; returns -1 when not found）
 */
function findStatusIndex(flow: StatusFlowNode[], status: string): number {
  return flow.findIndex((n) => n.status === status);
}

/**
 * 格式化时间戳（Format timestamp to "YYYY-MM-DD HH:mm"）
 * 不引入新依赖，使用原生 Date 即可
 */
function formatTimestamp(ts?: string): string {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}`
  );
}

// ============================================================================
// 组件实现（Component）
// ============================================================================

/**
 * 状态流转时间轴
 * （Render a status timeline / progress widget at the top of a detail page）
 */
export default function StatusTimeline({
  currentStatus,
  statusFlow,
  history,
  collapsed: collapsedProp,
  onToggle,
  defaultCollapsed = true,
}: StatusTimelineProps) {
  // 内部受控/非受控状态（controlled vs uncontrolled）
  const [internalCollapsed, setInternalCollapsed] =
    useState<boolean>(defaultCollapsed);
  const isControlled = collapsedProp !== undefined;
  const collapsed = isControlled ? !!collapsedProp : internalCollapsed;

  const handleToggle = useCallback(() => {
    const next = !collapsed;
    if (!isControlled) setInternalCollapsed(next);
    onToggle?.(next);
  }, [collapsed, isControlled, onToggle]);

  // 当前节点索引（Current node index）
  const currentIndex = useMemo(
    () => findStatusIndex(statusFlow, currentStatus),
    [statusFlow, currentStatus],
  );
  const totalSteps = statusFlow.length;
  // 已完成步数：当前节点视为"已到达"（completed when reached）
  const completedSteps = currentIndex >= 0 ? currentIndex + 1 : 0;
  // 进度百分比（Dynamic progress percent，用于 progressFill 的 width inline 样式）
  const progressPercent =
    totalSteps > 0 ? (completedSteps / totalSteps) * 100 : 0;

  // 构建 history 的快速查找表（status → first-matching history entry）
  const historyMap = useMemo(() => {
    const map = new Map<string, StatusHistoryItem>();
    (history ?? []).forEach((h) => {
      // 同一状态多次进入只取最后一次（last write wins）
      map.set(h.status, h);
    });
    return map;
  }, [history]);

  // 当前节点（Current flow node，可能为空，例如 voided / rejected 这类异常分支）
  const currentNode = currentIndex >= 0 ? statusFlow[currentIndex] : undefined;

  // ── Steps 数据（Steps items for both collapsed-summary 与 expanded-overview） ──
  const stepsItems: StepsProps['items'] = useMemo(
    () =>
      statusFlow.map((node, idx) => {
        const reached = currentIndex >= 0 && idx <= currentIndex;
        const h = historyMap.get(node.status);
        return {
          title: node.label,
          description: h?.timestamp ? formatTimestamp(h.timestamp) : undefined,
          icon: reached ? (
            <CheckCircleFilled className={styles.iconReached} />
          ) : (
            <ClockCircleFilled className={styles.iconPending} />
          ),
        };
      }),
    [statusFlow, currentIndex, historyMap],
  );

  // ── 折叠态视图（Collapsed view：一行紧凑进度） ──
  const renderCollapsed = () => (
    <div
      onClick={handleToggle}
      className={styles.collapsed}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') handleToggle();
      }}
    >
      <RightOutlined className={styles.collapsedToggleIcon} />
      <Text strong className={styles.collapsedTitle}>
        当前状态
      </Text>
      <Tag color="processing" className={styles.collapsedTag}>
        {currentNode?.label ?? currentStatus}
      </Tag>
      <Text type="secondary" className={styles.collapsedHint}>
        已完成 {completedSteps}/{totalSteps} 步
      </Text>
      {/* 进度条（Progress bar，fill 宽度为运行时动态值） */}
      <div className={styles.progressBar}>
        <div
          className={styles.progressFill}
          style={{ width: `${progressPercent}%` }}
        />
      </div>
    </div>
  );

  // ── 展开态视图（Expanded view：Steps 顶部 + 可选 Timeline 详细历史） ──
  const renderExpanded = () => {
    // 历史排序（History sort by timestamp ascending）
    const sortedHistory = (history ?? [])
      .slice()
      .sort((a, b) => {
        const ta = a.timestamp ? new Date(a.timestamp).getTime() : 0;
        const tb = b.timestamp ? new Date(b.timestamp).getTime() : 0;
        return ta - tb;
      });

    const hasHistory = sortedHistory.length > 0;

    return (
      <div className={styles.expanded}>
        {/* 折叠按钮 + 标题（Toggle header） */}
        <div
          onClick={handleToggle}
          className={styles.expandedHeader}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') handleToggle();
          }}
        >
          <DownOutlined className={styles.expandedHeaderIcon} />
          <Text strong>状态流转</Text>
          <Text type="secondary" className={styles.expandedHeaderHint}>
            （已完成 {completedSteps}/{totalSteps} 步）
          </Text>
        </div>

        {/* 流程总览（Steps overview） */}
        <Steps
          size="small"
          current={currentIndex >= 0 ? currentIndex : 0}
          items={stepsItems}
          className={hasHistory ? styles.stepsWithHistory : styles.steps}
        />

        {/* 详细历史（Detailed history timeline，仅当有 history 数据时展示） */}
        {hasHistory && (
          <Timeline
            mode="left"
            items={sortedHistory.map((h) => {
              const node = statusFlow.find((n) => n.status === h.status);
              return {
                color: 'green',
                label: formatTimestamp(h.timestamp),
                children: (
                  <div>
                    <div className={styles.timelineItemTitle}>
                      {node?.label ?? h.status}
                    </div>
                    {h.operator && (
                      <div className={styles.timelineItemMeta}>
                        操作人：{h.operator}
                      </div>
                    )}
                    {h.remark && (
                      <div className={styles.timelineItemRemark}>
                        备注：{h.remark}
                      </div>
                    )}
                  </div>
                ),
              };
            })}
          />
        )}
      </div>
    );
  };

  return collapsed ? renderCollapsed() : renderExpanded();
}

// ============================================================================
// 预设流程常量（Preset Flow Constants）
// ============================================================================

/**
 * 采购单状态流程（Purchase Order Status Flow）
 *
 * 与 PurchaseOrderDetailPage 中的 statusMap 对齐：
 * draft → submitted → approved → receiving → completed → closed
 *
 * 注：rejected / voided 属于异常分支，不在主流程节点中展示，
 *    由 history 列表与顶部状态 Tag 体现。
 */
export const PURCHASE_ORDER_FLOW: StatusFlowNode[] = [
  { status: 'draft', label: '草稿' },
  { status: 'submitted', label: '待审批' },
  { status: 'approved', label: '已批准' },
  { status: 'receiving', label: '收货中' },
  { status: 'completed', label: '已完成' },
  { status: 'closed', label: '已关闭' },
];
