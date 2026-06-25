import { EditOutlined, DownOutlined, PlusCircleOutlined, MinusCircleOutlined } from '@ant-design/icons';
import { AgGridCrudPage, PaneCard, Space, Modal } from '@pane/web-core';
import type { ColDef, ICellRendererParams, GetRowIdParams } from '@pane/web-core';
import { Button, Input, Select, Checkbox, App } from 'antd';
import React, { useState, useMemo, useCallback } from 'react';

import cssStyles from './GroupingDisplayList.module.css';
import { designTokens } from '@pane/web-core';


// ============== 类型定义 ==============

export interface GroupPieceItem {
  pieceId: string;
  pieceNo?: string;
  displayId?: string;
  productName?: string;
  dimensions?: string;
  sizeMmInternal?: string;
  sizeMmExternal?: string;
  quantity?: number;
  pieceCount?: number;
  glassPieceCount?: number;
  area?: number;
  processRoute?: string;
  customProcess?: string;
  rawMaterial?: string;
  deliveryDate?: string;
  orderId?: string;
  rawOrderId?: string;
  orderProductId?: string;
  customerName?: string;
  address?: string;
  orderType?: string;
  categoryName?: string;
  itemStatus?: string;
  status?: string;
  priority?: string;
  glassConfig?: string;
  remarks?: string;
  rawMaterialList?: unknown[];
  pieceLayers?: unknown[];
  shippingMethod?: string;
  packagingMethod?: string;
  shape?: string;
  batch?: string;
  productShortName?: string;
  schedulableQuantity?: number;
  layerIndex?: number;
  layerKey?: string;
  _sourcePieceId?: string;
  _layerIndex?: number;
  _layerMaterial?: string;
  _layerCode?: string;
  _layerOriginalIndex?: number;
  _layerOrigIdx?: number;
  layerCode?: string;
  _isLayerExpanded?: boolean;
  _layerRowId?: string;
  weight?: number;
  [key: string]: unknown;
}

export interface GroupItemData {
  id: string;
  name: string;
  data: GroupPieceItem[];
  groupType?: string;
  createTime?: string;
  parentGroupSeq?: number;
  layerIndex?: number;
  weight?: number;
}

interface GroupingDisplayListProps {
  groupList: GroupItemData[];
  onUpdateGroupName?: (params: { id: string; groupName: string }) => void;
  onMoveItems?: (fromGroupId: string, toGroupId: string, pieceIds: string[]) => void;
  onCreateGroup?: (name: string) => Promise<string>;
  currentAction?: string | null;
  checkedRowKeys?: Record<string, string[]>;
  setCheckedRowKeys?: React.Dispatch<React.SetStateAction<Record<string, string[]>>>;
  setGroupingRulesVisible?: () => void;
  showConfigGroupButton?: boolean;
  showMoveAction?: boolean;
  isPieceSelected?: (pieceId: string) => boolean;
  isLayerSelected?: (layerKey: string) => boolean;
  onPieceToggle?: (addedItems: GroupPieceItem[], removedKeys: string[]) => void;
  flattenByGlassLayer?: (data: GroupPieceItem[]) => GroupPieceItem[];
  subTableLayerColumns?: ColDef<GroupPieceItem>[];
  _hardRuleFields?: string[];
  selectionMode?: 'piece' | 'group';
  onGroupToggle?: (group: GroupItemData, selected: boolean) => void;
  selectedGroupIds?: Set<string>;
  lockedGroupIds?: Set<string>;
  onReRack?: () => void;
  reRackLoading?: boolean;
}

// ============== 常量 ==============

// 配对组颜色循环
const PAIR_COLORS = [
  designTokens.blue10, // 蓝
  designTokens.supportWarningBg, // 橙
  designTokens.supportSuccessBg, // 绿
  designTokens.supportErrorBg, // 红
  designTokens.supportInfoBg, // 紫
  '#00b4d8', // 青 (fallback)
];

const PAIR_BORDER_COLORS: Record<string, string> = {
  [designTokens.blue10]: designTokens.blue50,
  [designTokens.supportWarningBg]: designTokens.supportWarning,
  [designTokens.supportSuccessBg]: designTokens.supportSuccess,
  [designTokens.supportErrorBg]: designTokens.supportError,
  [designTokens.supportInfoBg]: designTokens.supportInfoBg,
  '#00b4d8': '#0077b6',
};

// ============== 内联样式 ==============

const styles = {
  container: {} as React.CSSProperties,
  editWrap: { display: 'flex', alignItems: 'center', gap: designTokens.spacing03 } as React.CSSProperties,
  editInput: { width: 100 } as React.CSSProperties,
  editSaveBtn: { color: designTokens.blue60, padding: 0 } as React.CSSProperties,
  editCancelBtn: { color: designTokens.textPlaceholder, padding: 0 } as React.CSSProperties,
  nameWrap: { display: 'flex', flexDirection: 'column' as const } as React.CSSProperties,
  nameRow: { display: 'flex', alignItems: 'center', gap: designTokens.spacing02 } as React.CSSProperties,
  nameText: { color: designTokens.textPrimary, fontWeight: 500 } as React.CSSProperties,
  pairBadge: { fontSize: 10, color: designTokens.textPlaceholder, background: designTokens.layer01, borderRadius: designTokens.radiusXxs, padding: '0 4px', marginLeft: designTokens.spacing02 } as React.CSSProperties,

  moveBtn: { color: designTokens.blue60, padding: 0, display: 'inline-flex', alignItems: 'center', gap: designTokens.spacing02 } as React.CSSProperties,
  moveBtnIcon: { fontSize: designTokens.fontSizeCaption } as React.CSSProperties,
  modalContent: { padding: designTokens.spacing06 } as React.CSSProperties,
  modalLabel: { marginBottom: designTokens.spacing03, color: designTokens.textSecondary, fontSize: designTokens.fontSizeHeading02 } as React.CSSProperties,
  moveGroupHeader: { display: 'flex', alignItems: 'center', gap: designTokens.spacing03, marginBottom: designTokens.spacing05 } as React.CSSProperties,
  indicator: { width: 3, height: 14, background: designTokens.blue60 } as React.CSSProperties,
  moveGroupTitle: { fontWeight: 500, color: designTokens.textPrimary, fontSize: designTokens.fontSizeHeading02 } as React.CSSProperties,
  moveGroupSubtitle: { color: designTokens.textPlaceholder, fontSize: designTokens.fontSizeCaption } as React.CSSProperties,
  moveGroupFooter: { marginTop: designTokens.spacing05, display: 'flex', alignItems: 'center', justifyContent: 'space-between' } as React.CSSProperties,
  moveGroupFooterLeft: { display: 'flex', alignItems: 'center', gap: designTokens.spacing03 } as React.CSSProperties,
  selectAllBtn: { background: designTokens.layer01, minWidth: 52, color: designTokens.textSecondary, border: 'none', borderRadius: 4 } as React.CSSProperties,
  dropdownExtra: { display: 'flex', flexDirection: 'column' as const } as React.CSSProperties,
  dropdownMenu: { maxHeight: 200, overflowY: 'auto' as const } as React.CSSProperties,
  dropdownDivider: { borderTop: '1px solid designTokens.borderDefault', padding: designTokens.spacing03 } as React.CSSProperties,
  newGroupBtn: { width: '100%', textAlign: 'left' as const, color: designTokens.blue60 } as React.CSSProperties,
};

// ============== 组件 ==============

 
const GroupingDisplayList: React.FC<GroupingDisplayListProps> = ({
  groupList,
  onUpdateGroupName,
  onMoveItems,
  onCreateGroup,
  currentAction,
  checkedRowKeys,
  setCheckedRowKeys,
  setGroupingRulesVisible,
  showConfigGroupButton = true,
  showMoveAction = true,
  isPieceSelected,
  isLayerSelected,
  onPieceToggle,
  flattenByGlassLayer,
  subTableLayerColumns,
  _hardRuleFields,
  selectionMode = 'piece',
  onGroupToggle,
  selectedGroupIds,
  lockedGroupIds,
  onReRack,
  reRackLoading,
}) => {
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [tempGroupName, setTempGroupName] = useState('');

  // 移动相关状态
  const [moveSingleVisible, setMoveSingleVisible] = useState(false);
  const [moveGroupVisible, setMoveGroupVisible] = useState(false);
  const [createGroupVisible, setCreateGroupVisible] = useState(false);

  const [activeGroup, setActiveGroup] = useState<GroupItemData | null>(null);
  const [activePiece, setActivePiece] = useState<GroupPieceItem | null>(null);
  const [selectedMovePieceIds, setSelectedMovePieceIds] = useState<string[]>([]);
  const [targetGroupId, setTargetGroupId] = useState<string | null>(null);
  const [newGroupName, setNewGroupName] = useState('');
  const [selectedGroupRowKeys, setSelectedGroupRowKeys] = useState<React.Key[]>([]);

  // 获取 antd App 实例
  const { message } = App.useApp();

  // 分架展开/折叠状态（默认全部折叠）
  const [expandedGroupIds, setExpandedGroupIds] = useState<Set<string>>(new Set());

  const handleStartEdit = useCallback((group: GroupItemData) => {
    setEditingGroupId(group.id);
    setTempGroupName(group.name);
  }, []);

  const handleSaveEdit = useCallback((groupId: string) => {
    if (tempGroupName.trim()) {
      onUpdateGroupName?.({ id: groupId, groupName: tempGroupName });
    }
    setEditingGroupId(null);
  }, [tempGroupName, onUpdateGroupName]);

  const handleCancelEdit = useCallback(() => {
    setEditingGroupId(null);
  }, []);

  // 处理移动单条数据
  const handleOpenMoveSingle = (group: GroupItemData, piece: GroupPieceItem) => {
    setActiveGroup(group);
    setActivePiece(piece);
    setTargetGroupId(null);
    setMoveSingleVisible(true);
  };

  const confirmMoveSingle = () => {
    if (!targetGroupId) {
      message.warning('请选择目标分架');
      return;
    }
    if (activeGroup && activePiece) {
      onMoveItems?.(activeGroup.id, targetGroupId, [activePiece.pieceId]);
    }
    setMoveSingleVisible(false);
  };

  // 处理移动组（多选）
  const handleOpenMoveGroup = useCallback((group: GroupItemData) => {
    if (!group.data || group.data.length === 0) {
      message.warning('该分架下暂无成品件可移动');
      return;
    }
    setActiveGroup(group);
    setSelectedMovePieceIds([]);
    setTargetGroupId(null);
    setMoveGroupVisible(true);
  }, [message]);

  const confirmMoveGroup = () => {
    if (!targetGroupId) {
      message.warning('请选择目标分架');
      return;
    }
    if (selectedMovePieceIds.length === 0) {
      message.warning('请选择要移动的成品件');
      return;
    }
    if (activeGroup) {
      onMoveItems?.(activeGroup.id, targetGroupId, selectedMovePieceIds);
    }
    setMoveGroupVisible(false);
  };

  // 处理新建分架
  const handleCreateNewGroup = async () => {
    if (!newGroupName.trim()) {
      message.warning('请输入分架名称');
      return;
    }
    const isExist = groupList.some((g) => g.name === newGroupName.trim());
    if (isExist) {
      message.warning('分架名称已存在，请重新输入');
      return;
    }
    const newId = await onCreateGroup?.(newGroupName);
    setNewGroupName('');
    setCreateGroupVisible(false);
    setTimeout(() => {
      if (moveGroupVisible || moveSingleVisible) {
        setTargetGroupId(newId || null);
      }
    }, 0);
  };

  const showCheckbox = selectionMode === 'group'
    ? !!onGroupToggle
    : !!(onPieceToggle || (currentAction && checkedRowKeys && setCheckedRowKeys));

  // 获取当前分架中可选择的pieceId列表
  const getSelectablePieceIds = useCallback((group: GroupItemData) => {
    const data = group?.data || [];
    const ids = data.map((item) => item.pieceId);
    if (onPieceToggle) return ids;
    if (!isPieceSelected) return ids;
    return ids.filter((id) => !isPieceSelected(id));
  }, [onPieceToggle, isPieceSelected]);

  // 配对组映射
  const pairMap = useMemo(() => {
    const map = new Map<number, string[]>();
    (groupList || []).forEach((g) => {
      const pSeq = g.parentGroupSeq;
      if (pSeq != null) {
        if (!map.has(pSeq)) map.set(pSeq, []);
        map.get(pSeq)!.push(g.id);
      }
    });
    return map;
  }, [groupList]);

  const pairColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    let colorIdx = 0;
    pairMap.forEach((ids) => {
      if (ids.length > 1) {
        const color = PAIR_COLORS[colorIdx % PAIR_COLORS.length];
        ids.forEach((id) => { map[id] = color!; });
        colorIdx++;
      }
    });
    return map;
  }, [pairMap]);

  // 主表列定义
  const parentColumnDefs: ColDef<GroupItemData>[] = useMemo(() => [
    {
      headerName: '组名',
      field: 'name',
      pinned: 'left' as const,
      minWidth: 200,
      suppressSizeToFit: true,
      cellRenderer: (params: ICellRendererParams<GroupItemData>) => {
        const record = params.data!;
        const val = params.value;
        return (
          <div>
            {editingGroupId === record.id ? (
              <div style={styles.editWrap}>
                <Input
                  size="small"
                  autoFocus
                  value={tempGroupName}
                  onChange={(e) => setTempGroupName(e.target.value)}
                  style={styles.editInput}
                />
                <Button type="link" size="small" style={styles.editSaveBtn} onClick={() => handleSaveEdit(record.id)}>
                  保存
                </Button>
                <Button type="link" size="small" style={styles.editCancelBtn} onClick={handleCancelEdit}>
                  取消
                </Button>
              </div>
            ) : (
              <div style={styles.nameWrap}>
                <div style={styles.nameRow}>
                  <span style={styles.nameText}>{val}</span>
                  {record.layerIndex != null && record.parentGroupSeq != null && (
                    <span style={styles.pairBadge}>配对组 {record.parentGroupSeq}</span>
                  )}
                  <Button
                    type="text"
                    size="small"
                    className={cssStyles.p0}
                    icon={<EditOutlined className={cssStyles.colored} />}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleStartEdit(record);
                    }}
                  />
                </div>

              </div>
            )}
          </div>
        );
      },
    },
    {
      headerName: '成品名',
      pinned: 'left' as const,
      width: 100,
      cellRenderer: (params: ICellRendererParams<GroupItemData>) => {
        const data = params.data?.data || [];
        if (data.length === 0) return '-';
        const names = [...new Set(data.map((d) => d.productName).filter(Boolean))];
        return names.length > 1 ? '多品' : names[0] || '-';
      },
    },
    {
      headerName: '片数',
      width: 60,
      cellRenderer: (params: ICellRendererParams<GroupItemData>) => {
        const data = params.data?.data || [];
        return data.reduce((s, d) => s + (Number(d.glassPieceCount) || 0), 0);
      },
    },
    {
      headerName: '工艺路线',
      width: 110,
      cellRenderer: (params: ICellRendererParams<GroupItemData>) => {
        const data = params.data?.data || [];
        const val = data[0]?.processRoute;
        if (!val) return '-';
        return (
          <span>
            {val.split('->').map((item, index, arr) => (
              <React.Fragment key={index}>
                <span style={item === '打孔' ? { color: designTokens.supportError } : undefined}>{item}</span>
                {index < arr.length - 1 && '->'}
              </React.Fragment>
            ))}
          </span>
        );
      },
    },
    {
      headerName: '面积(m²)',
      cellRenderer: (params: ICellRendererParams<GroupItemData>) => {
        const data = params.data?.data || [];
        const total = data.reduce((s, d) => s + (Number(d.area) || 0), 0);
        return total > 0 ? total.toFixed(2) : '-';
      },
    },
    {
      headerName: '创建时间',
      field: 'createTime',
      valueFormatter: (params) => params.value || '-',
    },
    ...(showMoveAction ? [{
      headerName: '操作',
      width: 80,
      pinned: 'right' as const,
      cellRenderer: (params: ICellRendererParams<GroupItemData>) => (
        <div className={cssStyles.flexJustify}>
          <Button type="link" style={styles.moveBtn} onClick={() => handleOpenMoveGroup(params.data!)}>
            移动 <DownOutlined style={styles.moveBtnIcon} />
          </Button>
        </div>
      ),
    }] as ColDef<GroupItemData>[] : []),
  ], [editingGroupId, tempGroupName, handleSaveEdit, handleCancelEdit, handleStartEdit, showMoveAction, handleOpenMoveGroup]);

  // ============== 子表渲染 (替代 expandedRowRender) ==============
  const renderChildGrid = (record: GroupItemData) => {
    const rawData = record.data || [];
    const flatData = flattenByGlassLayer
      ? flattenByGlassLayer(rawData).sort((a, b) => (a._layerIndex ?? 0) - (b._layerIndex ?? 0))
      : rawData;

    const childColumnDefs: ColDef<GroupPieceItem>[] = [
      // 自定义 checkbox 列（子表）
      ...(showCheckbox ? [{
        headerName: '',
        width: 36,
        maxWidth: 36,
        pinned: 'left' as const,
        sortable: false,
        suppressMovable: true,
        suppressSizeToFit: true,
        cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'center' } as React.CSSProperties,
        cellRenderer: (params: ICellRendererParams<GroupPieceItem>) => {
          // 分架模式：复选框跟随父组选中状态，禁用交互
          if (selectionMode === 'group') {
            const groupSelected = selectedGroupIds?.has(record.id) ?? false;
            return <Checkbox checked={groupSelected} disabled />;
          }
          const item = params.data!;
          const layerKey = item._layerRowId!;
          const pieceKey = item._sourcePieceId ?? item.pieceId;
          const isSelected = onPieceToggle
            ? (isLayerSelected?.(layerKey) ?? isPieceSelected?.(pieceKey))
            : ((checkedRowKeys || {})[record.id] || []).includes(pieceKey);
          const isDisabled = isPieceSelected ? isPieceSelected(pieceKey) : false;
          return (
            <Checkbox
              checked={isSelected || false}
              disabled={isDisabled}
              onChange={(e) => {
                if (onPieceToggle) {
                  if (e.target.checked) {
                    const rawItem = rawData.find((d) =>
                      (d.layerKey && d.layerKey === layerKey) ||
                      (d.pieceId === item._sourcePieceId && !d._isLayerExpanded),
                    );
                    onPieceToggle([{
                      ...(rawItem || {}),
                      pieceId: item._sourcePieceId!,
                      layerKey: layerKey,
                      _sourcePieceId: item._sourcePieceId!,
                      _layerIndex: item._layerIndex,
                      _layerMaterial: item._layerMaterial ?? '-',
                      _layerCode: item._layerCode ?? '',
                      _layerOriginalIndex: item._layerOriginalIndex ?? -1,
                    } as GroupPieceItem], []);
                  } else {
                    onPieceToggle([], [layerKey]);
                  }
                } else {
                  setCheckedRowKeys?.((prev) => {
                    const prevKeys = (prev || {})[record.id] || [];
                    const newKeys = e.target.checked
                      ? [...new Set([...prevKeys, pieceKey])]
                      : prevKeys.filter((k) => k !== pieceKey);
                    return { ...(prev || {}), [record.id]: newKeys };
                  });
                }
              }}
            />
          );
        },
      }] as ColDef<GroupPieceItem>[] : []),
      ...(subTableLayerColumns || []),
      ...(showMoveAction ? [{
        headerName: '操作',
        width: 100,
        pinned: 'right' as const,
        cellRenderer: (params: ICellRendererParams<GroupPieceItem>) => {
          const originalPiece = rawData.find(
            (p) => (p.pieceId ?? p.id) === params.data?._sourcePieceId,
          );
          return (
            <div className={cssStyles.flexJustify}>
              <Button type="link" style={styles.moveBtn} onClick={() => handleOpenMoveSingle(record, originalPiece || params.data!)}>
                移动 <DownOutlined style={styles.moveBtnIcon} />
              </Button>
            </div>
          );
        },
      }] as ColDef<GroupPieceItem>[] : []),
    ];

    return (
      <div className={cssStyles.p4px0} style={{ width: '100%', boxSizing: 'border-box' }}>
        <AgGridCrudPage<GroupPieceItem>
          rowData={flatData}
          columnDefs={childColumnDefs}
          getRowId={(params) => params.data?._layerRowId ?? ''}
          autoHeight
          suppressHorizontalScroll
          pagination={false}
          showToolbar={false}
          enableRowSelection={false}
        />
      </div>
    );
  };

  // ============== 主表 Grid 数据（交叉 group + detail 行）==============
  type GridRow = GroupItemData & { _isDetail?: boolean; _parentGroup?: GroupItemData };

  const gridData: GridRow[] = useMemo(() => {
    const rows: GridRow[] = [];
    for (const group of groupList) {
      rows.push(group);
      if (expandedGroupIds.has(group.id)) {
        rows.push({
          ...group,
          id: `detail_${group.id}`,
          _isDetail: true,
          _parentGroup: group,
        });
      }
    }
    return rows;
  }, [groupList, expandedGroupIds]);

  // ============== 主表 checkbox 列逻辑 ==============
  const getGroupCheckboxState = useCallback((record: GroupItemData) => {
    if (selectionMode === 'group') {
      const isLocked = lockedGroupIds?.has(record.id) || false;
      return {
        checked: selectedGroupIds?.has(record.id) || false,
        disabled: isLocked || (record.data || []).length === 0,
        indeterminate: false,
      };
    }
    if (onPieceToggle) {
      const data = record.data || [];
      if (data.length === 0) return { checked: false, disabled: true, indeterminate: false };
      const selectedCount = data.filter((item) => isLayerSelected?.(item.layerKey!) ?? isPieceSelected?.(item.pieceId)).length;
      return {
        checked: selectedCount === data.length,
        disabled: false,
        indeterminate: selectedCount > 0 && selectedCount < data.length,
      };
    }
    // 传统模式
    const data = record.data || [];
    if (data.length === 0) return { checked: false, disabled: true, indeterminate: false };
    const selectableIds = getSelectablePieceIds(record);
    return {
      checked: selectedGroupRowKeys.includes(record.id),
      disabled: data.length > 0 && selectableIds.length === 0,
      indeterminate: false,
    };
  }, [selectionMode, selectedGroupIds, lockedGroupIds, onPieceToggle, isLayerSelected, isPieceSelected, selectedGroupRowKeys, getSelectablePieceIds]);

  const handleGroupSelect = useCallback((record: GroupItemData, selected: boolean) => {
    if (selectionMode === 'group') {
      if (lockedGroupIds?.has(record.id)) return; // 锁定分架不可切换
      onGroupToggle?.(record, selected);
      return;
    }
    if (onPieceToggle) {
      const groupData = record.data || [];
      if (selected) {
        const itemsToAdd = groupData.filter((item) => !(isLayerSelected?.(item.layerKey!) ?? isPieceSelected?.(item.pieceId)));
        if (itemsToAdd.length > 0) {
          onPieceToggle(itemsToAdd.map((item) => ({
            ...item,
            pieceId: item._sourcePieceId ?? item.pieceId,
            layerKey: item.layerKey ?? (item.pieceId + '__layer_0'),
            _sourcePieceId: item._sourcePieceId ?? item.pieceId,
            _layerIndex: item._layerIndex ?? 0,
            _layerMaterial: item._layerMaterial ?? '-',
            _layerCode: item._layerCode ?? item.layerCode ?? '',
            _layerOriginalIndex: item._layerOriginalIndex ?? -1,
          })), []);
        }
      } else {
        const keysToRemove = groupData
          .filter((item) => isLayerSelected?.(item.layerKey!) ?? isPieceSelected?.(item.pieceId))
          .map((item) => item.layerKey ?? (item.pieceId + '__layer_0'));
        if (keysToRemove.length > 0) onPieceToggle([], keysToRemove);
      }
      return;
    }
    // 传统模式
    const selectableIds = getSelectablePieceIds(record);
    if (!selectableIds.length) return;
    if (selected) {
      setSelectedGroupRowKeys((prev) => [...new Set([...prev, record.id])]);
    } else {
      setSelectedGroupRowKeys((prev) => prev.filter((k) => k !== record.id));
    }
    setCheckedRowKeys?.((prev) => {
      const next = { ...(prev || {}) };
      const prevGroupKeys = next[record.id] || [];
      if (selected) {
        const set = new Set(prevGroupKeys);
        selectableIds.forEach((id) => set.add(id));
        next[record.id] = Array.from(set);
      } else {
        const remaining = prevGroupKeys.filter((id) => !selectableIds.includes(id));
        if (remaining.length > 0) { next[record.id] = remaining; } else { delete next[record.id]; }
      }
      return next;
    });
  }, [selectionMode, onGroupToggle, onPieceToggle, isLayerSelected, isPieceSelected, lockedGroupIds, getSelectablePieceIds, setCheckedRowKeys]);

  const handleGroupSelectAll = useCallback((selected: boolean) => {
    if (selectionMode === 'group') {
      groupList.forEach((g) => {
        if ((g.data || []).length > 0 && !lockedGroupIds?.has(g.id)) onGroupToggle?.(g, selected);
      });
      return;
    }
    if (onPieceToggle) {
      if (selected) {
        const allToAdd: GroupPieceItem[] = [];
        groupList.forEach((g) => {
          (g.data || []).forEach((item) => {
            if (!(isLayerSelected?.(item.layerKey!) ?? isPieceSelected?.(item.pieceId))) {
              allToAdd.push({ ...item, pieceId: item._sourcePieceId ?? item.pieceId, layerKey: item.layerKey ?? (item.pieceId + '__layer_0'), _sourcePieceId: item._sourcePieceId ?? item.pieceId, _layerIndex: item._layerIndex ?? 0, _layerMaterial: item._layerMaterial ?? '-', _layerCode: item._layerCode ?? item.layerCode ?? '', _layerOriginalIndex: item._layerOriginalIndex ?? -1 });
            }
          });
        });
        if (allToAdd.length > 0) onPieceToggle(allToAdd, []);
      } else {
        const allToRemove: string[] = [];
        groupList.forEach((g) => {
          (g.data || []).forEach((item) => {
            if (isLayerSelected?.(item.layerKey!) ?? isPieceSelected?.(item.pieceId)) {
              allToRemove.push(item.layerKey ?? (item.pieceId + '__layer_0'));
            }
          });
        });
        if (allToRemove.length > 0) onPieceToggle([], allToRemove);
      }
      return;
    }
    // 传统模式
    if (selected) {
      setSelectedGroupRowKeys(groupList.map((g) => g.id));
      setCheckedRowKeys?.((prev) => {
        const next = { ...(prev || {}) };
        groupList.forEach((group) => {
          const ids = getSelectablePieceIds(group);
          if (!ids.length) return;
          const set = new Set(next[group.id] || []);
          ids.forEach((id) => set.add(id));
          next[group.id] = Array.from(set);
        });
        return next;
      });
    } else {
      setSelectedGroupRowKeys([]);
      setCheckedRowKeys?.((prev) => {
        const next = { ...(prev || {}) };
        groupList.forEach((group) => {
          const ids = getSelectablePieceIds(group);
          if (!ids.length) return;
          const prevKeys = next[group.id] || [];
          const remaining = prevKeys.filter((id) => !ids.includes(id));
          if (remaining.length > 0) { next[group.id] = remaining; } else { delete next[group.id]; }
        });
        return next;
      });
    }
  }, [selectionMode, groupList, onGroupToggle, onPieceToggle, isLayerSelected, isPieceSelected, lockedGroupIds, getSelectablePieceIds, setCheckedRowKeys]);

  // 组装含 checkbox 的主表列
  const fullParentColumnDefs: ColDef<GridRow>[] = useMemo(() => {
    const cols: ColDef<GridRow>[] = [];
    if (showCheckbox) {
      const allStates = groupList.map((g) => getGroupCheckboxState(g));
      const allChecked = allStates.length > 0 && allStates.every((s) => s.checked || s.disabled);
      const someChecked = allStates.some((s) => s.checked || s.indeterminate);
      cols.push({
        headerName: '',
        width: 36,
        maxWidth: 36,
        pinned: 'left',
        sortable: false,
        suppressMovable: true,
        suppressSizeToFit: true,
        cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'center' },
        headerComponent: () => (
          <Checkbox
            checked={allChecked}
            indeterminate={someChecked && !allChecked}
            onChange={(e) => handleGroupSelectAll(e.target.checked)}
          />
        ),
        cellRenderer: (params: ICellRendererParams<GridRow>) => {
          if (params.data?._isDetail) return null;
          const state = getGroupCheckboxState(params.data as GroupItemData);
          return (
            <Checkbox
              checked={state.checked}
              disabled={state.disabled}
              indeterminate={state.indeterminate}
              onChange={(e) => handleGroupSelect(params.data as GroupItemData, e.target.checked)}
            />
          );
        },
      });
    }
    // 展开/折叠箭头列
    cols.push({
      headerName: '',
      width: 36,
      maxWidth: 36,
      pinned: 'left',
      sortable: false,
      suppressMovable: true,
      suppressSizeToFit: true,
      cellStyle: { display: 'flex', alignItems: 'center', justifyContent: 'center' },
      cellRenderer: (params: ICellRendererParams<GridRow>) => {
        if (params.data?._isDetail) return null;
        const groupId = params.data?.id;
        if (!groupId) return null;
        const isExpanded = expandedGroupIds.has(groupId);
        return (
          <span
            className={cssStyles.colored2}
            onClick={() => {
              setExpandedGroupIds((prev) => {
                const next = new Set(prev);
                if (next.has(groupId)) next.delete(groupId);
                else next.add(groupId);
                return next;
              });
            }}
          >
            {isExpanded ? <MinusCircleOutlined className={cssStyles.text14} /> : <PlusCircleOutlined className={cssStyles.text14} />}
          </span>
        );
      },
    });
    cols.push(...(parentColumnDefs as ColDef<GridRow>[]));
    // 所有非固定列自适应屏幕宽度
    cols.forEach((col, i) => {
      if (!col.pinned && !col.suppressSizeToFit) {
        cols[i] = { ...col, flex: 1, minWidth: (col.width as number) || 100 };
      }
    });
    return cols;
  }, [showCheckbox, parentColumnDefs, groupList, getGroupCheckboxState, handleGroupSelectAll, handleGroupSelect, expandedGroupIds]);

  // detail 行高估算
  const getDetailRowHeight = useCallback((group: GroupItemData) => {
    const rawData = group.data || [];
    const flatData = flattenByGlassLayer ? flattenByGlassLayer(rawData) : rawData;
    return 36 + Math.max(flatData.length, 1) * 36 + 16;
  }, [flattenByGlassLayer]);

  // Select 下拉附加新建分架按钮
  const selectDropdownRender = (menu: React.ReactElement) => (
    <div style={styles.dropdownExtra}>
      <div style={styles.dropdownMenu}>{menu}</div>
      <div style={styles.dropdownDivider}>
        <Button
          type="text"
          size="small"
          icon={<PlusCircleOutlined />}
          style={styles.newGroupBtn}
          onClick={() => setCreateGroupVisible(true)}
        >
          新建分架
        </Button>
      </div>
    </div>
  );

  const groupOptions = groupList
    .filter((g) => g.id !== activeGroup?.id)
    .map((g) => ({ label: g.name, value: g.id }));

  return (
    <div style={styles.container}>
      {showConfigGroupButton && setGroupingRulesVisible && (
        <div className={cssStyles.mb16}>
          <Space>
            <Button type="primary" onClick={setGroupingRulesVisible}>
              智能分架配置
            </Button>
            {onReRack && (
              <Button onClick={onReRack} loading={reRackLoading}>
                重新分架
              </Button>
            )}
          </Space>
        </div>
      )}

      <PaneCard className="panel-content">
        <AgGridCrudPage<GridRow>
          rowData={gridData}
        columnDefs={fullParentColumnDefs}
        getRowId={(params) => params.data?.id ?? ''}
        autoHeight
        autoSizeStrategy={{ type: 'fitGridWidth' }}
        onRowDataUpdated={(e: { api: { autoSizeColumns: (cols: string[]) => void } }) => {
          setTimeout(() => { e.api.autoSizeColumns(['name']); }, 0);
        }}
        isFullWidthRow={(params) => params.rowNode.data?._isDetail === true}
        fullWidthCellRenderer={(params: ICellRendererParams<GridRow>) =>
          renderChildGrid(params.data?._parentGroup || params.data as GroupItemData)
        }
        getRowHeight={(params) => {
          if ((params.data as GridRow)?._isDetail) {
            return getDetailRowHeight((params.data as GridRow)._parentGroup || params.data as GroupItemData);
          }
          return undefined;
        }}
        getRowStyle={(params): Record<string, string | number> | undefined => {
          if ((params.data as GridRow)?._isDetail) return { padding: 0, overflow: 'visible' };
          const bgColor = pairColorMap[(params.data as GridRow)?.id || ''];
          if (bgColor) return { backgroundColor: bgColor, borderLeft: `3px solid ${PAIR_BORDER_COLORS[bgColor] || bgColor}` };
          return undefined;
        }}
        pagination={false}
        showToolbar={false}
          enableRowSelection={false}
        />
      </PaneCard>

      {/* 移动至 Modal (单条) */}
      <Modal
        title="移动至"
        open={moveSingleVisible}
        onOk={confirmMoveSingle}
        onCancel={() => setMoveSingleVisible(false)}
        width={568}
      >
        <div style={styles.modalContent}>
          <div style={styles.modalLabel}>分架名称</div>
          <Select
            placeholder="请选择分架"
            value={targetGroupId || undefined}
            onChange={setTargetGroupId}
            className={cssStyles.w100}
            options={groupOptions}
            popupRender={selectDropdownRender}
          />
        </div>
      </Modal>

      {/* 移动组 Modal (多选) */}
      <Modal
        title="移动组"
        open={moveGroupVisible}
        onOk={confirmMoveGroup}
        onCancel={() => setMoveGroupVisible(false)}
        width={900}
      >
        <div className={cssStyles.p24}>
          <div style={styles.moveGroupHeader}>
            <div style={styles.indicator} />
            <span style={styles.moveGroupTitle}>{activeGroup?.name}</span>
            <span style={styles.moveGroupSubtitle}>（选择组内成品件至其他分架）</span>
          </div>
          {(() => {
            const rawData = activeGroup?.data || [];
            const flatData = flattenByGlassLayer
              ? flattenByGlassLayer(rawData).sort((a, b) => (a._layerIndex ?? 0) - (b._layerIndex ?? 0))
              : rawData;
            const moveColumns = (subTableLayerColumns || []).filter((col) =>
              ['层编码', '材质', '成品名/玻璃结构', '宽', '高'].includes(String((col as { headerName?: string }).headerName || '')),
            );
            const moveColDefs: ColDef<GroupPieceItem>[] = [
              {
                headerName: '',
                width: 50,
                cellRenderer: (params: ICellRendererParams<GroupPieceItem>) => {
                  if (!params.data) return null;
                  const sourceId = params.data._sourcePieceId ?? params.data.pieceId;
                  return (
                    <Checkbox
                      checked={selectedMovePieceIds.includes(sourceId)}
                      onChange={() => {
                        setSelectedMovePieceIds((prev) =>
                          prev.includes(sourceId) ? prev.filter((id) => id !== sourceId) : [...prev, sourceId],
                        );
                      }}
                    />
                  );
                },
              },
              ...moveColumns,
            ];
            return (
              <AgGridCrudPage<GroupPieceItem>
                rowData={flatData}
                columnDefs={moveColDefs}
                getRowId={(params: GetRowIdParams<GroupPieceItem>) => params.data._layerRowId!}
                autoHeight
                pagination={false}
                showToolbar={false}
                enableRowSelection={false}
              />
            );
          })()}
          <div style={styles.moveGroupFooter}>
            <div style={styles.moveGroupFooterLeft}>
              <Button
                size="small"
                style={styles.selectAllBtn}
                onClick={() => {
                  const allKeys = activeGroup?.data?.map((p) => p.pieceId) || [];
                  setSelectedMovePieceIds(
                    selectedMovePieceIds.length === allKeys.length ? [] : allKeys,
                  );
                }}
              >
                全选
              </Button>
              <Select
                placeholder="移动至"
                value={targetGroupId || undefined}
                onChange={setTargetGroupId}
                className={cssStyles.w160}
                options={groupOptions}
                popupRender={selectDropdownRender}
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* 新建分架 Modal */}
      <Modal
        title="新建分架"
        open={createGroupVisible}
        onOk={handleCreateNewGroup}
        onCancel={() => setCreateGroupVisible(false)}
        width={568}
        destroyOnHidden
      >
        <div style={styles.modalContent}>
          <div style={styles.modalLabel}>
            分架名称 <span className={cssStyles.support_error}>*</span>
          </div>
          <Input
            placeholder="请输入分架名称"
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
};

export default React.memo(GroupingDisplayList);
