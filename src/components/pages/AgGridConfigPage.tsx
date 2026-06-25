import { ReloadOutlined, CheckOutlined } from '@ant-design/icons';
import { PageContainer, Space, designTokens, useAgGridConfig, PaneCard } from '@pane/web-core';
import type { AgGridConfigState } from '@pane/web-core';
import { Button, Typography, App, InputNumber, Switch, Select } from 'antd';
import React from 'react';

import styles from './AgGridConfigPage.module.css';

const { Text } = Typography;

interface ConfigItemProps {
  label: string;
  description?: string;
  children: React.ReactNode;
}

function ConfigItem({ label, description, children }: ConfigItemProps) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: `${designTokens.spacing03}px ${designTokens.spacing04}px`,
        borderBottom: `1px dashed ${designTokens.borderSubtle}`,
        background: designTokens.background
      }}
    >
      <div className={styles.flex1}>
        <Text style={{ fontSize: designTokens.fontSizeBody }}>{label}</Text>
        {description && (
          <Text
            type='secondary'
            style={{
              fontSize: designTokens.fontSizeCaption,
              marginLeft: designTokens.spacing03
            }}
          >
            {description}
          </Text>
        )}
      </div>
      <div className={styles.shrink0}>{children}</div>
    </div>
  );
}

function SectionTitle({ title }: { title: string }) {
  return (
    <div
      style={{
        gridColumn: '1 / -1',
        background: designTokens.layer01,
        padding: `${designTokens.spacing03}px ${designTokens.spacing04}px`,
        borderTop: `2px solid ${designTokens.gray30}`
      }}
    >
      <Text strong style={{ fontSize: designTokens.fontSizeBody }}>
        {title}
      </Text>
    </div>
  );
}

/**
 * AG Grid 全局配置页面
 *
 * 作为独立设置页面，管理所有 AG Grid 表格实例的全局默认配置。
 * 配置存储在 localStorage，所有表格组件读取并应用。
 */
export default function AgGridConfigPage() {
  const { message } = App.useApp();
  const { config, updateConfig, resetConfig, applyConfig } = useAgGridConfig();

  const handleReset = () => {
    resetConfig();
    message.success('已恢复默认配置');
  };

  const handleApply = () => {
    applyConfig();
    message.success('配置已应用，表格将在下次渲染时生效');
  };

  const onUpdate = <K extends keyof AgGridConfigState>(key: K, value: AgGridConfigState[K]) => {
    updateConfig(key, value);
  };

  return (
    <div className={styles.pageWrapper}>
            <PageContainer>
              <PaneCard
                title='AG Grid 表格配置'
                extra={
                  <Space>
                    <Button icon={<CheckOutlined />} type='primary' onClick={handleApply}>
                      应用配置
                    </Button>
                    <Button icon={<ReloadOutlined />} onClick={handleReset}>
                      恢复默认
                    </Button>
                  </Space>
                }
              >
                <Text
                  type='secondary'
                  style={{
                    display: 'block',
                    marginBottom: designTokens.spacing03
                  }}
                >
                  此处配置影响所有 AG Grid 表格实例的默认行为。修改后点击「应用配置」按钮生效。
                </Text>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    columnGap: designTokens.spacing01,
                    background: designTokens.gray20
                  }}
                >
                  {/* 行与布局 */}
                  <SectionTitle title='行与布局' />
                  <ConfigItem label='行高' description='(px)'>
                    <InputNumber
                      min={20}
                      max={100}
                      value={config.rowHeight}
                      onChange={(v) => v != null && onUpdate('rowHeight', v)}
                      size='small'
                      className={styles.w80}
                    />
                  </ConfigItem>
                  <ConfigItem label='表头高度' description='(px)'>
                    <InputNumber
                      min={20}
                      max={80}
                      value={config.headerHeight}
                      onChange={(v) => v != null && onUpdate('headerHeight', v)}
                      size='small'
                      className={styles.w80}
                    />
                  </ConfigItem>
                  <ConfigItem label='行动画' description='行变化时使用动画'>
                    <Switch checked={config.animateRows} onChange={(v) => onUpdate('animateRows', v)} size='small' />
                  </ConfigItem>
                  <ConfigItem label='行缓冲' description='视口外预渲染行数'>
                    <InputNumber
                      min={0}
                      max={50}
                      value={config.rowBuffer}
                      onChange={(v) => v != null && onUpdate('rowBuffer', v)}
                      size='small'
                      className={styles.w80}
                    />
                  </ConfigItem>
                  <ConfigItem label='DOM 布局' description='normal / autoHeight / print'>
                    <Select
                      value={config.domLayout}
                      onChange={(v) => onUpdate('domLayout', v)}
                      size='small'
                      className={styles.w110}
                      options={[
                        { label: 'normal', value: 'normal' },
                        { label: 'autoHeight', value: 'autoHeight' },
                        { label: 'print', value: 'print' }
                      ]}
                    />
                  </ConfigItem>

                  {/* 列行为 */}
                  <SectionTitle title='列行为' />
                  <ConfigItem label='禁止移动列' description='列固定位置不可拖动'>
                    <Switch
                      checked={config.suppressMovableColumns}
                      onChange={(v) => onUpdate('suppressMovableColumns', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='禁止自适应宽度' description='禁用双击列头自适应'>
                    <Switch
                      checked={config.suppressAutoSize}
                      onChange={(v) => onUpdate('suppressAutoSize', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='自适应 Padding' description='(px)'>
                    <InputNumber
                      min={0}
                      max={100}
                      value={config.autoSizePadding}
                      onChange={(v) => v != null && onUpdate('autoSizePadding', v)}
                      size='small'
                      className={styles.w80}
                    />
                  </ConfigItem>
                  <ConfigItem label='禁止移列动画' description='拖动列时无动画'>
                    <Switch
                      checked={config.suppressColumnMoveAnimation}
                      onChange={(v) => onUpdate('suppressColumnMoveAnimation', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='松手才移列' description='松开鼠标后移动'>
                    <Switch
                      checked={config.suppressMoveWhenColumnDragging}
                      onChange={(v) => onUpdate('suppressMoveWhenColumnDragging', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='拖出不隐藏列' description='拖出网格不隐藏列'>
                    <Switch
                      checked={config.suppressDragLeaveHidesColumns}
                      onChange={(v) => onUpdate('suppressDragLeaveHidesColumns', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='维持列顺序' description='列定义更新后保持顺序'>
                    <Switch
                      checked={config.maintainColumnOrder}
                      onChange={(v) => onUpdate('maintainColumnOrder', v)}
                      size='small'
                    />
                  </ConfigItem>

                  {/* 排序 */}
                  <SectionTitle title='排序' />
                  <ConfigItem label='禁用多列排序' description='禁止 Shift+点击'>
                    <Switch
                      checked={config.suppressMultiSort}
                      onChange={(v) => onUpdate('suppressMultiSort', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='总是多列排序' description='无需 Shift'>
                    <Switch
                      checked={config.alwaysMultiSort}
                      onChange={(v) => onUpdate('alwaysMultiSort', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='多排序键' description='Ctrl 替代 Shift'>
                    <Select
                      value={config.multiSortKey ?? 'shift'}
                      onChange={(v) => onUpdate('multiSortKey', v === 'shift' ? undefined : 'ctrl')}
                      size='small'
                      className={styles.w80}
                      options={[
                        { label: 'Shift', value: 'shift' },
                        { label: 'Ctrl', value: 'ctrl' }
                      ]}
                    />
                  </ConfigItem>
                  <ConfigItem label='重音排序' description='考虑重音字符（较慢）'>
                    <Switch checked={config.accentedSort} onChange={(v) => onUpdate('accentedSort', v)} size='small' />
                  </ConfigItem>

                  {/* 分页 */}
                  <SectionTitle title='分页' />
                  <ConfigItem label='启用分页' description='显示分页控件'>
                    <Switch checked={config.pagination} onChange={(v) => onUpdate('pagination', v)} size='small' />
                  </ConfigItem>
                  <ConfigItem label='每页行数'>
                    <InputNumber
                      min={10}
                      max={200}
                      step={10}
                      value={config.paginationPageSize}
                      onChange={(v) => v != null && onUpdate('paginationPageSize', v)}
                      size='small'
                      className={styles.w80}
                      disabled={!config.pagination}
                    />
                  </ConfigItem>
                  <ConfigItem label='自动页大小' description='自动填满区域'>
                    <Switch
                      checked={config.paginationAutoPageSize}
                      onChange={(v) => onUpdate('paginationAutoPageSize', v)}
                      size='small'
                      disabled={!config.pagination}
                    />
                  </ConfigItem>

                  {/* 选择与焦点 */}
                  <SectionTitle title='选择与焦点' />
                  <ConfigItem label='禁用单元格焦点' description='单元格不可聚焦'>
                    <Switch
                      checked={config.suppressCellFocus}
                      onChange={(v) => onUpdate('suppressCellFocus', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='允许文本选择' description='可选中单元格文本'>
                    <Switch
                      checked={config.enableCellTextSelection}
                      onChange={(v) => onUpdate('enableCellTextSelection', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='禁用行高亮' description='悬停不高亮行'>
                    <Switch
                      checked={config.suppressRowHoverHighlight}
                      onChange={(v) => onUpdate('suppressRowHoverHighlight', v)}
                      size='small'
                    />
                  </ConfigItem>

                  {/* 编辑 */}
                  <SectionTitle title='编辑' />
                  <ConfigItem label='单击编辑' description='单击进入编辑'>
                    <Switch
                      checked={config.singleClickEdit}
                      onChange={(v) => onUpdate('singleClickEdit', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='禁止点击编辑' description='点击不触发编辑'>
                    <Switch
                      checked={config.suppressClickEdit}
                      onChange={(v) => onUpdate('suppressClickEdit', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='失焦停止编辑' description='网格失焦时结束编辑'>
                    <Switch
                      checked={config.stopEditingWhenCellsLoseFocus}
                      onChange={(v) => onUpdate('stopEditingWhenCellsLoseFocus', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='Enter 向下导航' description='Enter 移到下方'>
                    <Switch
                      checked={config.enterNavigatesVertically}
                      onChange={(v) => onUpdate('enterNavigatesVertically', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='编辑后 Enter 向下'>
                    <Switch
                      checked={config.enterNavigatesVerticallyAfterEdit}
                      onChange={(v) => onUpdate('enterNavigatesVerticallyAfterEdit', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='撤销/重做' description='Ctrl+Z 撤销编辑'>
                    <Switch
                      checked={config.undoRedoCellEditing}
                      onChange={(v) => onUpdate('undoRedoCellEditing', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='撤销栈大小' description='最多可撤销次数'>
                    <InputNumber
                      min={1}
                      max={100}
                      value={config.undoRedoCellEditingLimit}
                      onChange={(v) => v != null && onUpdate('undoRedoCellEditingLimit', v)}
                      size='small'
                      className={styles.w80}
                      disabled={!config.undoRedoCellEditing}
                    />
                  </ConfigItem>

                  {/* Tooltip */}
                  <SectionTitle title='Tooltip' />
                  <ConfigItem label='浏览器 Tooltip' description='使用原生 title'>
                    <Switch
                      checked={config.enableBrowserTooltips}
                      onChange={(v) => onUpdate('enableBrowserTooltips', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='显示延迟' description='(ms)'>
                    <InputNumber
                      min={0}
                      max={10000}
                      step={100}
                      value={config.tooltipShowDelay}
                      onChange={(v) => v != null && onUpdate('tooltipShowDelay', v)}
                      size='small'
                      className={styles.w90}
                    />
                  </ConfigItem>
                  <ConfigItem label='隐藏延迟' description='(ms)'>
                    <InputNumber
                      min={0}
                      max={60000}
                      step={1000}
                      value={config.tooltipHideDelay}
                      onChange={(v) => v != null && onUpdate('tooltipHideDelay', v)}
                      size='small'
                      className={styles.w90}
                    />
                  </ConfigItem>
                  <ConfigItem label='跟随鼠标' description='Tooltip 跟随光标'>
                    <Switch
                      checked={config.tooltipMouseTrack}
                      onChange={(v) => onUpdate('tooltipMouseTrack', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='显示模式' description='始终 / 仅截断时'>
                    <Select
                      value={config.tooltipShowMode}
                      onChange={(v) => onUpdate('tooltipShowMode', v)}
                      size='small'
                      className={styles.w110}
                      options={[
                        { label: '始终显示', value: 'standard' },
                        { label: '仅截断时', value: 'whenTruncated' }
                      ]}
                    />
                  </ConfigItem>
                  <ConfigItem label='可交互' description='可与 Tooltip 交互'>
                    <Switch
                      checked={config.tooltipInteraction}
                      onChange={(v) => onUpdate('tooltipInteraction', v)}
                      size='small'
                    />
                  </ConfigItem>

                  {/* 滚动 */}
                  <SectionTitle title='滚动' />
                  <ConfigItem label='始终显示水平滚动条'>
                    <Switch
                      checked={config.alwaysShowHorizontalScroll}
                      onChange={(v) => onUpdate('alwaysShowHorizontalScroll', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='始终显示垂直滚动条'>
                    <Switch
                      checked={config.alwaysShowVerticalScroll}
                      onChange={(v) => onUpdate('alwaysShowVerticalScroll', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='隐藏水平滚动条'>
                    <Switch
                      checked={config.suppressHorizontalScroll}
                      onChange={(v) => onUpdate('suppressHorizontalScroll', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='新数据不滚动到顶部'>
                    <Switch
                      checked={config.suppressScrollOnNewData}
                      onChange={(v) => onUpdate('suppressScrollOnNewData', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='垂直滚动防抖' description='平滑滚动'>
                    <Switch
                      checked={config.debounceVerticalScrollbar}
                      onChange={(v) => onUpdate('debounceVerticalScrollbar', v)}
                      size='small'
                    />
                  </ConfigItem>

                  {/* 行拖拽 */}
                  <SectionTitle title='行拖拽' />
                  <ConfigItem label='启用托管行拖拽' description='拖拽重排行'>
                    <Switch
                      checked={config.rowDragManaged}
                      onChange={(v) => onUpdate('rowDragManaged', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='整行可拖' description='任意位置拖动'>
                    <Switch
                      checked={config.rowDragEntireRow}
                      onChange={(v) => onUpdate('rowDragEntireRow', v)}
                      size='small'
                      disabled={!config.rowDragManaged}
                    />
                  </ConfigItem>
                  <ConfigItem label='多行拖拽' description='同时拖动多行'>
                    <Switch
                      checked={config.rowDragMultiRow}
                      onChange={(v) => onUpdate('rowDragMultiRow', v)}
                      size='small'
                      disabled={!config.rowDragManaged}
                    />
                  </ConfigItem>
                  <ConfigItem label='禁用行拖拽'>
                    <Switch
                      checked={config.suppressRowDrag}
                      onChange={(v) => onUpdate('suppressRowDrag', v)}
                      size='small'
                    />
                  </ConfigItem>

                  {/* 导出 + 渲染 */}
                  <SectionTitle title='导出与渲染' />
                  <ConfigItem label='禁用 CSV 导出' description='禁止菜单导出'>
                    <Switch
                      checked={config.suppressCsvExport}
                      onChange={(v) => onUpdate('suppressCsvExport', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='RTL 模式' description='从右到左布局'>
                    <Switch checked={config.enableRtl} onChange={(v) => onUpdate('enableRtl', v)} size='small' />
                  </ConfigItem>
                  <ConfigItem label='禁用列虚拟化' description='性能影响大'>
                    <Switch
                      checked={config.suppressColumnVirtualisation}
                      onChange={(v) => onUpdate('suppressColumnVirtualisation', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='禁用行虚拟化' description='性能影响大'>
                    <Switch
                      checked={config.suppressRowVirtualisation}
                      onChange={(v) => onUpdate('suppressRowVirtualisation', v)}
                      size='small'
                    />
                  </ConfigItem>

                  {/* 变更闪烁 */}
                  <SectionTitle title='变更闪烁' />
                  <ConfigItem label='闪烁持续' description='(ms)'>
                    <InputNumber
                      min={0}
                      max={5000}
                      step={100}
                      value={config.cellFlashDuration}
                      onChange={(v) => v != null && onUpdate('cellFlashDuration', v)}
                      size='small'
                      className={styles.w90}
                    />
                  </ConfigItem>
                  <ConfigItem label='淡出时长' description='(ms)'>
                    <InputNumber
                      min={0}
                      max={5000}
                      step={100}
                      value={config.cellFadeDuration}
                      onChange={(v) => v != null && onUpdate('cellFadeDuration', v)}
                      size='small'
                      className={styles.w90}
                    />
                  </ConfigItem>

                  {/* 列菜单 */}
                  <SectionTitle title='列菜单' />
                  <ConfigItem label='禁用右键菜单' description='不显示上下文菜单'>
                    <Switch
                      checked={config.suppressContextMenu}
                      onChange={(v) => onUpdate('suppressContextMenu', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='始终显示菜单按钮' description='列头图标始终可见'>
                    <Switch
                      checked={config.suppressMenuHide}
                      onChange={(v) => onUpdate('suppressMenuHide', v)}
                      size='small'
                    />
                  </ConfigItem>
                  <ConfigItem label='列菜单样式' description='new: 列表式, legacy: 标签页式'>
                    <Select
                      value={config.columnMenu}
                      onChange={(v) => onUpdate('columnMenu', v)}
                      size='small'
                      className={styles.w90}
                      options={[
                        { label: 'new', value: 'new' },
                        { label: 'legacy', value: 'legacy' }
                      ]}
                    />
                  </ConfigItem>
                </div>
              </PaneCard>
            </PageContainer>
    </div>
  );
}
