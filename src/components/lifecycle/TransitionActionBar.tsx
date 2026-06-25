import { App, Button, Space, Popconfirm } from 'antd';

import { useAvailableTransitionsQuery, useTransitionMutation } from '@/hooks/useLifecycle';

interface TransitionActionBarProps {
  /** 实体类型标识（entity type） */
  entityType: string;
  /** 实体 ID */
  entityId: string;
  /** 转换成功后的回调（callback） */
  onSuccess?: () => void;
}

/**
 * TransitionActionBar — 统一操作按钮栏
 *
 * 根据实体当前状态与用户权限，自动渲染可用的状态转换按钮（available transitions）。
 * 需审批（requiresApproval）的操作会以 primary 按钮呈现，并在确认弹窗中提示。
 */
export function TransitionActionBar({ entityType, entityId, onSuccess }: TransitionActionBarProps) {
  const { message } = App.useApp();
  const { data: transitions, isLoading } = useAvailableTransitionsQuery(entityType, entityId);
  const { mutateAsync: executeTransition, isPending } = useTransitionMutation(entityType);

  if (isLoading || !transitions?.length) return null;

  const handleTransition = async (trigger: string) => {
    try {
      const result = await executeTransition({ entityId, trigger });
      if (result.pending) {
        message.info('已提交审批，请等待审批结果');
      } else {
        message['success']('操作成功');
      }
      onSuccess?.();
    } catch {
      message['error']('操作失败');
    }
  };

  return (
    <Space>
      {transitions.map((t) => (
        <Popconfirm
          key={t.trigger}
          title={`确认执行"${t.label}"？`}
          description={t.requiresApproval ? '此操作需要审批确认' : undefined}
          onConfirm={() => handleTransition(t.trigger)}
        >
          <Button type={t.requiresApproval ? 'primary' : 'default'} loading={isPending}>
            {t.label}
            {t.requiresApproval && ' (需审批)'}
          </Button>
        </Popconfirm>
      ))}
    </Space>
  );
}
