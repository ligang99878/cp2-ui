/**
 * 队列模块常量 —— 注入令牌与队列名称集中定义。
 */

/** QueueRegistry 注入令牌 —— Map<队列名, Queue 实例> */
export const QUEUE_REGISTRY = Symbol('QUEUE_REGISTRY');

/** 队列名称枚举 */
export const QUEUE_NAMES = {
  EMAIL: 'email-queue',
  EXPORT: 'export-queue',
  SYNC: 'sync-queue',
  /**
   * 支付完成补偿队列（payment completion queue）—— 由微信支付 webhook（回调）入队。
   * 处理器（Processor）位于 domains/billing/modules/payments/payment-completion.processor.ts。
   */
  PAYMENT_COMPLETION: 'payment-completion',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];
