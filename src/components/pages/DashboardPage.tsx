import { TeamOutlined, BankOutlined, AppstoreOutlined, ToolOutlined } from '@ant-design/icons';
import { Spin, designTokens, useAuthStore, useDomainStore, useTabStore, PaneCard } from '@pane/web-core';
import { Button } from 'antd';
import React from 'react';

import styles from './DashboardPage.module.css';

import { useDashboardStatsQuery, useOperationsStatsQuery } from '@/hooks/pages/useDashboardQueries';

// ── 时段问候函数（根据当前小时返回中文问候） ──
const getGreeting = (): string => {
  const hour = new Date().getHours(); // 当前小时（0-23）
  if (hour < 12) return '早上好'; // Morning greeting (早上好)
  if (hour < 18) return '下午好'; // Afternoon greeting (下午好)
  return '晚上好'; // Evening greeting (晚上好)
};

// ── 快速访问卡片配置（颜色对齐新设计：绿/蓝/琥珀/青） ──
interface QuickAccessItem {
  key: string; // Tab 唯一标识
  label: string; // 显示标签
  componentKey: string; // shell-pages 中的组件键名
  icon: React.ReactNode; // 图标节点（颜色由父容器 color 继承）
  iconBg: string; // 图标方块背景色
  iconColor: string; // 图标方块前景色
}

const quickAccessItems: QuickAccessItem[] = [
  {
    key: 'users',
    label: '用户管理',
    componentKey: 'UsersPage',
    icon: <TeamOutlined className={styles.text16} />,
    iconBg: 'rgba(22, 163, 74, 0.10)',
    iconColor: designTokens.supportSuccess
  },
  {
    key: 'tenants',
    label: '租户管理',
    componentKey: 'TenantsPage',
    icon: <BankOutlined className={styles.text16} />,
    iconBg: 'rgba(37, 99, 235, 0.10)',
    iconColor: designTokens.blue60
  },
  {
    key: 'items',
    label: '物料定义',
    componentKey: 'ItemsPage',
    icon: <AppstoreOutlined className={styles.text16} />,
    iconBg: 'rgba(217, 119, 6, 0.10)',
    iconColor: designTokens.supportWarning
  },
  {
    key: 'system-tools',
    label: '系统工具',
    componentKey: 'SystemToolsPage',
    icon: <ToolOutlined className={styles.text16} />,
    iconBg: 'rgba(13, 148, 136, 0.10)',
    iconColor: designTokens.supportSuccess
  }
];

/** 统计数据格式化：加载中显示 Spin，错误或无数据显示 "--"，正常显示数值（Format stat value with loading/error/data states） */
const formatStat = (value: number | undefined, loading: boolean, hasError: boolean): React.ReactNode => {
  if (loading) return <Spin size='small' />;
  if (hasError || value === undefined) return '--';
  return value;
};

// ── 数据资产单元格类型定义 ──
interface DataAssetItem {
  label: string;
  value: number | undefined;
}

const AdminDashboardPage: React.FC = () => {
  const { data: stats, isLoading, isError } = useDashboardStatsQuery(); // 仪表盘统计数据
  useOperationsStatsQuery(); // 运营统计（保留 hook 调用，数据未在当前布局使用）
  const openTab = useTabStore((s) => s.openTab); // Tab 导航方法
  const user = useAuthStore((s) => s.user); // 当前登录用户
  const activeDomain = useDomainStore((s) => s.activeDomain); // 当前域：'platform' | 'tenant' | null

  // ── 系统健康状态判定（同步成功率 > 90% 视为正常；API 不可用时视为异常） ──
  const syncRate = stats?.governance.recentSyncSuccessRate ?? 100;
  const isSystemHealthy = !isError && syncRate > 90; // API 错误时标记为异常（Mark unhealthy when API fails）

  // ── 用户显示名称 ──
  const displayName: string = user?.realName || user?.username || '管理员';

  // ── 租户域：简洁欢迎视图（Tenant Domain: Minimal Welcome View，本次视觉重设计未涉及） ──
  if (activeDomain === 'tenant') {
    return (
      <div className={styles.flexCol}>
        <PaneCard
          style={{ textAlign: 'center', maxWidth: 480, width: '100%' }}
          styles={{ body: { padding: `${designTokens.spacing07}px ${designTokens.spacing08}px` } }}
        >
          <div
            style={{
              fontSize: 22,
              fontWeight: designTokens.fontWeightSemibold,
              color: designTokens.textPrimary,
              marginBottom: designTokens.spacing03
            }}
          >
            欢迎回来，{displayName}
          </div>
          <div style={{ fontSize: designTokens.fontSizeBody, color: designTokens.textHelper }}>
            请从左侧菜单选择功能模块开始使用
          </div>
        </PaneCard>
      </div>
    );
  }

  // ── 主数据资产 13 项（顺序与设计稿一致） ──
  const dataAssets: DataAssetItem[] = [
    { label: '物料', value: stats?.instances.Item },
    { label: '物料分类', value: stats?.instances.categories },
    { label: '属性', value: stats?.characteristics.total },
    { label: '计量单位', value: stats?.unitsOfMeasure },
    { label: '单位换算', value: stats?.instances.UnitConversion },
    { label: 'BOM', value: stats?.boms.total },
    { label: '工序', value: stats?.instances.Operation },
    { label: '工序分类', value: stats?.instances.OperationType },
    { label: '工作中心', value: stats?.instances.WorkCenter },
    { label: '工作中心分类', value: stats?.instances.WorkCenterType },
    { label: '设备', value: stats?.instances.Equipment },
    { label: '设备分类', value: stats?.instances.EquipmentType }
  ];

  // 4 列布局：最后一行起始下标用于关闭其下边框
  const columnCount = 4;
  const lastRowStart = Math.floor((dataAssets.length - 1) / columnCount) * columnCount;

  // ── 平台域：完整欢迎枢纽四段式布局（Platform Domain: Full Welcome Hub） ──
  return (
    <div className={styles.styled}>
      {/* 仅本页生效的 keyframe（呼吸发光）— React 内联 style 不支持 @keyframes，故用 <style> 注入 */}
      <style>{`
        :root { --bg-glass: rgba(255, 255, 255, 0.72); }
        @keyframes mdg-dashboard-pulse-glow {
          0%, 100% { box-shadow: 0 0 6px rgba(74, 222, 128, 0.4); }
          50%      { box-shadow: 0 0 12px rgba(74, 222, 128, 0.8); }
        }
      `}</style>

      <div className={styles.padded}>
        {/* ═══ ① 欢迎横幅（Welcome Banner，玻璃质感 glassmorphism 效果） ═══ */}
        <PaneCard className={styles.mb24} styles={{ body: { padding: '28px 32px' } }}>
          {/* 径向渐变光晕叠加（保留淡绿色品牌提示，避免在白色背景上过于厚重） */}
          <div aria-hidden className={styles.styled2} />
          {/* 六边形网格 + 电路节点装饰 SVG（右侧 300px 宽，opacity 0.6） */}
          <svg
            viewBox='0 0 300 120'
            preserveAspectRatio='xMaxYMid slice'
            xmlns='http://www.w3.org/2000/svg'
            aria-hidden
            className={styles.styled3}
          >
            <defs>
              <pattern id='mdg-hex-sm' x='0' y='0' width='30' height='34' patternUnits='userSpaceOnUse'>
                <polygon
                  points='15,1 29,9 29,25 15,33 1,25 1,9'
                  fill='none'
                  stroke='rgba(0, 135, 107, 0.08)'
                  strokeWidth='0.5'
                />
              </pattern>
            </defs>
            <rect width='100%' height='100%' fill='url(#mdg-hex-sm)' />
            <g stroke='rgba(0, 135, 107, 0.1)' strokeWidth='0.7' fill='none' strokeLinecap='round'>
              <polyline points='50,25 110,50 180,35 260,60' />
              <polyline points='110,50 90,85 150,100 220,80' />
            </g>
            <g fill='rgba(0, 135, 107, 0.16)' stroke='none'>
              <circle cx='110' cy='50' r='2.5' />
              <circle cx='180' cy='35' r='2' />
              <circle cx='150' cy='100' r='1.8' />
              <circle cx='260' cy='60' r='1.5' />
            </g>
          </svg>

          <div className={styles.flexCenter}>
            {/* 左侧：问候语 + 副标题 */}
            <div>
              {/* 问候语：白色背景下使用主文字色（primary text） */}
              <div className={styles.weight650}>
                {getGreeting()}，{displayName}
              </div>
              {/* 副标题：辅助文字色（helper text） */}
              <div className={styles.colored}>MDG 主数据治理平台 · 欢迎回来</div>
            </div>
            {/* 右侧：呼吸发光状态点 + 状态文字 */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: designTokens.spacing025,
                fontSize: designTokens.fontSizeCaption,
                fontWeight: designTokens.fontWeightMedium,
                // 白色背景下使用更深的颜色以保证对比度（contrast）
                color: isSystemHealthy ? designTokens.supportSuccess : designTokens.supportError
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: isSystemHealthy ? designTokens.supportSuccess : designTokens.supportError,
                  boxShadow: isSystemHealthy ? '0 0 8px rgba(34, 197, 94, 0.6)' : '0 0 8px rgba(239, 68, 68, 0.6)',
                  animation: isSystemHealthy ? 'mdg-dashboard-pulse-glow 2.5s ease-in-out infinite' : undefined,
                  display: 'inline-block'
                }}
              />
              {isSystemHealthy ? '系统正常' : '系统异常'}
            </div>
          </div>
        </PaneCard>
        <div className={styles.gridContainer}>
          <StatCard
            label='活跃租户'
            value={formatStat(stats?.governance.activeTenants, isLoading, isError)}
            valueColor={designTokens.supportSuccess}
            trend='在线'
            trendUp
          />
          <StatCard
            label='租户总数'
            value={formatStat(stats?.governance.totalTenants, isLoading, isError)}
            valueColor='designTokens.textPrimary'
            trend='已注册'
          />
          <StatCard
            label='物料定义'
            value={formatStat(stats?.instances.Item, isLoading, isError)}
            valueColor='designTokens.blue60'
            trend='项目'
          />
          <StatCard
            label='同步成功率'
            value={isLoading ? <Spin size='small' /> : isError ? '--' : `${syncRate}%`}
            valueColor={isError ? designTokens.textPlaceholder : designTokens.supportSuccess}
            trend='正常'
            trendUp
          />
        </div>

        {/* ═══ ③ 快捷操作（4 列） ═══ */}
        <div className={styles.gridContainer2}>
          {quickAccessItems.map((item) => (
            <ActionCard
              key={item.key}
              item={item}
              onClick={() => openTab({ key: item.key, label: item.label, componentKey: item.componentKey })}
            />
          ))}
        </div>

        {/* ═══ ④ 主数据资产（标题 + 4 列网格） ═══ */}
        <div>
          <div className={styles.flexCenter2}>
            <h2 className={styles.weight6502}>主数据资产</h2>
            <span className={styles.weight500}>查看全部</span>
          </div>
          <PaneCard className={styles.gridContainer3} styles={{ body: { padding: 0 } }}>
            {dataAssets.map((cell, idx) => (
              <DataCell
                key={cell.label}
                label={cell.label}
                value={formatStat(cell.value, isLoading, isError)}
                isZero={cell.value === 0}
                noRightBorder={(idx + 1) % columnCount === 0}
                noBottomBorder={idx >= lastRowStart}
              />
            ))}
          </PaneCard>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════
// ── 内部子组件（仅本页使用，集中管理 hover 状态以避免重复） ──
// ══════════════════════════════════════════════════════════════

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  valueColor: string;
  trend: string;
  trendUp?: boolean;
}

/** 统计卡片：标签 + 大号数值 + 趋势小字 */
const StatCard: React.FC<StatCardProps> = ({ label, value, valueColor, trend, trendUp }) => {
  return (
    <PaneCard
      hoverable
      styles={{ body: { padding: '16px 24px' } }}
    >
      <div className={styles.weight5002}>{label}</div>
      <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1, color: valueColor }}>
        {value}
      </div>
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: designTokens.spacing02,
          marginTop: designTokens.spacing03,
          fontSize: 11,
          fontWeight: designTokens.fontWeightMedium,
          color: trendUp ? designTokens.supportSuccess : designTokens.textPlaceholder
        }}
      >
        {trend}
      </div>
    </PaneCard>
  );
};

interface ActionCardProps {
  item: QuickAccessItem;
  onClick: () => void;
}

/** 快捷操作卡片：图标方块 + 文字标签，hover 上浮 + 阴影加深 */
const ActionCard: React.FC<ActionCardProps> = ({ item, onClick }) => {
  const [hovered, setHovered] = React.useState(false);
  return (
    <Button
      type='text'
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: designTokens.spacing04,
        padding: '14px 16px',
        background: 'var(--background)',
        border: `1px solid ${hovered ? designTokens.borderDefault : designTokens.borderDefault}`,
        borderRadius: 10,
        cursor: 'pointer',
        boxShadow: hovered
          ? '0 4px 12px rgba(0,49,83,0.08), 0 12px 32px rgba(15,22,30,0.10)'
          : '0 2px 6px rgba(0,49,83,0.04), 0 8px 24px rgba(15,22,30,0.06)',
        transform: hovered ? 'translateY(-1px)' : 'translateY(0)',
        transition: 'box-shadow 0.18s ease, border-color 0.18s ease, transform 0.14s ease',
        textAlign: 'left',
        font: 'inherit',
        height: 'auto'
      }}
    >
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: 9,
          background: item.iconBg,
          color: item.iconColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0
        }}
      >
        {item.icon}
      </div>
      <span className={styles.weight550}>{item.label}</span>
    </Button>
  );
};

interface DataCellProps {
  label: string;
  value: React.ReactNode;
  isZero: boolean;
  noRightBorder: boolean;
  noBottomBorder: boolean;
}

/** 数据资产单元格：label + 数值，零值灰显，hover 高亮浅灰底 */
const DataCell: React.FC<DataCellProps> = ({ label, value, isZero, noRightBorder, noBottomBorder }) => {
  const [hovered, setHovered] = React.useState(false);
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        padding: '18px 20px',
        borderRight: noRightBorder ? 'none' : '1px solid designTokens.layer01',
        borderBottom: noBottomBorder ? 'none' : '1px solid designTokens.layer01',
        background: hovered ? designTokens.layer01 : 'transparent',
        transition: 'background 0.12s ease'
      }}
    >
      <div className={styles.weight450}>{label}</div>
      <div
        style={{
          fontSize: 24,
          fontWeight: 700,
          letterSpacing: '-0.02em',
          lineHeight: 1,
          color: isZero ? designTokens.borderDefault : designTokens.textPrimary
        }}
      >
        {value}
      </div>
    </div>
  );
};

export default AdminDashboardPage;
