import {
  AppstoreAddOutlined,
  AppstoreOutlined,
  AuditOutlined,
  BarChartOutlined,
  BranchesOutlined,
  CalendarOutlined,
  CarOutlined,
  ClockCircleOutlined,
  CoffeeOutlined,
  DesktopOutlined,
  DollarOutlined,
  EditOutlined,
  EllipsisOutlined,
  ExportOutlined,
  FileDoneOutlined,
  FileProtectOutlined,
  FileTextOutlined,
  FormOutlined,
  FundOutlined,
  GiftOutlined,
  IdcardOutlined,
  InboxOutlined,
  MedicineBoxOutlined,
  MoneyCollectOutlined,
  RestOutlined,
  RiseOutlined,
  RocketOutlined,
  SafetyCertificateOutlined,
  SendOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
  ShoppingOutlined,
  SolutionOutlined,
  SwapOutlined,
  TeamOutlined,
  TransactionOutlined,
  UserAddOutlined,
  UserDeleteOutlined,
  UserSwitchOutlined,
} from '@ant-design/icons';
import { Spin } from 'antd';

import { useRouter } from '@/lib/next-compat';
import React, { useState } from 'react';

import styles from './SubmitPanel.module.css';
import { designTokens, PaneCard } from '@pane/web-core';

/** 子类型卡片配置（subtype card configuration） */
interface SubTypeCard {
  key: string;
  label: string;
  href: string;
  color: string;
  icon: React.ReactNode;
}

/** 申请分组配置（application group configuration） */
interface ApplicationGroup {
  title: string;
  icon: React.ReactNode;
  color: string;
  items: SubTypeCard[];
}

const APPLICATION_GROUPS: ApplicationGroup[] = [
  {
    title: '请假申请',
    icon: <CalendarOutlined />,
    color: designTokens.blue60,
    items: [
      { key: 'ANNUAL', label: '年假', href: '/oa/submit/leave', color: designTokens.blue60, icon: <CalendarOutlined /> },
      { key: 'PERSONAL', label: '事假', href: '/oa/submit/leave', color: designTokens.blue60, icon: <FormOutlined /> },
      { key: 'SICK', label: '病假', href: '/oa/submit/leave', color: designTokens.blue60, icon: <MedicineBoxOutlined /> },
      { key: 'COMPENSATORY', label: '调休', href: '/oa/submit/leave', color: designTokens.blue60, icon: <RestOutlined /> },
    ],
  },
  {
    title: '考勤管理',
    icon: <ClockCircleOutlined />,
    color: designTokens.brand40,
    items: [
      { key: 'OVERTIME', label: '加班申请', href: '/oa/submit/attendance', color: designTokens.brand40, icon: <ClockCircleOutlined /> },
      { key: 'MAKEUP_CLOCK', label: '补卡申请', href: '/oa/submit/attendance', color: designTokens.brand40, icon: <EditOutlined /> },
      { key: 'OUTING', label: '外出申请', href: '/oa/submit/attendance', color: designTokens.brand40, icon: <ExportOutlined /> },
      { key: 'BUSINESS_TRIP', label: '出差申请', href: '/oa/submit/attendance', color: designTokens.brand40, icon: <CarOutlined /> },
      { key: 'SHIFT_CHANGE', label: '换班申请', href: '/oa/submit/attendance', color: designTokens.brand40, icon: <UserSwitchOutlined /> },
    ],
  },
  {
    title: '日常报销',
    icon: <DollarOutlined />,
    color: designTokens.supportSuccess,
    items: [
      { key: 'OFFICE', label: '办公用品', href: '/oa/submit/expense', color: designTokens.supportSuccess, icon: <GiftOutlined /> },
      { key: 'TRAVEL', label: '差旅报销', href: '/oa/submit/expense', color: designTokens.supportSuccess, icon: <CarOutlined /> },
      { key: 'ENTERTAINMENT', label: '招待费', href: '/oa/submit/expense', color: designTokens.supportSuccess, icon: <CoffeeOutlined /> },
      { key: 'OTHER', label: '其他', href: '/oa/submit/expense', color: designTokens.supportSuccess, icon: <EllipsisOutlined /> },
    ],
  },
  {
    title: '财务审批',
    icon: <TransactionOutlined />,
    color: designTokens.brand50,
    items: [
      { key: 'PAYMENT', label: '付款申请', href: '/oa/submit/finance', color: designTokens.brand50, icon: <TransactionOutlined /> },
      { key: 'LOAN', label: '借款申请', href: '/oa/submit/finance', color: designTokens.brand50, icon: <MoneyCollectOutlined /> },
      { key: 'INVOICE', label: '开票申请', href: '/oa/submit/finance', color: designTokens.brand50, icon: <FileTextOutlined /> },
      { key: 'BUDGET', label: '预算申请', href: '/oa/submit/finance', color: designTokens.brand50, icon: <FundOutlined /> },
    ],
  },
  {
    title: '离职申请',
    icon: <UserDeleteOutlined />,
    color: designTokens.supportWarning,
    items: [
      { key: 'VOLUNTARY', label: '主动离职', href: '/oa/submit/resignation', color: designTokens.supportWarning, icon: <UserDeleteOutlined /> },
      { key: 'MUTUAL', label: '协商离职', href: '/oa/submit/resignation', color: designTokens.supportWarning, icon: <TeamOutlined /> },
    ],
  },
  {
    title: '人事行政',
    icon: <UserAddOutlined />,
    color: designTokens.colorPurple,
    items: [
      { key: 'ONBOARDING', label: '入职申请', href: '/oa/submit/hr', color: designTokens.colorPurple, icon: <UserAddOutlined /> },
      { key: 'REGULARIZATION', label: '转正申请', href: '/oa/submit/hr', color: designTokens.colorPurple, icon: <SafetyCertificateOutlined /> },
      { key: 'TRANSFER', label: '调岗申请', href: '/oa/submit/hr', color: designTokens.colorPurple, icon: <BranchesOutlined /> },
      { key: 'SALARY_ADJUST', label: '加薪申请', href: '/oa/submit/hr', color: designTokens.colorPurple, icon: <RiseOutlined /> },
      { key: 'CERTIFICATE', label: '证明开具', href: '/oa/submit/hr', color: designTokens.colorPurple, icon: <FileProtectOutlined /> },
      { key: 'SEAL', label: '用印申请', href: '/oa/submit/hr', color: designTokens.colorPurple, icon: <AuditOutlined /> },
    ],
  },
  {
    title: '行政办公',
    icon: <InboxOutlined />,
    color: designTokens.gray70,
    items: [
      { key: 'REQUISITION', label: '物品领用', href: '/oa/submit/admin', color: designTokens.gray70, icon: <InboxOutlined /> },
      { key: 'MEETING_ROOM', label: '会议室预定', href: '/oa/submit/admin', color: designTokens.gray70, icon: <DesktopOutlined /> },
      { key: 'VEHICLE', label: '车辆使用', href: '/oa/submit/admin', color: designTokens.gray70, icon: <SendOutlined /> },
      { key: 'VISITOR', label: '访客邀请', href: '/oa/submit/admin', color: designTokens.gray70, icon: <SolutionOutlined /> },
      { key: 'BUSINESS_CARD', label: '名片印刷', href: '/oa/submit/admin', color: designTokens.gray70, icon: <IdcardOutlined /> },
    ],
  },
  {
    title: '通用审批',
    icon: <AppstoreOutlined />,
    color: designTokens.blue50,
    items: [
      { key: 'GENERAL', label: '通用审批', href: '/oa/submit/general', color: designTokens.blue50, icon: <AppstoreAddOutlined /> },
      { key: 'CONTRACT', label: '合同审批', href: '/oa/submit/general', color: designTokens.blue50, icon: <FileDoneOutlined /> },
      { key: 'PURCHASE', label: '采购申请', href: '/oa/submit/general', color: designTokens.blue50, icon: <ShopOutlined /> },
      { key: 'WORK_REPORT', label: '工作汇报', href: '/oa/submit/general', color: designTokens.blue50, icon: <BarChartOutlined /> },
    ],
  },
];

/**
 * 发起申请面板（submit panel）
 * 展示按业务类型分组的申请入口卡片，点击卡片跳转到对应的表单页面。
 */
export function SubmitPanel() {
  const router = useRouter();
  // 即时反馈（instant feedback）：仅记录最近一次点击的 href（链接），
  // 用于在被点击的卡片上展示 Spin（加载圈），避免点击后短时间内无任何可见反馈。
  //
  // 注意：此处不再使用 useTransition（过渡）+ if (isPending) return 闸门。
  // 原因：本应用的 shell（外壳）DashboardLayout 采用 "已打开 tab 同时挂载、display 切换" 的机制，
  // 导航到 /oa/submit/leave 后 SubmitPanel 不会被卸载（仅被隐藏），
  // 一旦 useTransition 的 isPending 在某次导航后未能可靠归零，
  // 后续所有卡片点击都会被 isPending 闸门挡掉，表现为 "点击无响应"。
  // 因此回归到与 MyApplicationsPanel 一致的直接 router.push（路由推送）模式。
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  /**
   * 点击卡片时跳转到对应表单页，并将子类型 key（如 'ANNUAL'）作为查询参数 `type` 附加到 href（链接）上，
   * 以便目标表单页通过 useSearchParams（搜索参数 hook）读取并预选对应的类型字段。
   */
  const handleClick = (item: SubTypeCard) => {
    const targetHref = `${item.href}?type=${encodeURIComponent(item.key)}`;
    setPendingHref(targetHref);
    router.push(targetHref);
  };

  return (
    <div className={styles.submitPanel}>
      {APPLICATION_GROUPS.map((group) => (
        <PaneCard
          key={group.title}
          variant="outlined"
          className={styles.groupCard}
          title={
            <div className={styles.groupHeader}>
              <span
                className={styles.groupHeaderBar}
                style={{ backgroundColor: group.color }}
              />
              <span className={styles.groupIcon} style={{ color: group.color }}>
                {group.icon}
              </span>
              <span className={styles.groupTitle}>{group.title}</span>
            </div>
          }
        >
          <div className={styles.subTypeGrid}>
            {group.items.map((item) => {
              const targetHref = `${item.href}?type=${encodeURIComponent(item.key)}`;
              const cardLoading = pendingHref === targetHref;
              return (
                <PaneCard
                  key={item.key}
                  hoverable
                  variant="outlined"
                  className={styles.subTypeCard}
                  styles={{ body: { padding: '16px', minHeight: 80, display: 'flex', alignItems: 'center', justifyContent: 'center' } }} // 小卡片样式
                  onClick={() => handleClick(item)}
                >
                  <div className={styles.subTypeCardInner}>
                    {cardLoading ? (
                      <Spin size="small" />
                    ) : (
                      <span
                        className={styles.subTypeIcon}
                        style={{ color: item.color }}
                      >
                        {item.icon}
                      </span>
                    )}
                    <span className={styles.subTypeLabel}>{item.label}</span>
                  </div>
                </PaneCard>
              );
            })}
          </div>
        </PaneCard>
      ))}
    </div>
  );
}
