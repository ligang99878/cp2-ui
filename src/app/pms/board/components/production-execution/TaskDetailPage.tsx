import { LeftOutlined, DownOutlined, UpOutlined } from '@ant-design/icons';
import { Tag } from '@pane/web-core';
import { Button, Pagination } from 'antd';
import React, { useState, useRef, useCallback } from 'react';

import type { TaskStatus } from './TaskCard';
import styles from './TaskDetailPage.module.css';
import type { TaskItem } from './TaskList';
import { designTokens } from '@pane/web-core';



function highlightNumberPlus(text: string): React.ReactNode[] {
  const parts = text.split(/(\d+\+)/g);
  return parts.map((part, i) =>
    /^\d+\+$/.test(part) ? (
      <span key={i} className={styles.support_error}>{part}</span>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    ),
  );
}

function renderGroupTitle(title: string, activeStepIndex?: number): React.ReactNode {
  const parts = title.split('-');
  if (parts.length < 5) return title;
  const prefix = parts[0];
  const steps = parts.slice(1, 5);
  return (
    <>
      {prefix}-
      {steps.map((step, i) => (
        <React.Fragment key={i}>
          {i > 0 && '-'}
          {activeStepIndex === i ? (
            <span className={styles.weight600}>{step}</span>
          ) : (
            step
          )}
        </React.Fragment>
      ))}
    </>
  );
}

const KANBAN_STATUS_STYLES: Record<
  TaskStatus,
  { background: string; border: string; tagText: string; statusBg: string }
> = {
  in_progress: {
    background: 'linear-gradient(180deg, designTokens.blue20 0%, designTokens.background 32.58%)',
    border: '1px solid designTokens.blue60',
    tagText: '进行中',
    statusBg: 'linear-gradient(89deg, designTokens.blue50 -25.67%, designTokens.blue60 99.62%)',
  },
  not_started: {
    background: 'linear-gradient(180deg, designTokens.supportSuccessBg 0%, designTokens.background 32.58%)',
    border: '1px solid designTokens.supportSuccess',
    tagText: '未开始',
    statusBg: 'linear-gradient(89deg, designTokens.supportSuccess -25.67%, designTokens.supportSuccess 99.62%)',
  },
  completed: {
    background: 'linear-gradient(180deg, designTokens.borderDefault 0%, designTokens.background 32.58%)',
    border: '1px solid designTokens.textPlaceholder',
    tagText: '已完成',
    statusBg: 'linear-gradient(89deg, designTokens.borderDefault -25.67%, designTokens.textSecondary 99.62%)',
  },
};

interface TaskDetailPageProps {
  task: TaskItem;
  onBack: () => void;
}

// 根据 task 动态生成版面布局 mock 数据
function generateMockLayouts(task: TaskItem) {
  // 根据 task.id 和 progress 确定数量和完成状态
  const totalLayouts = Math.min(Math.max(task.progress.group.total % 12, 4), 12);
  const completedCount = task.status === 'completed'
    ? totalLayouts
    : task.status === 'not_started'
      ? 0
      : Math.floor(totalLayouts * (task.progress.group.current / task.progress.group.total));

  // 根据 task.id 生成原片尺寸
  const rawWidth = 1200 + task.id * 102;
  const rawHeight = 1800 + task.id * 62;

  // 工序标签组合
  const PROCESS_LABELS = [
    ['磨-孔-夹-中', '磨', '磨', '磨', '磨-孔', '磨'],
    ['磨-钢-中', '磨-钢', '磨', '磨', '磨-中', '磨-钢'],
    ['磨-夹-中', '磨', '磨-夹', '磨', '磨', '磨-夹'],
    ['磨-钢-孔', '磨-钢', '磨-孔', '磨', '磨-钢', '磨'],
    ['磨-中', '磨', '磨-中', '磨', '磨', '磨-中'],
  ];

  return Array.from({ length: totalLayouts }).map((_, i) => {
    const labelSet = PROCESS_LABELS[(task.id + i) % PROCESS_LABELS.length];
    const cutCount = 6 + ((task.id + i) % 8);
    const pieceWidth = 800 + ((task.id * 3 + i * 7) % 500);
    const pieceHeight = 150 + ((task.id * 2 + i * 5) % 200);

    return {
      id: i + 1,
      rawSize: `${rawWidth}x${rawHeight}`,
      cutCount,
      completed: i < completedCount,
      pieces: labelSet!.map((label, j) => ({
        label: `${j + 1}-${label}`,
        size: `${pieceWidth + j * 30}X${pieceHeight + j * 10}`,
      })),
    };
  });
}

// 根据 task 动态生成执行看板组 mock 数据
function generateMockGroups(task: TaskItem) {
  const groupTotal = task.progress.group.total;
  const groupCount = Math.min(Math.max(Math.floor(groupTotal / 15), 3), 8);

  // 工序步骤组合
  const STEP_SETS = [
    ['切割', '精磨', '钢化', '中空'],
    ['切割', '磨边', '打孔', '夹胶'],
    ['切割', '精磨', '钢化', '包装'],
    ['切割', '磨边', '钢化', '中空'],
    ['切割', '精磨', '打孔', '包装'],
  ];

  // 根据 task 状态分配各组状态
  const groupStatuses: TaskStatus[] = [];
  if (task.status === 'completed') {
    for (let i = 0; i < groupCount; i++) groupStatuses.push('completed');
  } else if (task.status === 'not_started') {
    for (let i = 0; i < groupCount; i++) groupStatuses.push('not_started');
  } else {
    // in_progress: 混合状态
    const completedGroups = Math.floor(groupCount * (task.progress.group.current / groupTotal));
    const inProgressGroups = Math.min(2, groupCount - completedGroups);
    for (let i = 0; i < groupCount; i++) {
      if (i < completedGroups) groupStatuses.push('completed');
      else if (i < completedGroups + inProgressGroups) groupStatuses.push('in_progress');
      else groupStatuses.push('not_started');
    }
  }

  const piecesPerGroup = Math.ceil(task.progress.piece.total / groupCount);

  return Array.from({ length: groupCount }).map((_, i) => {
    const status = groupStatuses[i];
    const steps = STEP_SETS[(task.id + i) % STEP_SETS.length];
    const activeStepIndex = status === 'in_progress'
      ? (task.id + i) % 4
      : status === 'completed'
        ? 3
        : undefined;

    const pieceCut = status === 'completed'
      ? piecesPerGroup
      : status === 'in_progress'
        ? Math.floor(piecesPerGroup * (0.3 + (i % 3) * 0.2))
        : 0;
    const brokenCount = status === 'in_progress' ? ((task.id + i) % 3) : 0;

    // 每组都有产品明细
    const products = Array.from({ length: 3 + ((task.id + i) % 3) }).map((_, j) => ({
      id: j + 1,
      name: `${1000 + task.id * 50 + i * 30 + j * 20}X${150 + j * 10} (${1 + ((i + j) % 2)}片)`,
    }));

    return {
      id: i + 1,
      title: `${i + 1}-${steps!.join('-')}`,
      activeStepIndex,
      status,
      stats: { cut: pieceCut, broken: brokenCount, total: piecesPerGroup },
      products,
    };
  });
}

 
export const TaskDetailPage: React.FC<TaskDetailPageProps> = ({ task, onBack }) => {
  const [selectedLayoutId, setSelectedLayoutId] = useState<number>(1);
  const [expandedGroupId, setExpandedGroupId] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const groupRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const handleExpandGroup = useCallback((groupId: number) => {
    setExpandedGroupId(groupId);
    // 展开后滚动到该组卡片可见
    requestAnimationFrame(() => {
      const el = groupRefs.current[groupId];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }, []);

  // 根据 task 动态生成 mock 数据
  const layouts = generateMockLayouts(task);
  const groups = generateMockGroups(task);
  const totalPieces = layouts.reduce((sum, l) => sum + l.cutCount, 0);

  return (
    <div className={styles.flexCol}>
      {/* Top nav bar */}
      <div className={styles.flexCenter}>
        <Button
          icon={<LeftOutlined />}
          type="text"
          size="small"
          onClick={onBack}
        >
          返回
        </Button>
      </div>

      {/* Main content: left-right layout */}
      <div className={styles.flexRow}>
        {/* Left: layout cards */}
        <div className={styles.flexCol2}>
          {/* Title */}
          <div className={styles.flexCenter2}>
            <div className={styles.flexAlign}>
              {task.isRequired && (
                <span className={styles.weight500}>
                  必排
                </span>
              )}
              <span className={styles.weight700}>
                {task.title} : {layouts[0]?.rawSize || '2932X1902'}({totalPieces})
              </span>
            </div>
            <span className={styles.weight5002}>{task.batch}</span>
          </div>

          {/* Layout cards grid */}
          <div className={styles.styled}>
            <div className={styles.gridContainer}>
              {layouts.map((layout) => {
                const isSelected = selectedLayoutId === layout.id;
                const isCompleted = layout.completed;

                // Header style
                const headerBg = isSelected && !isCompleted
                  ? designTokens.blue60
                  : isCompleted
                    ? designTokens.borderDefault
                    : designTokens.background;
                const headerColor = isSelected && !isCompleted
                  ? designTokens.background
                  : isCompleted
                    ? designTokens.textPlaceholder
                    : designTokens.textPrimary;

                // Card border
                const cardBorder = isSelected && !isCompleted
                  ? '2px solid designTokens.blue60'
                  : isCompleted
                    ? '1px solid designTokens.borderDefault'
                    : '1px solid designTokens.borderDefault';

                // Body background (shows through as grid lines between cells)
                const bodyBg = isSelected && !isCompleted
                  ? designTokens.blue60
                  : isCompleted
                    ? designTokens.borderDefault
                    : designTokens.background;

                // Cell styles
                const cellBg = isSelected && !isCompleted
                  ? designTokens.background
                  : isCompleted
                    ? designTokens.layer01
                    : designTokens.blue10;
                const cellLabelColor = isCompleted ? designTokens.textPlaceholder : designTokens.textPrimary;
                const cellSizeColor = isSelected && !isCompleted
                  ? designTokens.blue60
                  : isCompleted
                    ? designTokens.textPlaceholder
                    : designTokens.blue60;

                return (
                  <div
                    key={layout.id}
                    onClick={() => setSelectedLayoutId(layout.id)}
                    style={{
                      borderRadius: 4,
                      overflow: 'hidden',
                      cursor: 'pointer',
                      border: cardBorder,
                      background: bodyBg,
                    }}
                  >
                    {/* Card header */}
                    <div style={{
                      padding: '8px 10px',
                      fontSize: designTokens.fontSizeCaption,
                      background: headerBg,
                      color: headerColor,
                      fontWeight: designTokens.fontWeightMedium,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}>
                      <span className={styles.weight6002}>#{layout.id}</span>
                      原片尺寸：{layout.rawSize} | 切出{layout.cutCount}片
                    </div>

                    {/* Card body - pieces grid, body bg shows as grid lines */}
                    <div style={{
                      padding: isSelected && !isCompleted ? 2 : 6,
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: isSelected && !isCompleted ? 2 : 3,
                      minHeight: 80,
                    }}>
                      {layout.pieces.map((piece, idx) => (
                        <div
                          key={idx}
                          style={{
                            background: cellBg,
                            borderRadius: isSelected && !isCompleted ? 0 : 3,
                            padding: '6px 8px',
                            fontSize: 11,
                            lineHeight: 1.5,
                            ...(idx === 3 ? { gridColumn: 'span 2' } : {}),
                          }}
                        >
                          <div style={{ fontWeight: designTokens.fontWeightSemibold, color: cellLabelColor }}>{piece.label}</div>
                          <div style={{ color: cellSizeColor }}>{piece.size}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pagination */}
          <div className={styles.flexCenter3}>
            <span className={styles.colored}>共{layouts.length}条</span>
            <Pagination
              total={layouts.length}
              pageSize={10}
              current={currentPage}
              onChange={setCurrentPage}
              size="small"
              showQuickJumper
              showSizeChanger
            />
          </div>
        </div>

        {/* Right: execution kanban */}
        <div className={styles.flexCol3}>
          {/* Kanban header */}
          <div className={styles.flexAlign2}>
            <span className={styles.weight6003}>组执行看板</span>
            <Tag color="blue" className={styles.rounded}>{groups.length}</Tag>
          </div>

          {/* Kanban items */}
          <div className={styles.flexCol4}>
            {groups.map((group) => {
              const style = KANBAN_STATUS_STYLES[group.status!];
              const isExpanded = expandedGroupId === group.id;
              const hasProducts = group.products.length > 0;

              return (
                <div
                  key={group.id}
                  ref={(el) => { groupRefs.current[group.id] = el; }}
                  style={{
                    borderRadius: 4,
                    overflow: 'hidden',
                    position: 'relative',
                    background: style.background,
                    border: style.border,
                  }}
                >
                  {/* Group header info */}
                  <div className={styles.padded}>
                    <div className={styles.weight6004}>
                      {renderGroupTitle(group.title, group.activeStepIndex)}
                    </div>
                    <div className={styles.colored}>
                      <span>
                        切 <span className={styles.weight6005}>{group.stats.cut}</span>
                      </span>
                      <span className={styles.margin012px}>
                        破损 <span style={{ fontWeight: designTokens.fontWeightSemibold, fontSize: designTokens.fontSizeBodyLg, color: group.stats.broken > 0 ? designTokens.supportError : designTokens.textPrimary }}>{group.stats.broken}</span>
                      </span>
                      <span>
                        总计 <span className={styles.weight6005}>{group.stats.total}</span>
                      </span>
                    </div>
                  </div>

                  {/* Status badge */}
                  <div style={{
                    position: 'absolute',
                    top: 0,
                    right: 0,
                    padding: '3px 10px',
                    fontSize: 11,
                    color: 'var(--background)',
                    borderBottomLeftRadius: 8,
                    background: style.statusBg,
                  }}>
                    {style.tagText}
                  </div>

                  {/* Expand/collapse button */}
                  {hasProducts && !isExpanded && (
                    <div
                      onClick={() => handleExpandGroup(group.id)}
                      className={styles.flexCenter4}
                    >
                      展开明细
                      <DownOutlined className={styles.text10} />
                    </div>
                  )}

                  {/* Expanded products */}
                  {hasProducts && isExpanded && (
                    <>
                      <div className={styles.padded2}>
                        <div className={styles.flexCenter5}>
                          <span className={styles.flexAlign3}>
                            <span className={styles.inlineBlock} />
                            产品：{highlightNumberPlus(`${task!.specs!.split!('|')![0]!.trim().split('(')[0]}`)!}
                          </span>
                          <span className={styles.colored2}>
                            {task.batch} | 客户{String.fromCharCode(29579 + task.id)}总
                          </span>
                        </div>
                        <div className={styles.flexCol5}>
                          {group.products.map((prod) => (
                            <div
                              key={prod.id}
                              className={styles.flexAlign4}
                            >
                              <span className={styles.weight5003}>{prod.id}</span>
                              <span className={styles.flex1}>{prod.name}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div
                        onClick={() => setExpandedGroupId(null)}
                        className={styles.flexCenter6}
                      >
                        收起明细
                        <UpOutlined className={styles.text10} />
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
