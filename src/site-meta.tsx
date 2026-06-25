import type { SubAppMeta, MenuGroup } from '@pane/web-core';
import { buildRouteFns, menuItem } from '@pane/web-core';
import {
  BarChartOutlined,
  CheckCircleOutlined,
  CodeOutlined,
  CreditCardOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  DollarOutlined,
  InboxOutlined,
  PartitionOutlined,
  RocketOutlined,
  SafetyOutlined,
  SettingOutlined,
  ShoppingCartOutlined,
  SolutionOutlined,
  SyncOutlined,
  UserOutlined,
} from '@ant-design/icons';
import React from 'react';

import { pages, allPages } from './shell-pages';

const { pathToTab, tabToPath } = buildRouteFns(allPages);

// 图标颜色由 SideMenu siderTheme 的 darkItemColor token 统一控制

export const mdmMeta: SubAppMeta = (() => {
  const originalMenuGroups: MenuGroup[] = [
    // ── ① 仪表盘（Dashboard） ── 一级菜单，点击直接打开页面
    {
      key: 'dashboard',
      label: '仪表盘',
      icon: <DashboardOutlined />,
      scope: 'platform',
      items: [],
      tab: { key: 'dashboard', label: '仪表盘', componentKey: 'DashboardPage' },
    },

    // ── 订阅管理（Billing / Platform Ops） ── 一级菜单，点击直接打开页面
    {
      key: 'billing',
      label: '订阅管理',
      icon: <CreditCardOutlined />,
      scope: 'platform',
      items: [],
      tab: { key: 'billing/management', label: '订阅管理', componentKey: 'SubscriptionManagementPage' },
    },

    // ── ② IAM（身份与权限） ── 一级入口，页面内以 CapsuleTabs 切换用户管理/操作日志
    {
      key: 'iam',
      label: '身份/访问',
      icon: <SafetyOutlined />,
      scope: 'platform',
      items: [],
      tab: { key: 'iam', label: '身份/访问', componentKey: 'UsersPage' },
    },

    // ── ②-b 流程状态（流程定义 + 生命周期观测）── 一级入口，页面内以 CapsuleTabs 切换
    {
      key: 'process-status',
      label: '流程状态',
      icon: <PartitionOutlined />,
      scope: 'platform',
      items: [],
      tab: { key: 'process-status', label: '流程状态', componentKey: 'ProcessStatusPage' },
    },

    // ── ②-c 平台主数据（原平台 MDM 管理）── 一级入口
    {
      key: 'platform-master-data',
      label: '平台主数据',
      icon: <DatabaseOutlined />,
      scope: 'platform',
      items: [],
      tab: { key: 'mdm-management', label: '平台主数据', componentKey: 'PlatformMdmManagementPage' },
    },

    // ── ②-d 系统工具（System Tools） ──
    {
      key: 'system-tools',
      label: '系统工具',
      icon: <CodeOutlined />,
      scope: 'platform',
      items: [],
      tab: { key: 'mdm/system-tools', label: '系统工具', componentKey: 'SystemToolsPage' },
    },

    // ── ③ 运营看板 (Biz-Ops) ── 一级入口，页面内以 CapsuleTabs 切换
    {
      key: 'biz-ops',
      label: '运营看板',
      icon: <BarChartOutlined />,
      scope: 'tenant',
      items: [],
      tab: { key: 'biz-ops', label: '运营看板', componentKey: 'BizOpsWorkbenchPage' },
    },

    // ── ④ 销售管理 (OMS) ──
    {
      key: 'oms',
      label: '销售管理',
      icon: <UserOutlined />,
      scope: 'tenant',
      items: [
        menuItem(pages, 'OrderCenterPage'),
        menuItem(pages, 'BusinessConfigPage'),
      ],
    },

    // ── ④-b 采购管理 (Procurement) ──
    {
      key: 'procurement',
      label: '采购管理',
      icon: <ShoppingCartOutlined />,
      scope: 'tenant',
      items: [
        menuItem(pages, 'PurchaseOrdersPage'),
        menuItem(pages, 'PurchaseReceivingPage'),
        menuItem(pages, 'PurchaseReceiptsPage'),
        menuItem(pages, 'PurchaseReturnsPage'),
      ],
    },

    // ── ⑤ 生产管理 (PMS) ──
    {
      key: 'pms',
      label: '生产管理',
      icon: <SyncOutlined />,
      scope: 'tenant',
      items: [
        menuItem(pages, 'ProductionOrdersWorkstationPage'),
        menuItem(pages, 'SchedulingExecutionWorkstationPage'),
        menuItem(pages, 'ProductionConfigWorkstationPage'),
        menuItem(pages, 'BoardWorkstationPage'),
        menuItem(pages, 'ProjectProgressPage'),
      ],
    },

    // ── ⑥ 仓储管理 (WMS) ──
    {
      key: 'wms',
      label: '仓储管理',
      icon: <InboxOutlined />,
      scope: 'tenant',
      items: [
        menuItem(pages, 'OutboundFulfillmentPage'),
        menuItem(pages, 'LogisticsTrackingPage'),
        menuItem(pages, 'InventoryCenterPage'),
        menuItem(pages, 'PackagingManagementPage'),
        menuItem(pages, 'FinanceSettlementPage'),
        menuItem(pages, 'CostRollupPage'),
        menuItem(pages, 'InventoryValuationPage'),
      ],
    },

    // ── ⑦ 财务管理 (Finance) ──
    {
      key: 'finance',
      label: '财务管理',
      icon: <DollarOutlined />,
      scope: 'tenant',
      items: [
        menuItem(pages, 'ReceivableBillsPage'),
        menuItem(pages, 'PayableBillsPage'),
        menuItem(pages, 'PartnerLedgersPage'),
        menuItem(pages, 'SupplierLedgersPage'),
        menuItem(pages, 'AccountsReceivablePayablePage'),
        menuItem(pages, 'AccountManagementPage'),
      ],
    },

    // ── ⑧ 基础数据（Tenant MDM）──
    {
      key: 'tenant-mdm',
      label: '基础数据',
      icon: <SettingOutlined />,
      scope: 'tenant',
      items: [
        menuItem(pages, 'ProductDataPage'),
        menuItem(pages, 'OrderStampWorkstationPage'),
        menuItem(pages, 'OrganizationSettingsPage'),
      ],
    },

    // ── ⑨ OA 办公（审批工作台 + 流程配置聚合页）──
    {
      key: 'oa',
      label: 'OA办公',
      icon: <SolutionOutlined />,
      scope: 'tenant',
      items: [],
      tab: { key: 'oa', label: 'OA办公', componentKey: 'OaWorkbenchPage' },
    },

    // ── ⓯ 质量管理（QM / Quality Management）── 一级菜单，页面内以 CapsuleTabs 切换
    {
      key: 'qm',
      label: '质量管理',
      icon: <CheckCircleOutlined />,
      scope: 'tenant',
      items: [],
      tab: { key: 'qm', label: '质量管理', componentKey: 'QmWorkbenchPage' },
    },

    // ── ⑯ 发布运维（Release Ops）── 一级入口，页面内以 CapsuleTabs 切换金丝雀策略/功能开关/部署历史
    {
      key: 'release-ops',
      label: '发布运维',
      icon: <RocketOutlined />,
      scope: 'platform',
      items: [],
      tab: { key: 'release-ops', label: '发布运维', componentKey: 'CanaryStrategiesPage' },
    },
  ];

  // ── UI 工坊：镜像菜单组（供工坊 layout 覆盖侧边栏用） ──
return {
    systemCode: 'mdm',
    menuGroups: originalMenuGroups,
    pathToTab,
    tabToPath,
    pageComponents: Object.entries(allPages).map(([key, desc]) => ({
      key,
      importPath: key,
      ...('hasIdParam' in desc && desc.hasIdParam ? { hasIdParam: true } : {}),
    })),
  } satisfies SubAppMeta;
})();
