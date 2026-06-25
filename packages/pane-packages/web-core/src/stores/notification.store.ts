import { create } from 'zustand';

/** SSE 推送的通知消息 */
export interface MdmNotification {
  notificationId: string;
  tenantId: string;
  title: string;
  message: string | null;
  severity: string;
  entityType: string;
  entityId: string;
  action: string;
  unreadCount: number;
  receivedAt: string;
}

interface NotificationState {
  /** 最近的通知列表（内存中保留最新 50 条） */
  notifications: MdmNotification[];
  /** 未读计数 */
  unreadCount: number;
  /** SSE 连接状态 */
  connected: boolean;
  /** 下拉面板是否展开 */
  popoverOpen: boolean;

  /** 添加一条新通知 */
  addNotification: (notification: MdmNotification) => void;
  /** 更新未读计数 */
  setUnreadCount: (count: number) => void;
  /** 标记为已连接/断开 */
  setConnected: (connected: boolean) => void;
  /** 控制下拉面板 */
  setPopoverOpen: (open: boolean) => void;
  /** 清空所有通知（标记全部已读后） */
  clearNotifications: () => void;
  /** 移除单条通知 */
  removeNotification: (notificationId: string) => void;
}

const MAX_NOTIFICATIONS = 50;

export const useNotificationStore = create<NotificationState>()((set) => ({
  notifications: [],
  unreadCount: 0,
  connected: false,
  popoverOpen: false,

  addNotification: (notification) =>
    set((state) => ({
      notifications: [notification, ...state.notifications].slice(0, MAX_NOTIFICATIONS),
      unreadCount: notification.unreadCount,
    })),

  setUnreadCount: (count) => set({ unreadCount: count }),

  setConnected: (connected) => set({ connected }),

  setPopoverOpen: (open) => set({ popoverOpen: open }),

  clearNotifications: () => set({ notifications: [], unreadCount: 0 }),

  removeNotification: (notificationId) =>
    set((state) => ({
      notifications: state.notifications.filter((n) => n.notificationId !== notificationId),
    })),
}));
