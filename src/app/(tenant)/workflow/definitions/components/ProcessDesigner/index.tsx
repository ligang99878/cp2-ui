/**
 * ProcessDesigner（流程设计器）模块导出入口
 *
 * - ProcessDesignerPage：全屏页面级容器（顶部栏 + 画布 + 配置面板）
 * - FlowCanvas：纯画布组件（渲染垂直流），可单独使用
 * - DesignerFlow / DesignerNode：设计器内部数据模型
 */

export { ProcessDesignerPage } from './ProcessDesignerPage';
export { FlowCanvas } from './FlowCanvas';
export type { DesignerFlow, DesignerNode } from './types';
