/**
 * 模板注册表 —— 将模板名映射到组件 + 主题生成器。
 *
 * 业务侧通过 EmailService.sendTemplate(name, data) 调用，
 * 此文件保证模板名与 Props 类型在编译期严格对齐（TemplatePropsMap）。
 */
import type * as React from 'react';
import { EMAIL_TEMPLATES } from '../email.constants';
import {
  AccountVerificationEmail,
  accountVerificationSubject,
  type AccountVerificationEmailProps,
} from './account-verification';
import {
  ApprovalReminderEmail,
  approvalReminderSubject,
  type ApprovalReminderEmailProps,
} from './approval-reminder';
import {
  PasswordResetEmail,
  passwordResetSubject,
  type PasswordResetEmailProps,
} from './password-reset';

/** 模板名 → Props 类型的映射 —— 编译期类型安全的核心 */
export interface TemplatePropsMap {
  [EMAIL_TEMPLATES.PASSWORD_RESET]: PasswordResetEmailProps;
  [EMAIL_TEMPLATES.ACCOUNT_VERIFICATION]: AccountVerificationEmailProps;
  [EMAIL_TEMPLATES.APPROVAL_REMINDER]: ApprovalReminderEmailProps;
}

export type TemplateName = keyof TemplatePropsMap;

/** 单个模板的注册项 */
interface TemplateEntry<P> {
  /** 渲染组件 —— 接收 props 返回 React 元素 */
  render: (props: P) => React.ReactElement;
  /** 主题生成器 —— 允许根据 props 动态生成主题 */
  subject: (props: P) => string;
}

/**
 * 模板注册表（编译期类型保证：每个 key 对应正确 Props 的 Entry）。
 *
 * 新增模板必须：
 * 1. 在 EMAIL_TEMPLATES 常量中添加枚举值
 * 2. 在 TemplatePropsMap 中扩展类型映射
 * 3. 在此处注册组件 + 主题生成器
 */
export const TEMPLATE_REGISTRY: {
  [K in TemplateName]: TemplateEntry<TemplatePropsMap[K]>;
} = {
  [EMAIL_TEMPLATES.PASSWORD_RESET]: {
    render: PasswordResetEmail,
    subject: passwordResetSubject,
  },
  [EMAIL_TEMPLATES.ACCOUNT_VERIFICATION]: {
    render: AccountVerificationEmail,
    subject: accountVerificationSubject,
  },
  [EMAIL_TEMPLATES.APPROVAL_REMINDER]: {
    render: ApprovalReminderEmail,
    subject: approvalReminderSubject,
  },
};

export {
  PasswordResetEmail,
  passwordResetSubject,
  type PasswordResetEmailProps,
  AccountVerificationEmail,
  accountVerificationSubject,
  type AccountVerificationEmailProps,
  ApprovalReminderEmail,
  approvalReminderSubject,
  type ApprovalReminderEmailProps,
};
