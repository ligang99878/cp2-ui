import { UndoOutlined, ExportOutlined, ImportOutlined } from '@ant-design/icons';
import { APPEARANCE_OPTIONS, Divider, PageContainer, SectionStack, Space, designTokens, type AppearanceMode, type DesignTokens, useThemeSettingsStore, AgGridCrudPage, useAgGridConfigStore, type AgGridConfigOverrides, type AgGridBaseTheme, type AgGridColorScheme, AG_GRID_THEME_LABELS, AG_GRID_COLOR_SCHEME_LABELS, DEFAULT_BASE_THEME, PaneCard } from '@pane/web-core';
import { Slider, InputNumber, ColorPicker, Button, Typography, Tooltip, Tabs, Menu, App, Tag } from 'antd';
import React, { useCallback, useMemo, useState } from 'react';
import type { ColDef } from '@pane/web-core';

import ComponentTokenPanel from './ComponentTokenPanel';
import { getComponentsByCategory, getRegisteredComponentNames } from './theme-token-registry';
import styles from './ThemeSettingsPage.module.css';

const { Title, Text } = Typography;

// ── Token 分组配置 ──────────────────────────────────────────────────

interface TokenField {
  key: keyof DesignTokens;
  label: string;
  type: 'number' | 'color';
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}

interface TokenGroup {
  title: string;
  description: string;
  fields: TokenField[];
}

const TOKEN_GROUPS: TokenGroup[] = [
  {
    title: '布局间距',
    description: '控制页面容器、区块、表单的间距',
    fields: [
      { key: 'layoutPagePadding', label: '页面内边距', type: 'number', min: 8, max: 64, step: 4, unit: 'px' },
      { key: 'layoutPageBorderRadius', label: '页面圆角', type: 'number', min: 0, max: 24, step: 2, unit: 'px' },
      { key: 'layoutSectionGap', label: '区块间距', type: 'number', min: 8, max: 64, step: 4, unit: 'px' },
      { key: 'layoutCardPadding', label: '卡片内边距', type: 'number', min: 8, max: 48, step: 4, unit: 'px' },
      { key: 'layoutFormFieldGap', label: '表单字段间距', type: 'number', min: 4, max: 32, step: 2, unit: 'px' },
      { key: 'layoutInlineGap', label: '行内元素间距', type: 'number', min: 2, max: 24, step: 2, unit: 'px' },
      { key: 'layoutStackGap', label: '堆叠列表间距', type: 'number', min: 2, max: 24, step: 2, unit: 'px' },
    ],
  },
  {
    title: '色彩氛围',
    description: '影响全站背景、文字、主色调',
    fields: [
      { key: 'background', label: '页面背景', type: 'color' },
      { key: 'layer01', label: '一级层面', type: 'color' },
      { key: 'textPrimary', label: '主文字色', type: 'color' },
      { key: 'textSecondary', label: '辅助文字色', type: 'color' },
      { key: 'interactive', label: '主色调', type: 'color' },
      { key: 'borderSubtle', label: '边框色', type: 'color' },
    ],
  },
  {
    title: '排版',
    description: '控制全局字号和行高',
    fields: [
      { key: 'fontSizeBody', label: '正文字号', type: 'number', min: 12, max: 18, step: 1, unit: 'px' },
      { key: 'fontSizeCaption', label: '注释字号', type: 'number', min: 10, max: 14, step: 1, unit: 'px' },
      { key: 'fontSizeHeading03', label: '标题字号', type: 'number', min: 16, max: 28, step: 1, unit: 'px' },
      { key: 'lineHeightBody', label: '正文行高', type: 'number', min: 16, max: 28, step: 1, unit: 'px' },
    ],
  },
  {
    title: '控件',
    description: '按钮、输入框等控件尺寸和圆角',
    fields: [
      { key: 'heightSm', label: '小控件高度', type: 'number', min: 24, max: 40, step: 2, unit: 'px' },
      { key: 'heightMd', label: '中控件高度', type: 'number', min: 32, max: 48, step: 2, unit: 'px' },
      { key: 'heightLg', label: '大控件高度', type: 'number', min: 40, max: 56, step: 2, unit: 'px' },
      { key: 'borderRadius', label: '圆角', type: 'number', min: 0, max: 16, step: 1, unit: 'px' },
      { key: 'borderRadiusLg', label: '大圆角', type: 'number', min: 0, max: 24, step: 1, unit: 'px' },
    ],
  },
];

// ── 预设 ─────────────────────────────────────────────────────────────

const PRESETS: { name: string; description: string; overrides: Partial<Record<keyof DesignTokens, unknown>> }[] = [
  {
    name: '默认',
    description: 'Carbon v11 标准，精密克制',
    overrides: {},
  },
  {
    name: '紧凑',
    description: '减小间距，适合大数据量操作',
    overrides: {
      layoutPagePadding: 8,
      layoutSectionGap: 16,
      layoutCardPadding: 6,
      layoutFormFieldGap: 8,
      layoutInlineGap: 6,
      layoutStackGap: 6,
      heightSm: 22,
      heightMd: 28,
      heightLg: 36,
    },
  },
  {
    name: '舒适',
    description: '加大间距，适合演示和阅读',
    overrides: {
      layoutPagePadding: 32,
      layoutSectionGap: 32,
      layoutCardPadding: 24,
      layoutFormFieldGap: 16,
      layoutInlineGap: 12,
      layoutStackGap: 12,
      heightSm: 32,
      heightMd: 40,
      heightLg: 48,
      fontSizeBody: 15,
      lineHeightBody: 22,
    },
  },
];

// ── 组件 ─────────────────────────────────────────────────────────────

function TokenNumberControl({
  field,
  value,
  onChange,
  onReset,
}: {
  field: TokenField;
  value: number;
  onChange: (val: number) => void;
  onReset: () => void;
}) {
  const defaultVal = designTokens[field.key] as number;
  const isModified = value !== defaultVal;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03, marginBottom: designTokens.spacing02 }}>
      <Text style={{ width: 100, flexShrink: 0, fontSize: designTokens.fontSizeCaption, color: designTokens.textSecondary }}>
        {field.label}
      </Text>
      <Slider
        min={field.min}
        max={field.max}
        step={field.step}
        value={value}
        onChange={onChange}
        className={styles.styled}
      />
      <InputNumber
        min={field.min}
        max={field.max}
        step={field.step}
        value={value}
        onChange={(v) => v !== null && onChange(v)}
        size="small"
        className={styles.w68}
        suffix={field.unit}
      />
      {isModified && (
        <Tooltip title="重置为默认值">
          <Button type="text" size="small" icon={<UndoOutlined />} onClick={onReset} />
        </Tooltip>
      )}
    </div>
  );
}

function TokenColorControl({
  field,
  value,
  onChange,
  onReset,
}: {
  field: TokenField;
  value: string;
  onChange: (val: string) => void;
  onReset: () => void;
}) {
  const defaultVal = designTokens[field.key] as string;
  const isModified = value !== defaultVal;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03, marginBottom: designTokens.spacing02 }}>
      <Text style={{ width: 100, flexShrink: 0, fontSize: designTokens.fontSizeCaption, color: designTokens.textSecondary }}>
        {field.label}
      </Text>
      <ColorPicker
        value={value}
        onChange={(_, hex) => onChange(hex)}
        size="small"
        showText
      />
      {isModified && (
        <Tooltip title="重置为默认值">
          <Button type="text" size="small" icon={<UndoOutlined />} onClick={onReset} />
        </Tooltip>
      )}
    </div>
  );
}

interface ThemeSettingsPageProps {
  embedded?: boolean;
}

export default function ThemeSettingsPage({ embedded = false }: ThemeSettingsPageProps) {
  const { overrides, componentOverrides, appearance, setAppearance, setToken, resetToken, resetAll, importPreset } = useThemeSettingsStore();
  const agGridResetConfig = useAgGridConfigStore((s) => s.resetConfig);
  const agGridConfig = useAgGridConfigStore((s) => s.config);
  const { message: msgApi } = App.useApp();

  const getCurrentValue = useCallback(
    (key: keyof DesignTokens) => {
      if (key in overrides && overrides[key] !== undefined) return overrides[key];
      return designTokens[key];
    },
    [overrides],
  );

  const globalModifiedCount = Object.keys(overrides).length;
  const componentModifiedCount = Object.values(componentOverrides).reduce(
    (sum, tokens) => sum + Object.keys(tokens).length,
    0,
  );
  const agGridModifiedCount = Object.keys(agGridConfig).length;
  const modifiedCount = globalModifiedCount + componentModifiedCount + agGridModifiedCount;

  /** 全部重置（包括 AG Grid 配置） */
  const handleResetAll = useCallback(() => {
    resetAll();
    agGridResetConfig();
    msgApi.success('已重置全部外观配置');
  }, [resetAll, agGridResetConfig, msgApi]);

  const handleExport = useCallback(() => {
    const json = JSON.stringify({ overrides, componentOverrides }, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mdm-theme-config.json';
    a.click();
    URL.revokeObjectURL(url);
    msgApi.success('主题配置已导出');
  }, [overrides, componentOverrides, msgApi]);

  const handleImport = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (typeof parsed === 'object' && parsed !== null) {
          importPreset(parsed.overrides ?? parsed);
          msgApi.success('主题配置已导入');
        }
      } catch {
        msgApi.error('文件格式无效');
      }
    };
    input.click();
  }, [importPreset, msgApi]);

  return (
    <PageContainer>
      <SectionStack>
        {/* Header */}
        <div className={embedded ? styles.flexEnd : styles.flexCenter}>
          {!embedded && (
            <div>
              <Title level={4} className={styles.margin0}>外观设置</Title>
              <Text type="secondary">
                调整 UI 外观配置，修改实时生效并自动保存。
                {modifiedCount > 0 && ` (已修改 ${modifiedCount} 项)`}
              </Text>
            </div>
          )}
          <Space>
            <Button icon={<ImportOutlined />} onClick={handleImport}>导入</Button>
            <Button icon={<ExportOutlined />} onClick={handleExport} disabled={modifiedCount === 0}>导出</Button>
            <Button danger onClick={handleResetAll} disabled={modifiedCount === 0}>
              全部重置
            </Button>
          </Space>
        </div>

        {/* Appearance Mode 外观模式切换 */}
        <PaneCard size="small" title="外观模式">
          <Space wrap>
            {APPEARANCE_OPTIONS.map((option) => (
              <Button
                key={option.id}
                type={appearance === option.id ? 'primary' : 'default'}
                onClick={() => {
                  setAppearance(option.id as AppearanceMode);
                  msgApi.success(`已切换至「${option.label}」`);
                }}
              >
                <span style={{ marginRight: designTokens.spacing02 }}>{option.icon}</span>
                {option.label}
              </Button>
            ))}
          </Space>
        </PaneCard>

        {/* Presets 快速预设 */}
        <PaneCard size="small" title="快速预设">
          <Space wrap>
            {PRESETS.map((preset) => (
              <Tooltip key={preset.name} title={preset.description}>
                <Button
                  type={modifiedCount === 0 && preset.name === '默认' ? 'primary' : 'default'}
                  onClick={() => {
                    importPreset(preset.overrides);
                    msgApi.success(`已应用「${preset.name}」预设`);
                  }}
                >
                  {preset.name}
                </Button>
              </Tooltip>
            ))}
          </Space>
        </PaneCard>

        <Divider className={styles.margin0} />

        {/* Tabs: 全局令牌 / 组件令牌 */}
        <Tabs
          defaultActiveKey="global"
          items={[
            {
              key: 'global',
              label: '全局令牌',
              children: (
                <div className={styles.tokenGroups}>
                  {TOKEN_GROUPS.map((group) => (
                    <PaneCard
                      key={group.title}
                      size="small"
                      title={group.title}
                      extra={<Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption }}>{group.description}</Text>}
                    >
                      {group.fields.map((field) => {
                        const currentVal = getCurrentValue(field.key);
                        if (field.type === 'number') {
                          return (
                            <TokenNumberControl
                              key={field.key}
                              field={field}
                              value={currentVal as number}
                              onChange={(val) => setToken(field.key, val)}
                              onReset={() => resetToken(field.key)}
                            />
                          );
                        }
                        return (
                          <TokenColorControl
                            key={field.key}
                            field={field}
                            value={currentVal as string}
                            onChange={(val) => setToken(field.key, val)}
                            onReset={() => resetToken(field.key)}
                          />
                        );
                      })}
                    </PaneCard>
                  ))}
                </div>
              ),
            },
            {
              key: 'component',
              label: '组件令牌',
              children: <ComponentTokenTab />,
            },
            {
              key: 'ag-grid',
              label: '表格配置',
              children: <AgGridConfigTab />,
            },
          ]}
        />
      </SectionStack>
    </PageContainer>
  );
}

// ═══════════════════ 表格配置 Tab ═══════════════════

/** AG Grid 表格可视化配置 */
/** 尺寸字段的配置定义（key 为 AgGridConfigOverrides 的 key） */
interface AgGridField {
  key: keyof AgGridConfigOverrides;
  label: string;
  type: 'number' | 'color';
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}

const AG_GRID_NUMBER_FIELDS: AgGridField[] = [
  { key: 'rowHeight', label: '行高', type: 'number', min: 28, max: 56, step: 2, unit: 'px' },
  { key: 'headerHeight', label: '表头高度', type: 'number', min: 28, max: 56, step: 2, unit: 'px' },
  { key: 'fontSize', label: '表格字号', type: 'number', min: 11, max: 16, step: 1, unit: 'px' },
  { key: 'spacing', label: '基础间距', type: 'number', min: 2, max: 12, step: 1, unit: 'px' },
];

const AG_GRID_COLOR_FIELDS: AgGridField[] = [
  { key: 'accentColor', label: '主色调', type: 'color' },
  { key: 'headerBgColor', label: '表头背景色', type: 'color' },
  { key: 'bgColor', label: '背景色', type: 'color' },
  { key: 'headerTextColor', label: '表头文字色', type: 'color' },
  { key: 'dataTextColor', label: '数据文字色', type: 'color' },
  { key: 'borderColor', label: '边框色', type: 'color' },
  { key: 'hoverBgColor', label: '悬停行背景', type: 'color' },
  { key: 'selectedBgColor', label: '选中行背景', type: 'color' },
];

/** AG Grid 快速预设（尺寸 + 颜色全量覆盖，与全局 token 完全隔离） */
const AG_GRID_PRESETS: { name: string; description: string; config: AgGridConfigOverrides }[] = [
  { name: '默认', description: '跟随全局令牌，无自定义覆盖', config: {} },
  {
    name: '紧凑',
    description: '减小行高与间距，适合大数据量',
    config: { rowHeight: 32, headerHeight: 32, fontSize: designTokens.fontSizeBody, spacing: 3 },
  },
  {
    name: '舒适',
    description: '加大行高与间距，适合演示阅读',
    config: { rowHeight: 48, headerHeight: 44, fontSize: 15, spacing: 6 },
  },
];

const PREVIEW_DATA = [
  { id: 1, name: '铝合金型材', code: 'MAT-001', status: '启用', qty: 1000 },
  { id: 2, name: '钢化玻璃', code: 'MAT-002', status: '启用', qty: 500 },
  { id: 3, name: 'Low-E 镀膜', code: 'MAT-003', status: '停用', qty: 0 },
  { id: 4, name: '密封胶条', code: 'MAT-004', status: '启用', qty: 2000 },
  { id: 5, name: '五金配件', code: 'MAT-005', status: '启用', qty: 800 },
];

const PREVIEW_COLS: ColDef[] = [
  { field: 'code', headerName: '编码', width: 120 },
  { field: 'name', headerName: '名称', flex: 1 },
  { field: 'status', headerName: '状态', width: 80 },
  { field: 'qty', headerName: '数量', width: 80, type: 'numericColumn' },
];

function AgGridConfigTab() {
  const { config, setConfig, resetConfigKey, resetConfig, setConfigs } = useAgGridConfigStore();
  const { message: msgApi } = App.useApp();

  /** 当前基底主题 */
  const currentBaseTheme: AgGridBaseTheme = config.baseTheme ?? DEFAULT_BASE_THEME;

  /** 获取当前值：AG Grid 专属覆盖 > 全局 token 默认值 */
  const getCurrentValue = useCallback(
    (field: AgGridField): string | number => {
      const overrideVal = config[field.key];
      if (overrideVal !== undefined) return overrideVal;
      // Fallback 到全局 token 默认值
      const fallbackMap: Record<string, string | number> = {
        rowHeight: designTokens.gridRowHeight,
        headerHeight: designTokens.gridHeaderHeight,
        fontSize: designTokens.gridFontSize,
        spacing: designTokens.spacing02,
        accentColor: designTokens.interactive,
        headerBgColor: designTokens.layer01,
        bgColor: designTokens.background,
        headerTextColor: designTokens.textPrimary,
        dataTextColor: designTokens.textSecondary,
        borderColor: designTokens.borderSubtle,
        hoverBgColor: designTokens.rowHover,
        selectedBgColor: designTokens.rowSelected,
      };
      return fallbackMap[field.key] ?? '';
    },
    [config],
  );

  const agGridModifiedCount = Object.keys(config).length;

  const rowData = useMemo(() => PREVIEW_DATA, []);
  const columnDefs = useMemo(() => PREVIEW_COLS, []);

  return (
    <div style={{ display: 'flex', gap: designTokens.spacing05, minHeight: 400 }}>
      {/* 左侧：配置控件 */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: designTokens.spacing03 }}>
        {/* 原生主题选择 */}
        <PaneCard size="small" title="原生主题" extra={
          <Tag color="blue">{AG_GRID_THEME_LABELS[currentBaseTheme]}</Tag>
        }>
          <Text type="secondary" style={{ display: 'block', marginBottom: designTokens.spacing03, fontSize: designTokens.fontSizeCaption }}>
            选择 AG Grid 表格视觉风格，切换后全站所有表格即时生效。Balham 为紧凑专业风格（推荐）。
          </Text>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: designTokens.spacing03 }}>
            {(Object.keys(AG_GRID_THEME_LABELS) as AgGridBaseTheme[]).map((themeKey) => (
              <Button
                key={themeKey}
                type={currentBaseTheme === themeKey ? 'primary' : 'default'}
                onClick={() => {
                  setConfig('baseTheme', themeKey);
                  msgApi.success(`已切换为「${AG_GRID_THEME_LABELS[themeKey]}」主题`);
                }}
              >
                {AG_GRID_THEME_LABELS[themeKey]}
              </Button>
            ))}
          </div>
        </PaneCard>

        {/* 配色方案选择 */}
        <PaneCard size="small" title="配色方案" extra={
          config.colorScheme ? (
            <Tag color="purple">{AG_GRID_COLOR_SCHEME_LABELS[config.colorScheme]}</Tag>
          ) : null
        }>
          <Text type="secondary" style={{ display: 'block', marginBottom: designTokens.spacing03, fontSize: designTokens.fontSizeCaption }}>
            选择 AG Grid 表格配色方案，切换后全站所有表格即时生效。「自动」模式跟随系统亮/暗偏好。
          </Text>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: designTokens.spacing03 }}>
            {(Object.keys(AG_GRID_COLOR_SCHEME_LABELS) as AgGridColorScheme[]).map((schemeKey) => (
              <Button
                key={schemeKey}
                type={config.colorScheme === schemeKey ? 'primary' : 'default'}
                onClick={() => {
                  if (config.colorScheme === schemeKey) {
                    // 再次点击取消选中，恢复默认
                    resetConfigKey('colorScheme');
                    msgApi.success(`已恢复默认配色方案`);
                  } else {
                    setConfig('colorScheme', schemeKey);
                    msgApi.success(`已切换为「${AG_GRID_COLOR_SCHEME_LABELS[schemeKey]}」配色`);
                  }
                }}
              >
                {AG_GRID_COLOR_SCHEME_LABELS[schemeKey]}
              </Button>
            ))}
          </div>
        </PaneCard>

        {/* 快速预设 */}
        <PaneCard size="small" title="快速预设" extra={
          agGridModifiedCount > 0 ? (
            <Space size={4}>
              <Tag color="warning">已修改 {agGridModifiedCount} 项</Tag>
              <Tooltip title="重置全部表格配置">
                <Button
                  type="text"
                  size="small"
                  icon={<UndoOutlined />}
                  onClick={() => {
                    resetConfig();
                    msgApi.success('已重置全部表格配置');
                  }}
                />
              </Tooltip>
            </Space>
          ) : null
        }>
          <Space wrap>
            {AG_GRID_PRESETS.map((preset) => (
              <Tooltip key={preset.name} title={preset.description}>
                <Button
                  type={agGridModifiedCount === 0 && preset.name === '默认' ? 'primary' : 'default'}
                  onClick={() => {
                    setConfigs(preset.config);
                    msgApi.success(`已应用「${preset.name}」表格预设`);
                  }}
                >
                  {preset.name}
                </Button>
              </Tooltip>
            ))}
          </Space>
        </PaneCard>

        <Divider />

        {/* 分组1：尺寸与密度 */}
        <PaneCard size="small" title="尺寸与密度">
          {AG_GRID_NUMBER_FIELDS.map((field) => {
            const currentVal = getCurrentValue(field);
            const fallbackMap: Record<string, number> = {
              rowHeight: designTokens.gridRowHeight,
              headerHeight: designTokens.gridHeaderHeight,
              fontSize: designTokens.gridFontSize,
              spacing: designTokens.spacing02,
            };
            const defaultVal = fallbackMap[field.key];
            const isModified = config[field.key] !== undefined;
            return (
              <div key={field.key} style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03, marginBottom: designTokens.spacing02 }}>
                <Text style={{ width: 100, flexShrink: 0, fontSize: designTokens.fontSizeCaption, color: designTokens.textSecondary }}>
                  {field.label}
                </Text>
                <Slider
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  value={currentVal as number}
                  onChange={(val) => setConfig(field.key, val)}
                  className={styles.styled}
                />
                <InputNumber
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  value={currentVal as number}
                  onChange={(v) => v !== null && setConfig(field.key, v)}
                  size="small"
                  className={styles.w68}
                  suffix={field.unit}
                />
                {isModified && (
                  <Tooltip title="重置为默认值">
                    <Button type="text" size="small" icon={<UndoOutlined />} onClick={() => resetConfigKey(field.key)} />
                  </Tooltip>
                )}
              </div>
            );
          })}
        </PaneCard>

        <Divider />

        {/* 分组2：颜色 */}
        <PaneCard size="small" title="颜色">
          {AG_GRID_COLOR_FIELDS.map((field) => {
            const currentVal = getCurrentValue(field);
            const isModified = config[field.key] !== undefined;
            return (
              <div key={field.key} style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03, marginBottom: designTokens.spacing02 }}>
                <Text style={{ width: 100, flexShrink: 0, fontSize: designTokens.fontSizeCaption, color: designTokens.textSecondary }}>
                  {field.label}
                </Text>
                <ColorPicker
                  value={currentVal as string}
                  onChange={(_, hex) => setConfig(field.key, hex)}
                  size="small"
                  showText
                />
                {isModified && (
                  <Tooltip title="重置为默认值">
                    <Button type="text" size="small" icon={<UndoOutlined />} onClick={() => resetConfigKey(field.key)} />
                  </Tooltip>
                )}
              </div>
            );
          })}
        </PaneCard>
      </div>

      {/* 右侧：实时预览 */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <PaneCard size="small" title="实时预览">
          <AgGridCrudPage
            autoHeight
            rowData={rowData}
            columnDefs={columnDefs}
            getRowId={(params) => String(params.data.id)}
            showToolbar={false}
            enableRowSelection={false}
          />
        </PaneCard>
      </div>
    </div>
  );
}

// ═══════════════════ 组件令牌 Tab ═══════════════════

/** 组件令牌选择 + 编辑面板 */
function ComponentTokenTab() {
  const componentOverrides = useThemeSettingsStore((s) => s.componentOverrides);
  const [selectedComponent, setSelectedComponent] = useState('Button');

  const categoriesByGroup = useMemo(() => getComponentsByCategory(), []);
  const allNames = useMemo(() => getRegisteredComponentNames(), []);

  /** 已定制组件集合 */
  const customizedSet = useMemo(
    () => new Set(Object.keys(componentOverrides).filter((k) => Object.keys(componentOverrides[k] ?? {}).length > 0)),
    [componentOverrides],
  );

  const menuItems = useMemo(
    () =>
      Object.entries(categoriesByGroup).map(([category, components]) => ({
        key: category,
        label: category,
        children: components.map((c) => ({
          key: c.key,
          label: (
            <Space size={4}>
              <span>{c.label}</span>
              {customizedSet.has(c.key) && <span style={{ color: 'var(--ant-color-warning)' }}>●</span>}
            </Space>
          ),
        })),
      })),
    [categoriesByGroup, customizedSet],
  );

  return (
    <div style={{ display: 'flex', gap: designTokens.spacing05, minHeight: 400 }}>
      {/* 左侧：组件列表 */}
      <div style={{ width: 200, flexShrink: 0, overflowY: 'auto' }}>
        <Menu
          mode="inline"
          selectedKeys={[selectedComponent]}
          defaultOpenKeys={Object.keys(categoriesByGroup)}
          style={{ borderInlineEnd: 'none' }}
          items={menuItems}
          onSelect={({ key }) => setSelectedComponent(key)}
        />
      </div>
      {/* 右侧：编辑面板 */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <ComponentTokenPanel
          componentName={selectedComponent}
          customizedSet={customizedSet}
        />
      </div>
    </div>
  );
}
