import {
  HolderOutlined,
  CloseOutlined,
  QuestionCircleOutlined,
  MinusOutlined,
  SettingOutlined,
  PlusOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {Space, Spin, Tag, useTabStore, Modal, designTokens} from '@pane/web-core';
import { Checkbox, InputNumber, Input, Tabs, Tooltip, Button, Form, App, Typography, Segmented } from 'antd';
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';

import {
  GroupingMode,
  validateGroupingRuleConfig,
  type GroupingRuleConfig,
  type SizeClassifiedConfig,
  type DimensionRangeConfig,
} from '@pane-prod/shared';
import cssStyles from './GroupingRulesConfigPage.module.css';
import { useDimensionOptionsQuery } from './api/use-dimension-options';
import {
  useGroupingRulesQuery,
  useSaveGroupingRulesMutation,
} from './api/use-grouping-rules';

// 在文件内复用范围配置类型（以前从 api 导出，现从共享包）
type HardRuleRangeConfig = DimensionRangeConfig;

// ============== 常量 ==============

const DEFAULT_VALUES = {
  shortEdgeMin: undefined as number | undefined,
  shortEdgeMax: undefined as number | undefined,
  longEdgeMin: undefined as number | undefined,
  longEdgeMax: undefined as number | undefined,
  largeCapacity: undefined as number | undefined,
  standardCapacity: undefined as number | undefined,
  smallCapacity: undefined as number | undefined,
  unifiedCapacity: undefined as number | undefined,
};

// activeTab '1' ↔ GroupingMode
const TAB_TO_MODE: Record<string, GroupingMode> = {
  '1': GroupingMode.SIZE_CLASSIFIED,
  '2': GroupingMode.UNIFIED_CAPACITY,
};
const MODE_TO_TAB: Record<GroupingMode, string> = {
  [GroupingMode.SIZE_CLASSIFIED]: '1',
  [GroupingMode.UNIFIED_CAPACITY]: '2',
};

/**
 * 可选字段列表完全从后端 GET /racks/dimension-options 动态获取，
 * 不再维护前端硬编码的 fallback（避免与后端 ALL_STATIC_OPTIONS 双头维护漂移）。
 */

// ============== 工具函数 ==============

// （原 localStorage 兑底逻辑已移除，后端是唯一数据源；同时消除跨租户漏洞）

// ============== SortableFieldItem 子组件 ==============

interface SortableFieldItemProps {
  id: string;
  label: string;
  isNumeric?: boolean;
  rangeConfig?: HardRuleRangeConfig;
  onRemove: (id: string) => void;
  onSettingClick?: (id: string) => void;
}

const SortableFieldItem: React.FC<SortableFieldItemProps> = ({
  id,
  label,
  isNumeric,
  rangeConfig,
  onRemove,
  onSettingClick,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 999 : 'auto',
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '6px 10px',
    borderRadius: 6,
    border: '1px solid designTokens.borderDefault',
    background: designTokens.background,
    opacity: isDragging ? 0.8 : 1,
    boxShadow: isDragging ? '0 2px 8px rgba(0, 0, 0, 0.12)' : 'none',
  };

  const isRange = rangeConfig?.matchMode === 'range';
  const breakpointCount = rangeConfig?.breakpoints?.length ?? 0;

  return (
    <div ref={setNodeRef} style={style}>
      <div className={cssStyles.flexAlign}>
        <div
          className={cssStyles.flexAlign2}
          {...attributes}
          {...listeners}
        >
          <HolderOutlined />
        </div>
        <span>{label}</span>
        {isNumeric && (
          <Tag
            color={isRange ? 'blue' : 'default'}
            className={cssStyles.styled}
          >
            {isRange ? `范围: ${breakpointCount + 1}段` : '精确'}
          </Tag>
        )}
      </div>
      <div className={cssStyles.flexAlign3}>
        {isNumeric && (
          <SettingOutlined
            className={cssStyles.colored}
            onClick={() => onSettingClick?.(id)}
          />
        )}
        <CloseOutlined
          className={cssStyles.colored2}
          onClick={() => onRemove(id)}
        />
      </div>
    </div>
  );
};

// ============== 内联样式 ==============

const styles = {
  outerWrap: {
    height: '100%',
    overflow: 'auto',
  } as React.CSSProperties,
  card: {
    padding: designTokens.spacing06,
    background: designTokens.background,
    borderRadius: 4,
  } as React.CSSProperties,
  title: {
    margin: '-24px -24px 0',
    padding: '12px 16px',
    fontSize: 15,
    fontWeight: 600,
    color: designTokens.textPrimary,
  } as React.CSSProperties,
  sectionTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: designTokens.spacing025,
    marginBottom: designTokens.spacing04,
  } as React.CSSProperties,
  indicator: {
    width: 3,
    height: 14,
    borderRadius: designTokens.radiusXxs,
    background: designTokens.brand60,
  } as React.CSSProperties,
  fieldSelector: {
    display: 'flex',
    borderRadius: 6,
    border: '1px solid designTokens.borderDefault',
    marginBottom: designTokens.spacing05,
    maxHeight: 240,
    overflow: 'hidden',
  } as React.CSSProperties,
  fieldSelectorLeft: {
    flex: 1,
    padding: '12px 16px',
    borderRight: '1px solid designTokens.borderDefault',
    overflowY: 'auto' as const,
  } as React.CSSProperties,
  fieldSelectorRight: {
    flex: 1,
    padding: '12px 16px',
    display: 'flex',
    flexDirection: 'column' as const,
    overflowY: 'auto' as const,
  } as React.CSSProperties,
  fieldSelectorTitle: {
    fontSize: designTokens.fontSizeBody,
    color: designTokens.textPlaceholder,
    marginBottom: designTokens.spacing03,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  } as React.CSSProperties,
  checkboxList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: designTokens.spacing02,
  } as React.CSSProperties,
  checkboxItem: {
    padding: '4px 0',
    borderRadius: 6,
  } as React.CSSProperties,
  sortableList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: designTokens.spacing025,
    flex: 1,
  } as React.CSSProperties,
  emptyTip: {
    color: designTokens.textPlaceholder,
    fontSize: designTokens.fontSizeBody,
    textAlign: 'center' as const,
    padding: '24px 0',
  } as React.CSSProperties,
  tabContent: {
    padding: '0',
  } as React.CSSProperties,
  tabRow: {
    display: 'flex',
    alignItems: 'center',
    gap: designTokens.spacing03,
    marginBottom: designTokens.spacing05,
  } as React.CSSProperties,
  tabRowLabel: {
    flexShrink: 0,
    width: 120,
    textAlign: 'right' as const,
  } as React.CSSProperties,
  footer: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginTop: designTokens.spacing03,
    borderTop: '1px solid designTokens.borderDefault',
    paddingTop: designTokens.spacing05,
    gap: designTokens.spacing03,
  } as React.CSSProperties,
  materialWarning: {
    fontSize: 11,
    color: designTokens.supportWarning,
    marginTop: designTokens.spacing01,
    marginLeft: designTokens.spacing06,
  } as React.CSSProperties,
};

// ============== 主组件 ==============

 
const GroupingRulesConfigPage: React.FC = () => {
  const [form] = Form.useForm();
  const { message } = App.useApp();
  const [activeTab, setActiveTab] = useState('1');
  const [hardRuleFields, setHardRuleFields] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const openTab = useTabStore((s) => s.openTab);

  // 范围规则配置状态
  const [hardRuleParams, setHardRuleParams] = useState<Record<string, HardRuleRangeConfig>>({});
  // 断点配置弹窗状态
  const [rangeModalOpen, setRangeModalOpen] = useState(false);
  const [rangeModalField, setRangeModalField] = useState<string | null>(null);
  const [rangeModalMode, setRangeModalMode] = useState<'exact' | 'range'>('exact');
  const [rangeModalBreakpoints, setRangeModalBreakpoints] = useState<(number | undefined)[]>([]);

  // 后端 API hooks
  const { data: serverRules, isLoading: isLoadingRules } = useGroupingRulesQuery();
  const { data: dimensionOptions, isLoading: isLoadingDimensions } = useDimensionOptionsQuery();
  const saveRulesMutation = useSaveGroupingRulesMutation();

  // 从 API 动态生成可选字段列表（后端为唯一数据源，不再在前端维护兑底列表）
  const fieldOptions = useMemo(() => {
    const apiItems = Array.isArray(dimensionOptions) ? dimensionOptions : [];
    return apiItems.map((item) => ({
      id: item.code,
      label: item.label,
      isNumeric: item.isNumeric,
      unit: item.unit,
    }));
  }, [dimensionOptions]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // 字段 id → label 映射
  const fieldLabelMap = useMemo(() => {
    const map: Record<string, string> = {};
    fieldOptions.forEach((f) => {
      map[f.id] = f.label;
    });
    return map;
  }, [fieldOptions]);

  // 字段 id → isNumeric 映射
  const fieldNumericMap = useMemo(() => {
    const map: Record<string, boolean> = {};
    fieldOptions.forEach((f) => {
      map[f.id] = f.isNumeric;
    });
    return map;
  }, [fieldOptions]);

  // 字段 id → unit 映射
  const fieldUnitMap = useMemo(() => {
    const map: Record<string, string> = {};
    fieldOptions.forEach((f) => {
      if (f.unit) map[f.id] = f.unit;
    });
    return map;
  }, [fieldOptions]);

  // 已选字段的完整对象列表（用于右侧排序区渲染）
  const selectedFieldItems = useMemo(
    () => hardRuleFields.map((id) => ({ id, label: fieldLabelMap[id] || id })),
    [hardRuleFields, fieldLabelMap],
  );

  // Render-phase state adjustment: initialize from server data (扁平 GroupingRuleConfig)
  if (!loaded && !isLoadingRules && !isLoadingDimensions) {
    if (serverRules) {
      setActiveTab(MODE_TO_TAB[serverRules.mode] ?? '1');
      if (serverRules.dimensions.length > 0) {
        setHardRuleFields([...serverRules.dimensions]);
      }
      if (serverRules.dimensionParams) {
        setHardRuleParams(serverRules.dimensionParams as Record<string, HardRuleRangeConfig>);
      }
    }
    setLoaded(true);
  }

  // Imperative operations (form value) after initialization
  const formInitRef = useRef(false);
  useEffect(() => {
    if (formInitRef.current || !loaded) return;
    formInitRef.current = true;
    if (!serverRules) return;
    const sc = serverRules.sizeClassified;
    form.setFieldsValue({
      ...DEFAULT_VALUES,
      shortEdgeMin: sc?.shortEdgeMin,
      shortEdgeMax: sc?.shortEdgeMax,
      longEdgeMin: sc?.longEdgeMin,
      longEdgeMax: sc?.longEdgeMax,
      largeCapacity: sc?.largeCapacity ?? undefined,
      standardCapacity: sc?.standardCapacity,
      smallCapacity: sc?.smallCapacity ?? undefined,
      unifiedCapacity: serverRules.unifiedCapacity,
    });
  }, [loaded, form, serverRules]);

  // Checkbox 勾选/取消
  const handleFieldToggle = (fieldId: string, checked: boolean) => {
    if (checked) {
      setHardRuleFields((prev) => [...prev, fieldId]);
    } else {
      setHardRuleFields((prev) => prev.filter((id) => id !== fieldId));
    }
  };

  // 右侧移除
  const handleFieldRemove = (fieldId: string) => {
    setHardRuleFields((prev) => prev.filter((id) => id !== fieldId));
  };

  // 打开范围配置弹窗
  const handleSettingClick = useCallback(
    (fieldId: string) => {
      const existing = hardRuleParams[fieldId];
      setRangeModalField(fieldId);
      setRangeModalMode(existing?.matchMode === 'range' ? 'range' : 'exact');
      setRangeModalBreakpoints(
        existing?.matchMode === 'range' && existing.breakpoints?.length
          ? [...existing.breakpoints]
          : [undefined],
      );
      setRangeModalOpen(true);
    },
    [hardRuleParams],
  );

  // 范围弹窗确认
  const handleRangeModalOk = useCallback(() => {
    if (!rangeModalField) return;
    if (rangeModalMode === 'exact') {
      // 移除该字段的范围配置
      setHardRuleParams((prev) => {
        const next = { ...prev };
        delete next[rangeModalField];
        return next;
      });
    } else {
      // 保存范围断点（过滤无效值，排序）
      const validBreakpoints = rangeModalBreakpoints
        .filter((v): v is number => v != null && Number.isFinite(v))
        .sort((a, b) => a - b);
      if (validBreakpoints.length === 0) {
        message.warning('请至少输入一个有效的断点值');
        return;
      }
      setHardRuleParams((prev) => ({
        ...prev,
        [rangeModalField]: { matchMode: 'range', breakpoints: validBreakpoints },
      }));
    }
    setRangeModalOpen(false);
  }, [rangeModalField, rangeModalMode, rangeModalBreakpoints, message]);

  // 范围弹窗 - 添加断点
  const handleAddBreakpoint = useCallback(() => {
    setRangeModalBreakpoints((prev) => [...prev, undefined]);
  }, []);

  // 范围弹窗 - 删除断点
  const handleRemoveBreakpoint = useCallback((index: number) => {
    setRangeModalBreakpoints((prev) => prev.filter((_, i) => i !== index));
  }, []);

  // 范围弹窗 - 修改断点值
  const handleBreakpointChange = useCallback((index: number, value: number | null) => {
    setRangeModalBreakpoints((prev) => {
      const next = [...prev];
      next[index] = value ?? undefined;
      return next;
    });
  }, []);

  // 生成预览标签
  const previewBuckets = useMemo(() => {
    if (rangeModalMode !== 'range') return [];
    const sorted = rangeModalBreakpoints
      .filter((v): v is number => v != null && Number.isFinite(v))
      .sort((a, b) => a - b);
    if (sorted.length === 0) return [];
    const unit = rangeModalField ? fieldUnitMap[rangeModalField] || '' : '';
    const buckets: string[] = [];
    buckets.push(`< ${sorted[0]}${unit}`);
    for (let i = 0; i < sorted.length - 1; i++) {
      buckets.push(`${sorted[i]}~${sorted[i + 1]}${unit}`);
    }
    buckets.push(`>= ${sorted[sorted.length - 1]}${unit}`);
    return buckets;
  }, [rangeModalMode, rangeModalBreakpoints, rangeModalField, fieldUnitMap]);

  // 拖拽排序结束
  const handleDragEnd = (event: {
    active: { id: string | number };
    over: { id: string | number } | null;
  }) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setHardRuleFields((prev) => {
      const oldIndex = prev.indexOf(String(active.id));
      const newIndex = prev.indexOf(String(over.id));
      return arrayMove(prev, oldIndex, newIndex);
    });
  };

  // 保存（Q3 拍板：仅保存配置，不触发自动分架；重新分架由优化排产页独立按钮触发）
  const handleSubmit = () => {
    form
      .validateFields()
      .then(async (values) => {
        const raw = form.getFieldsValue();
        const current = { ...values, ...raw };
        const mode = TAB_TO_MODE[activeTab] ?? GroupingMode.SIZE_CLASSIFIED;

        // 构造扁平 GroupingRuleConfig
        let sizeClassified: SizeClassifiedConfig | undefined;
        let unifiedCapacity: number | undefined;
        if (mode === GroupingMode.SIZE_CLASSIFIED) {
          sizeClassified = {
            shortEdgeMin: Number(current.shortEdgeMin) || 0,
            shortEdgeMax: Number(current.shortEdgeMax) || 0,
            longEdgeMin: Number(current.longEdgeMin) || 0,
            longEdgeMax: Number(current.longEdgeMax) || 0,
            largeCapacity: current.largeCapacity == null || current.largeCapacity === ''
              ? null
              : Number(current.largeCapacity),
            standardCapacity: Number(current.standardCapacity) || 0,
            smallCapacity: current.smallCapacity == null || current.smallCapacity === ''
              ? null
              : Number(current.smallCapacity),
          };
        } else {
          unifiedCapacity = Number(current.unifiedCapacity) || 0;
        }

        const config: GroupingRuleConfig = {
          dimensions: [...hardRuleFields],
          ...(Object.keys(hardRuleParams).length > 0 && {
            dimensionParams: hardRuleParams,
          }),
          mode,
          ...(sizeClassified && { sizeClassified }),
          ...(unifiedCapacity !== undefined && { unifiedCapacity }),
        };

        // 共享校验郼底（多字段距约束：短边上下限 ≤ 长边对应上下限 等）
        const errors = validateGroupingRuleConfig(config);
        if (errors.length > 0) {
          message.warning(errors[0]);
          return;
        }

        try {
          await saveRulesMutation.mutateAsync(config);
          message.success('分架规则已保存；如需马上生效，请到优化排产页单击「使用最新规则重新分架」');
        } catch (err) {
          const apiError = err as { response?: { data?: { message?: string } } };
          message.error(apiError?.response?.data?.message ?? '保存失败，请重试');
          return;
        }

        // 跳转回优化排产页（使用者手动点「重新分架」验证效果）
        openTab({
          key: 'intelligent-scheduling',
          label: '优化排产',
          componentKey: 'IntelligentSchedulingPage',
        });
      })
      .catch((err) => {
        if (err?.errorFields?.length) {
          message.warning(err.errorFields[0]?.errors?.[0] || '请检查表单填写');
        }
      });
  };

  // 重置
  const handleReset = () => {
    form.resetFields();
    form.setFieldsValue(DEFAULT_VALUES);
    setActiveTab('1');
    setHardRuleFields([]);
    setHardRuleParams({});
    message.info('已重置为默认值');
  };

  if (!loaded) {
    return (
      <div
        className={cssStyles.flexCenter}
      >
        <Spin size="large" />
      </div>
    );
  }

  // Tab 1: 按尺寸分类
  const bySizeContent = (
    <div style={styles.tabContent}>
      <div style={styles.sectionTitle}>
        <div style={styles.indicator} />
        <span>阈值设置</span>
      </div>
      <div style={styles.tabRow}>
        <span style={styles.tabRowLabel}>短边范围:</span>
        <Space.Compact>
          <Form.Item
            name="shortEdgeMin"
            noStyle
            rules={[
              {
                validator: (_, v) => {
                  const max = form.getFieldValue('shortEdgeMax');
                  if (v != null && v !== '' && max != null && max !== '' && Number(v) > Number(max)) {
                    return Promise.reject('短边最小值不能大于最大值');
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <InputNumber
              className={cssStyles.w140}
              min={0}
              step={1}
              placeholder="最小值"
            />
          </Form.Item>
          <Input
            className={cssStyles.styled2}
            value="mm"
            readOnly
          />
        </Space.Compact>
        <MinusOutlined className={cssStyles.colored3} />
        <Space.Compact>
          <Form.Item
            name="shortEdgeMax"
            noStyle
            rules={[
              {
                validator: (_, v) => {
                  const min = form.getFieldValue('shortEdgeMin');
                  if (v != null && v !== '' && min != null && min !== '' && Number(min) > Number(v)) {
                    return Promise.reject('短边最大值不能小于最小值');
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <InputNumber
              className={cssStyles.w140}
              min={0}
              step={1}
              placeholder="最大值"
            />
          </Form.Item>
          <Input
            className={cssStyles.styled2}
            value="mm"
            readOnly
          />
        </Space.Compact>
      </div>
      <div style={styles.tabRow}>
        <span style={styles.tabRowLabel}>长边范围:</span>
        <Space.Compact>
          <Form.Item
            name="longEdgeMin"
            noStyle
            rules={[
              {
                validator: (_, v) => {
                  const max = form.getFieldValue('longEdgeMax');
                  if (v != null && v !== '' && max != null && max !== '' && Number(v) > Number(max)) {
                    return Promise.reject('长边最小值不能大于最大值');
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <InputNumber
              className={cssStyles.w140}
              min={0}
              step={1}
              placeholder="最小值"
            />
          </Form.Item>
          <Input
            className={cssStyles.styled2}
            value="mm"
            readOnly
          />
        </Space.Compact>
        <MinusOutlined className={cssStyles.colored3} />
        <Space.Compact>
          <Form.Item
            name="longEdgeMax"
            noStyle
            rules={[
              {
                validator: (_, v) => {
                  const min = form.getFieldValue('longEdgeMin');
                  if (v != null && v !== '' && min != null && min !== '' && Number(min) > Number(v)) {
                    return Promise.reject('长边最大值不能小于最小值');
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <InputNumber
              className={cssStyles.w140}
              min={0}
              step={1}
              placeholder="最大值"
            />
          </Form.Item>
          <Input
            className={cssStyles.styled2}
            value="mm"
            readOnly
          />
        </Space.Compact>
      </div>

      <div style={styles.sectionTitle}>
        <div style={styles.indicator} />
        <span>容量设置(若没有容量区分，可设置成相同数值)</span>
      </div>
      <div className={cssStyles.flexAlign4}>
        <div style={styles.tabRow}>
          <span style={styles.tabRowLabel}>大尺寸架子容量:</span>
          <Space.Compact>
            <Form.Item
              name="largeCapacity"
              noStyle
              rules={[
                {
                  validator: (_, v) => {
                    if (v != null && v !== '' && (Number(v) < 0 || !Number.isInteger(Number(v)))) {
                      return Promise.reject('请输入非负整数');
                    }
                    return Promise.resolve();
                  },
                },
              ]}
            >
              <InputNumber
                min={0}
                step={1}
                precision={0}
                className={cssStyles.w140}
                placeholder="片数"
              />
            </Form.Item>
            <Input
              className={cssStyles.styled2}
              value="片"
              readOnly
            />
          </Space.Compact>
        </div>
        <div style={styles.tabRow}>
          <span style={styles.tabRowLabel}>标准尺寸架子容量:</span>
          <Space.Compact>
            <Form.Item name="standardCapacity" noStyle>
              <InputNumber
                min={0}
                step={1}
                precision={0}
                className={cssStyles.w140}
                placeholder="片数"
              />
            </Form.Item>
            <Input
              className={cssStyles.styled2}
              value="片"
              readOnly
            />
          </Space.Compact>
        </div>
        <div style={styles.tabRow}>
          <span style={styles.tabRowLabel}>小尺寸架子容量:</span>
          <Space.Compact>
            <Form.Item name="smallCapacity" noStyle>
              <InputNumber
                min={0}
                step={1}
                precision={0}
                className={cssStyles.w140}
                placeholder="片数"
              />
            </Form.Item>
            <Input
              className={cssStyles.styled2}
              value="片"
              readOnly
            />
          </Space.Compact>
        </div>
      </div>
    </div>
  );

  // Tab 2: 统一容量
  const unifiedContent = (
    <div style={styles.tabContent}>
      <div style={styles.tabRow}>
        <span style={styles.tabRowLabel}>每组最大容量</span>
        <Space.Compact>
          <Form.Item
            name="unifiedCapacity"
            noStyle
            rules={[
              {
                validator: (_, v) => {
                  if (activeTab === '2') {
                    if (v == null || v === '' || Number(v) < 1 || !Number.isInteger(Number(v))) {
                      return Promise.reject('请输入大于 0 的整数');
                    }
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <InputNumber
              min={1}
              step={1}
              precision={0}
              className={cssStyles.w140}
              placeholder="片数"
            />
          </Form.Item>
          <Input
            className={cssStyles.styled2}
            value="片"
            readOnly
          />
        </Space.Compact>
      </div>
    </div>
  );

  return (
    <div style={styles.outerWrap}>
      <div style={styles.card}>
        <h3 style={styles.title}>AI分架/箱规则配置</h3>

        {/* 分架维度配置区 */}
        <div className={cssStyles.mt8} style={{ ...styles.sectionTitle }}>
          <div style={styles.indicator} />
          <span>分架维度配置</span>
          <Tooltip title="选择并排序分架维度，相同维度值的订单件归为一架，拖拽调整优先级">
            <QuestionCircleOutlined className={cssStyles.colored4} />
          </Tooltip>
        </div>

        <div style={styles.fieldSelector}>
          {/* 左侧：Checkbox 列表 */}
          <div style={styles.fieldSelectorLeft}>
            <div style={styles.fieldSelectorTitle}>可选字段</div>
            <div style={styles.checkboxList}>
              {fieldOptions.map((field) => (
                <div key={field.id} style={styles.checkboxItem}>
                  <Checkbox
                    checked={hardRuleFields.includes(field.id)}
                    onChange={(e) => handleFieldToggle(field.id, e.target.checked)}
                  >
                    {field.label}
                  </Checkbox>
                </div>
              ))}
            </div>
          </div>

          {/* 右侧：拖拽排序列表 */}
          <div style={styles.fieldSelectorRight}>
            <div style={styles.fieldSelectorTitle}>
              <span>已选：{hardRuleFields.length}个字段</span>
              {hardRuleFields.length > 0 && (
                <Typography.Link onClick={() => setHardRuleFields([])}>清空</Typography.Link>
              )}
            </div>
            <div style={styles.sortableList}>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
                modifiers={[restrictToVerticalAxis]}
              >
                <SortableContext items={hardRuleFields} strategy={verticalListSortingStrategy}>
                  {selectedFieldItems.map((item) => (
                    <SortableFieldItem
                      key={item.id}
                      id={item.id}
                      label={item.label}
                      isNumeric={fieldNumericMap[item.id]}
                      rangeConfig={hardRuleParams[item.id]}
                      onRemove={handleFieldRemove}
                      onSettingClick={handleSettingClick}
                    />
                  ))}
                </SortableContext>
              </DndContext>
              {hardRuleFields.length === 0 && (
                <div style={styles.emptyTip}>请从左侧选择分架维度</div>
              )}
            </div>
          </div>
        </div>

        {/* 容量规则区 */}
        <Form
          form={form}
          preserve={false}
          layout="inline"
          initialValues={DEFAULT_VALUES}
          className={cssStyles.blockDisplay}
          validateTrigger="onBlur"
        >
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={[
              {
                key: '1',
                label: (
                  <div>
                    <span>按尺寸分类</span>
                    <Tooltip title="根据产品尺寸大小进行分类,分别设置不同容量">
                      <QuestionCircleOutlined
                        className={cssStyles.colored4}
                      />
                    </Tooltip>
                  </div>
                ),
                children: bySizeContent,
              },
              {
                key: '2',
                label: (
                  <div>
                    <span>统一容量</span>
                    <Tooltip title="不区分尺寸类型，所有产品使用统一的架子容量">
                      <QuestionCircleOutlined
                        className={cssStyles.colored4}
                      />
                    </Tooltip>
                  </div>
                ),
                children: unifiedContent,
              },
            ]}
          />
        </Form>

        {/* 底部操作栏 */}
        <div style={styles.footer}>
          <Button onClick={handleReset}>重置</Button>
          <Button type="primary" onClick={handleSubmit}>
            保存配置
          </Button>
        </div>
      </div>

      {/* 范围分组配置弹窗 */}
      <Modal
        title={`${rangeModalField ? fieldLabelMap[rangeModalField] || rangeModalField : ''} - 分组规则`}
        open={rangeModalOpen}
        onOk={handleRangeModalOk}
        onCancel={() => setRangeModalOpen(false)}
        okText="确定"
        cancelText="取消"
        width={480}
        destroyOnHidden
      >
        <div className={cssStyles.mb16}>
          <div className={cssStyles.mb8}>匹配模式</div>
          <Segmented
            value={rangeModalMode}
            onChange={(v) => setRangeModalMode(v as 'exact' | 'range')}
            options={[
              { label: '精确匹配', value: 'exact' },
              { label: '范围分组', value: 'range' },
            ]}
          />
        </div>

        {rangeModalMode === 'range' && (
          <>
            <div className={cssStyles.mb8}>
              分段断点{rangeModalField && fieldUnitMap[rangeModalField] ? ` (${fieldUnitMap[rangeModalField]})` : ''}
            </div>
            <div className={cssStyles.flexCol}>
              {rangeModalBreakpoints.map((bp, index) => (
                <div key={index} className={cssStyles.flexAlign3}>
                  <Space.Compact>
                    <InputNumber
                      value={bp}
                      onChange={(v) => handleBreakpointChange(index, v)}
                      placeholder={`断点 ${index + 1}`}
                      className={cssStyles.w160}
                    />
                    {rangeModalField && fieldUnitMap[rangeModalField] ? (
                      <Input
                        className={cssStyles.styled3}
                        value={fieldUnitMap[rangeModalField]}
                        readOnly
                      />
                    ) : null}
                  </Space.Compact>
                  {rangeModalBreakpoints.length > 1 && (
                    <DeleteOutlined
                      className={cssStyles.colored5}
                      onClick={() => handleRemoveBreakpoint(index)}
                    />
                  )}
                </div>
              ))}
              <Button
                type="dashed"
                size="small"
                icon={<PlusOutlined />}
                onClick={handleAddBreakpoint}
                className={cssStyles.w160}
              >
                添加断点
              </Button>
            </div>

            {previewBuckets.length > 0 && (
              <div>
                <div className={cssStyles.mb8}>预览分组效果</div>
                <div className={cssStyles.flexRow}>
                  {previewBuckets.map((bucket) => (
                    <Tag key={bucket} color="blue">
                      {bucket}
                    </Tag>
                  ))}
                </div>
                <div className={cssStyles.colored6}>
                  相同范围区间内的记录将被分到同一架
                </div>
              </div>
            )}
          </>
        )}

        {rangeModalMode === 'exact' && (
          <div className={cssStyles.colored7}>
            精确匹配模式下，相同数值的记录将被分到同一架。
          </div>
        )}
      </Modal>
    </div>
  );
};

export default GroupingRulesConfigPage;
