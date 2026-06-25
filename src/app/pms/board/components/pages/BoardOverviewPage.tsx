import { Tag } from '@pane/web-core';
import { Empty } from 'antd';
import React, { useState, useMemo } from 'react';

import styles from './BoardOverviewPage.module.css';
import { designTokens } from '@pane/web-core';


// ===================== 类型定义 =====================

type TaskStatus = 'cutting' | 'completed' | 'pending';

interface ProcessTabItem {
  key: string;
  label: string;
  count: number;
}

interface GlassSpec {
  dimension: string;
  quantity: number;
}

interface TaskCardData {
  id: string;
  packageNo: string;
  categoryLabel: string;
  status: TaskStatus;
  productName: string;
  specs: GlassSpec[];
  groupCount: number;
  pieceCount: number;
  area: number;
  frequency: number;
  processKey: string;
}

// ===================== 状态映射 =====================

const TASK_STATUS_MAP: Record<TaskStatus, { label: string; color: string }> = {
  cutting: { label: '正在切', color: 'processing' },
  completed: { label: '已切', color: 'default' },
  pending: { label: '未开始', color: 'success' },
};

// ===================== 样式常量 =====================

const TAB_BASE: React.CSSProperties = {
  padding: '6px 14px',
  borderRadius: 6,
  border: '1px solid designTokens.borderDefault',
  cursor: 'pointer',
  flexShrink: 0,
  fontSize: designTokens.fontSizeBody,
  fontWeight: 500,
  color: designTokens.textPrimary,
  background: designTokens.background,
  display: 'flex',
  alignItems: 'center',
  gap: designTokens.spacing025,
  transition: 'all 0.15s ease',
  userSelect: 'none' as const,
};

const TAB_ACTIVE: React.CSSProperties = {
  ...TAB_BASE,
  borderColor: designTokens.blue60,
  background: designTokens.blue10,
  color: designTokens.blue60,
};

const CARD_STYLE: React.CSSProperties = {
  background: designTokens.background,
  borderRadius: 6,
  padding: designTokens.spacing05,
  border: '1px solid designTokens.borderDefault',
  cursor: 'default',
  transition: 'box-shadow 0.2s ease',
  display: 'flex',
  flexDirection: 'column',
};

const METRIC_LABEL_STYLE: React.CSSProperties = {
  fontSize: 11,
  color: designTokens.textPlaceholder,
  marginBottom: designTokens.spacing01,
};

const METRIC_VALUE_STYLE: React.CSSProperties = {
  fontSize: 15,
  fontWeight: 600,
  color: designTokens.textPrimary,
};

// ===================== MOCK 数据（待后端 API 就绪后替换为 useQuery） =====================

const MOCK_TABS: ProcessTabItem[] = [
  { key: '5mm', label: '5mm', count: 12 },
  { key: '6mm', label: '6mm', count: 8 },
  { key: '7mm', label: '7mm', count: 15 },
  { key: '8mm', label: '8mm', count: 6 },
  { key: '9mm', label: '9mm', count: 10 },
  { key: '10mm', label: '10mm', count: 3 },
];

const MOCK_TASKS: TaskCardData[] = [
  // 5mm 工序
  {
    id: '1', packageNo: 'PKG20240115001', categoryLabel: '低辐射镀膜玻璃',
    status: 'cutting', productName: '5mm超白玻',
    specs: [{ dimension: '39324x928', quantity: 1 }, { dimension: '39324x928', quantity: 1 }],
    groupCount: 12, pieceCount: 80, area: 11125.6, frequency: 2, processKey: '5mm',
  },
  {
    id: '2', packageNo: 'PKG20240115002', categoryLabel: '超白钢化玻璃',
    status: 'pending', productName: '5mm超白玻',
    specs: [{ dimension: '28500x1200', quantity: 2 }, { dimension: '18600x900', quantity: 3 }],
    groupCount: 5, pieceCount: 78, area: 8920.3, frequency: 2, processKey: '5mm',
  },
  {
    id: '3', packageNo: 'PKG20240115003', categoryLabel: '中空玻璃',
    status: 'completed', productName: '5mm超白玻',
    specs: [{ dimension: '22000x1500', quantity: 1 }],
    groupCount: 8, pieceCount: 45, area: 5600.0, frequency: 1, processKey: '5mm',
  },
  {
    id: '4', packageNo: 'PKG20240115004', categoryLabel: '夹胶玻璃',
    status: 'cutting', productName: '5mm超白玻',
    specs: [{ dimension: '31000x1100', quantity: 2 }, { dimension: '25000x800', quantity: 1 }, { dimension: '19500x950', quantity: 4 }],
    groupCount: 10, pieceCount: 62, area: 9800.5, frequency: 3, processKey: '5mm',
  },
  // 6mm 工序
  {
    id: '5', packageNo: 'PKG20240116001', categoryLabel: '超白钢化玻璃',
    status: 'cutting', productName: '6mm超白玻',
    specs: [{ dimension: '42000x1300', quantity: 2 }],
    groupCount: 6, pieceCount: 50, area: 7200.0, frequency: 2, processKey: '6mm',
  },
  {
    id: '6', packageNo: 'PKG20240116002', categoryLabel: '低辐射镀膜玻璃',
    status: 'pending', productName: '6mm白玻',
    specs: [{ dimension: '35000x1100', quantity: 1 }, { dimension: '28000x900', quantity: 2 }],
    groupCount: 4, pieceCount: 35, area: 4800.2, frequency: 1, processKey: '6mm',
  },
  {
    id: '7', packageNo: 'PKG20240116003', categoryLabel: '中空玻璃',
    status: 'completed', productName: '6mm超白玻',
    specs: [{ dimension: '30000x1200', quantity: 3 }],
    groupCount: 9, pieceCount: 70, area: 10500.8, frequency: 2, processKey: '6mm',
  },
  // 7mm 工序
  {
    id: '8', packageNo: 'PKG20240117001', categoryLabel: '夹胶玻璃',
    status: 'cutting', productName: '7mm超白玻',
    specs: [{ dimension: '38000x1400', quantity: 1 }, { dimension: '26000x1000', quantity: 2 }],
    groupCount: 7, pieceCount: 55, area: 8300.4, frequency: 2, processKey: '7mm',
  },
  {
    id: '9', packageNo: 'PKG20240117002', categoryLabel: '超白钢化玻璃',
    status: 'pending', productName: '7mm白玻',
    specs: [{ dimension: '33000x1150', quantity: 1 }],
    groupCount: 3, pieceCount: 28, area: 3200.0, frequency: 1, processKey: '7mm',
  },
  {
    id: '10', packageNo: 'PKG20240117003', categoryLabel: '低辐射镀膜玻璃',
    status: 'completed', productName: '7mm超白玻',
    specs: [{ dimension: '41000x1350', quantity: 2 }, { dimension: '29000x950', quantity: 1 }],
    groupCount: 11, pieceCount: 88, area: 13200.6, frequency: 3, processKey: '7mm',
  },
  {
    id: '11', packageNo: 'PKG20240117004', categoryLabel: '中空玻璃',
    status: 'cutting', productName: '7mm超白玻',
    specs: [{ dimension: '36000x1200', quantity: 1 }],
    groupCount: 5, pieceCount: 40, area: 5100.0, frequency: 1, processKey: '7mm',
  },
  {
    id: '12', packageNo: 'PKG20240117005', categoryLabel: '夹胶玻璃',
    status: 'pending', productName: '7mm白玻',
    specs: [{ dimension: '27000x1050', quantity: 3 }, { dimension: '21000x850', quantity: 2 }],
    groupCount: 8, pieceCount: 63, area: 7600.2, frequency: 2, processKey: '7mm',
  },
  // 8mm 工序
  {
    id: '13', packageNo: 'PKG20240118001', categoryLabel: '超白钢化玻璃',
    status: 'cutting', productName: '8mm超白玻',
    specs: [{ dimension: '45000x1500', quantity: 1 }],
    groupCount: 4, pieceCount: 30, area: 4500.0, frequency: 1, processKey: '8mm',
  },
  {
    id: '14', packageNo: 'PKG20240118002', categoryLabel: '低辐射镀膜玻璃',
    status: 'completed', productName: '8mm白玻',
    specs: [{ dimension: '32000x1100', quantity: 2 }, { dimension: '24000x900', quantity: 1 }],
    groupCount: 6, pieceCount: 48, area: 6200.5, frequency: 2, processKey: '8mm',
  },
  // 9mm 工序
  {
    id: '15', packageNo: 'PKG20240119001', categoryLabel: '中空玻璃',
    status: 'cutting', productName: '9mm超白玻',
    specs: [{ dimension: '40000x1350', quantity: 2 }],
    groupCount: 7, pieceCount: 52, area: 7800.0, frequency: 2, processKey: '9mm',
  },
  {
    id: '16', packageNo: 'PKG20240119002', categoryLabel: '夹胶玻璃',
    status: 'pending', productName: '9mm白玻',
    specs: [{ dimension: '34000x1200', quantity: 1 }, { dimension: '26000x950', quantity: 3 }],
    groupCount: 9, pieceCount: 72, area: 9500.3, frequency: 3, processKey: '9mm',
  },
  {
    id: '17', packageNo: 'PKG20240119003', categoryLabel: '超白钢化玻璃',
    status: 'completed', productName: '9mm超白玻',
    specs: [{ dimension: '37000x1250', quantity: 1 }],
    groupCount: 5, pieceCount: 38, area: 4900.0, frequency: 1, processKey: '9mm',
  },
  // 10mm 工序
  {
    id: '18', packageNo: 'PKG20240120001', categoryLabel: '低辐射镀膜玻璃',
    status: 'cutting', productName: '10mm超白玻',
    specs: [{ dimension: '48000x1600', quantity: 1 }, { dimension: '35000x1300', quantity: 2 }],
    groupCount: 3, pieceCount: 22, area: 3600.0, frequency: 1, processKey: '10mm',
  },
  {
    id: '19', packageNo: 'PKG20240120002', categoryLabel: '中空玻璃',
    status: 'pending', productName: '10mm白玻',
    specs: [{ dimension: '42000x1400', quantity: 1 }],
    groupCount: 2, pieceCount: 15, area: 2100.0, frequency: 1, processKey: '10mm',
  },
];

// ===================== 子组件：工序标签 =====================

function ProcessTabBar({
  tabs,
  activeKey,
  onChange,
  totalCount,
}: {
  tabs: ProcessTabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  totalCount: number;
}) {
  return (
    <div className={styles.flexAlign}>
      <div
        style={activeKey === '' ? TAB_ACTIVE : TAB_BASE}
        onClick={() => onChange('')}
      >
        全部
        <Tag
          color={activeKey === '' ? 'blue' : 'default'}
          className={styles.padded}
        >
          {totalCount}
        </Tag>
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.key}
          style={activeKey === tab.key ? TAB_ACTIVE : TAB_BASE}
          onClick={() => onChange(tab.key)}
        >
          {tab.label}
          <Tag
            color={activeKey === tab.key ? 'blue' : 'default'}
            className={styles.padded}
          >
            {tab.count}
          </Tag>
        </div>
      ))}
    </div>
  );
}

// ===================== 子组件：任务卡片 =====================

function TaskCard({ task }: { task: TaskCardData }) {
  const statusInfo = TASK_STATUS_MAP[task.status];

  return (
    <div
      style={CARD_STYLE}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)'; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.boxShadow = 'none'; }}
    >
      {/* 头部：分类标签 + 状态徽章 */}
      <div className={styles.flexCenter}>
        <Tag
          className={styles.padded2}
        >
          {task.categoryLabel}
        </Tag>
        <Tag
          color={statusInfo.color}
          className={styles.padded3}
        >
          {statusInfo.label}
        </Tag>
      </div>

      {/* 产品名称 */}
      <div className={styles.weight500}>
        {task.productName}
      </div>

      {/* 规格尺寸列表 */}
      <div className={styles.mb12}>
        {task.specs.map((spec, idx) => (
          <div key={idx} className={styles.colored}>
            {spec.dimension}({spec.quantity})
            {idx < task.specs.length - 1 ? ' | ' : ''}
          </div>
        ))}
      </div>

      {/* 统计指标行 */}
      <div className={styles.flexRow}>
        <div className={styles.styled}>
          <div style={METRIC_LABEL_STYLE}>组</div>
          <div style={METRIC_VALUE_STYLE}>{task.groupCount}</div>
        </div>
        <div className={styles.styled2}>
          <div style={METRIC_LABEL_STYLE}>片</div>
          <div style={METRIC_VALUE_STYLE}>{task.pieceCount}</div>
        </div>
        <div className={styles.styled2}>
          <div style={METRIC_LABEL_STYLE}>面积(m²)</div>
          <div style={METRIC_VALUE_STYLE}>{task.area.toFixed(1)}</div>
        </div>
        <div className={styles.styled2}>
          <div style={METRIC_LABEL_STYLE}>被频</div>
          <div style={METRIC_VALUE_STYLE}>{task.frequency}</div>
        </div>
      </div>

      {/* 底部：包号 */}
      <div className={styles.colored2}>
        #{task.packageNo}
      </div>
    </div>
  );
}

// ===================== 主组件 =====================

// TODO: 替换为 useQuery 接入真实 API
export default function BoardOverviewPage() {
  const [activeProcess, setActiveProcess] = useState<string>('');

  const tabs = useMemo(() => MOCK_TABS, []);
  const allTasks = useMemo(() => MOCK_TASKS, []);

  const totalCount = allTasks.length;

  const filteredTasks = useMemo(() => {
    if (activeProcess === '') return allTasks;
    return allTasks.filter((t) => t.processKey === activeProcess);
  }, [activeProcess, allTasks]);

  return (
    <div className={styles.flexCol}>
      {/* 工序标签栏 */}
      <ProcessTabBar
        tabs={tabs}
        activeKey={activeProcess}
        onChange={setActiveProcess}
        totalCount={totalCount}
      />

      {/* 卡片网格区域 */}
      <div className={styles.styled3}>
        {filteredTasks.length === 0 ? (
          <div className={styles.flexCenter2}>
            <Empty description="暂无生产任务" />
          </div>
        ) : (
          <div
            className={styles.gridContainer}
          >
            {filteredTasks.map((task) => (
              <TaskCard key={task.id} task={task} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
