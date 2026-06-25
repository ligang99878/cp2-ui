import {
  ScissorOutlined,
  GatewayOutlined,
  TableOutlined,
  BlockOutlined,
  RadiusSettingOutlined,
  MergeCellsOutlined,
  CodeSandboxOutlined,
} from '@ant-design/icons';
import { Tooltip, Button } from 'antd';

import React from 'react';

import { useExecutionStore } from './store';

import { cn } from '@/lib/utils';
import { designTokens } from '@pane/web-core';

const PROCESS_ITEMS = [
  { key: 'cutting', icon: ScissorOutlined, title: '切割' },
  { key: 'grinding', icon: GatewayOutlined, title: '磨边' },
  { key: 'tempering', icon: TableOutlined, title: '钢化' },
  { key: 'hollow', icon: BlockOutlined, title: '中空' },
  { key: 'drilling', icon: RadiusSettingOutlined, title: '打孔' },
  { key: 'laminated', icon: MergeCellsOutlined, title: '夹胶' },
  { key: 'packaging', icon: CodeSandboxOutlined, title: '包装' },
];

const SIDEBAR_WIDTH_EXPANDED = 246;
const SIDEBAR_WIDTH_COLLAPSED = 80;

export const ExecutionSidebar: React.FC = () => {
  const { sidebarCollapsed: collapsed } = useExecutionStore();
  const [activeKey, setActiveKey] = React.useState('cutting');

  return (
    <aside
      className={cn(
        'flex flex-col shrink-0 h-full transition-[width] duration-200 ease-[cubic-bezier(0.34,0.69,0.1,1)]',
      )}
      style={{
        width: collapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH_EXPANDED,
      }}
    >
      <nav className="flex-1 overflow-y-auto px-4 py-6 space-y-2">
        {PROCESS_ITEMS.map(({ key, icon, title }) => {
          const isActive = activeKey === key;
          const IconComponent = icon;
          const content = (
            <Button
              key={key}
              type="text"
              onClick={() => setActiveKey(key)}
              className={cn(
                'w-full flex items-center gap-3 rounded-xl px-4 py-4 transition-colors duration-200',
                collapsed ? 'justify-center px-0' : '',
                isActive
                  ? `bg-[${designTokens.blue60}] text-white shadow-[0_4px_12px_rgba(22,93,255,0.3)]`
                  : `text-[${designTokens.textPrimary}] hover:bg-white active:bg-[${designTokens.borderDefault}]`,
              )}
              style={{ height: 'auto' }}
            >
              <IconComponent style={{ fontSize: 22, color: isActive ? designTokens.background : designTokens.textPrimary }} />
              {!collapsed && (
                <span className="text-base font-medium">{title}</span>
              )}
            </Button>
          );

          return collapsed ? (
            <Tooltip key={key} title={title} placement="right">
              {content}
            </Tooltip>
          ) : (
            <React.Fragment key={key}>{content}</React.Fragment>
          );
        })}
      </nav>
    </aside>
  );
};
