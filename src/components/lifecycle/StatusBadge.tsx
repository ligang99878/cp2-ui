import type { LifecycleDefinition } from '@pane-mdg/shared';
import { Tag } from 'antd';

interface StatusBadgeProps {
  /** 实体的生命周期定义（lifecycle definition） */
  definition: LifecycleDefinition;
  /** 当前状态值 */
  value: string | undefined | null;
}

/**
 * StatusBadge — 统一状态徽章组件
 *
 * 根据 LifecycleDefinition 中的 states 配置自动渲染颜色（color）与中文标签（label）。
 * 当传入的状态值在定义中找不到时，回退渲染原始字符串。
 */
export function StatusBadge({ definition, value }: StatusBadgeProps) {
  if (!value) return null;

  const stateConfig = definition.states[value];
  if (!stateConfig) {
    return <Tag>{value}</Tag>;
  }

  return <Tag color={stateConfig.color ?? 'default'}>{stateConfig.label}</Tag>;
}
