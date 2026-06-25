/**
 * 新建流程定义路由页（/workflow/definitions/new）
 *
 * Server Component 外壳：直接渲染 ProcessDesignerPage（'use client' 客户端组件）。
 * 不需要服务端数据预取，所有交互在客户端组件内完成。
 */

import { ProcessDesignerPage } from '../components/ProcessDesigner';

export default function NewWorkflowDefinitionPage() {
  return <ProcessDesignerPage mode="create" />;
}
