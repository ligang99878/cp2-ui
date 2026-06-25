/**
 * 编辑流程定义路由页（/workflow/definitions/[id]/edit）
 *
 * Client Component：接收 params 并渲染 ProcessDesignerPage。
 */

import React from 'react';

import { ProcessDesignerPage } from '../../components/ProcessDesigner';

interface EditClientProps {
  params: Promise<{ id: string }>;
}

export default function EditClient({ params }: EditClientProps) {
  // 在 Client Component 中异步解析 params
  const [id, setId] = React.useState<string>('');
  React.useEffect(() => {
    params.then(({ id }) => setId(id));
  }, [params]);

  if (!id) return null;
  return <ProcessDesignerPage mode="edit" definitionId={id} />;
}
