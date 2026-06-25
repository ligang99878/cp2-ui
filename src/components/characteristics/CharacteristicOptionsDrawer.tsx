'use client';

import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { Space, Tag, AgGridCrudPage, confirmDeleteWithAck, designTokens as dt, useSiteConfig, Modal } from '@pane/web-core';
import { useMutation } from '@tanstack/react-query';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Empty, Button, Tooltip, App, Form, Input, InputNumber, Select } from 'antd';
import React, { useCallback, useState } from 'react';

import styles from './CharacteristicOptionsDrawer.module.css';
import ReverseCharacteristicReferencesPanel from './ReverseCharacteristicReferencesPanel';
import type { CharacteristicItem, CharacteristicOptionItem } from './types';

// Characteristic option row type
type CharOptionRow = { id?: string | number } & Record<string, unknown>;

interface CharacteristicOptionsDrawerProps {
  /** 抽屉是否打开 */
  open: boolean;
  /** 当前管理选项的扩展属性（含 options 列表）；为空时不显示内容 */
  characteristic?: CharacteristicItem;
  /** 关闭抽屉 */
  onClose: () => void;
  /** 选项数据有变更时触发，用于通知父组件刷新数据 */
  onChanged: () => void;
}

/**
 * 扩展属性选项管理抽屉。
 *
 * 包含：
 * 1. 选项列表 Modal（AG Grid）+ 反向引用面板（哪些物料使用该属性）
 * 2. 选项 新增/编辑 Modal
 *
 * 从 CharacteristicsPage.tsx 拆分而来，保持原有交互行为不变。
 */
const CharacteristicOptionsDrawer: React.FC<CharacteristicOptionsDrawerProps> = ({
  open,
  characteristic,
  onClose,
  onChanged,
}) => {
  const { apiClient } = useSiteConfig();
  const { message, modal } = App.useApp();

  // 选项 新增/编辑 Modal 状态
  const [optDrawer, setOptDrawer] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    characteristicId?: string;
    record?: CharacteristicOptionItem;
  }>({ open: false, mode: 'create' });
  const [optForm] = Form.useForm();

  // ── Option mutations ───────────────────────────────────────────
  // 注：createOptMutation / updateOptMutation 仅用于驱动保存按钮的 loading 状态显示，
  // 实际的提交逻辑在 handleOptFormSubmit 内通过 apiClient 直接发起，保持与原实现一致。
  const createOptMutation = useMutation({
    mutationFn: async (data: CharOptionRow) => {
      const response = await apiClient.post('/api/characteristic-options', data);
      return response.data;
    },
    onSuccess: () => {
      message.success('选项创建成功');
      onChanged();
      setOptDrawer({ open: false, mode: 'create' });
      optForm.resetFields();
    },
    onError: (err: Error) => message.error(`创建失败: ${err.message}`),
  });

  const updateOptMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: CharOptionRow }) => {
      const response = await apiClient.patch(`/api/characteristic-options/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      message.success('选项更新成功');
      onChanged();
      setOptDrawer({ open: false, mode: 'create' });
      optForm.resetFields();
    },
    onError: (err: Error) => message.error(`更新失败: ${err.message}`),
  });

  const deleteOptMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.delete(`/api/characteristic-options/${id}`);
      return response.data;
    },
    onSuccess: () => { message.success('选项已删除'); onChanged(); },
    onError: (err: Error) => message.error(`删除失败: ${err.message}`),
  });

  // ── Option CRUD handlers ──────────────────────────────────────
  const handleCreateOpt = useCallback((characteristicId: string) => {
    optForm.resetFields();
    optForm.setFieldsValue({ characteristicId, sortOrder: 0 });
    setOptDrawer({ open: true, mode: 'create', characteristicId });
  }, [optForm]);

  const handleEditOpt = useCallback((record: CharacteristicOptionItem) => {
    optForm.resetFields();
    optForm.setFieldsValue({
      valueCode: record.valueCode,
      valueDisplay: record.valueDisplay,
      sortOrder: record.sortOrder,
      enableDrawing: record.enableDrawing ?? false,
    });
    setOptDrawer({ open: true, mode: 'edit', characteristicId: record.characteristicId, record });
  }, [optForm]);

  const handleDeleteOpt = useCallback((record: CharacteristicOptionItem) => {
    confirmDeleteWithAck({
      modal,
      content: `确定要删除选项"${record.valueDisplay}"吗？此操作不可撤销。`,
      onOk: () => deleteOptMutation.mutateAsync(record.id),
    });
  }, [modal, deleteOptMutation]);

  const handleOptFormSubmit = useCallback(async () => {
    try {
      const values = await optForm.validateFields();
      if (optDrawer.mode === 'create') {
        // 新模式：只传 characteristicId + value，后端自动生成 valueCode/valueDisplay/sortOrder
        await apiClient.post('/api/characteristic-options', {
          characteristicId: optDrawer.characteristicId,
          value: values.value,
          enableDrawing: values.enableDrawing,
        });
      } else if (optDrawer.record) {
        await apiClient.patch(`/api/characteristic-options/${optDrawer.record.id}`, values);
      }
      onChanged();
      setOptDrawer({ open: false, mode: 'create' });
      optForm.resetFields();
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) {
        // antd 表单校验失败，字段级已显示错误提示
      } else {
        let dataMsg: string | undefined;
        if (err && typeof err === 'object' && 'data' in err) {
          const d = err.data;
          if (d && typeof d === 'object' && 'message' in d && typeof d.message === 'string') dataMsg = d.message;
        }
        message.error(dataMsg || '选项操作失败');
      }
    }
  }, [optForm, optDrawer, apiClient, onChanged, message]);

  return (
    <>
      <Modal
        title={`管理选项 — ${characteristic?.name || ''}`}
        open={open}
        onCancel={onClose}
        width={432}
        centered
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
        footer={null}
      >
        <div style={{ marginBottom: dt.spacing04, display: 'flex', justifyContent: 'flex-end' }}>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => characteristic?.id && handleCreateOpt(characteristic.id)}
          >
            新增选项
          </Button>
        </div>
        {(() => {
          const opts = characteristic?.options ?? [];
          const sortedOpts = [...opts].sort((a, b) => a.sortOrder - b.sortOrder);
          const isDrawingType = characteristic?.dataType === 'drawing';

          // Build dynamic column defs
          const optColumns: ColDef<CharacteristicOptionItem>[] = [
            { field: 'valueCode', headerName: '值编码', width: 120, cellStyle: { fontFamily: dt.fontFamilyMono } },
            {
              field: 'valueDisplay',
              headerName: '显示名称',
              flex: 1,
              minWidth: 100,
              cellRenderer: (params: ICellRendererParams<CharacteristicOptionItem>) => {
                const opt = params.data;
                if (!opt) return null;
                const isPack = opt.data_origin === 'PACK';
                return (
                  <span className={styles.flexAlign}>
                    <span>{opt.valueDisplay}</span>
                    {isPack
                      ? <Tag color="blue" className={styles.margin0}>行业标准</Tag>
                      : <Tag color="default" className={styles.margin0}>自定义</Tag>
                    }
                  </span>
                );
              },
            },
            { field: 'sortOrder', headerName: '排序', width: 70 },
            {
              field: 'isActive',
              headerName: '状态',
              width: 70,
              cellRenderer: (params: ICellRendererParams<CharacteristicOptionItem>) =>
                params.data?.isActive ? <Tag color="green" className={styles.margin0}>启用</Tag> : <Tag className={styles.margin0}>停用</Tag>,
            },
          ];
          if (isDrawingType) {
            optColumns.splice(3, 0, {
              field: 'enableDrawing',
              headerName: '绘图',
              width: 70,
              cellRenderer: (params: ICellRendererParams<CharacteristicOptionItem>) => {
                if (!params.data) return null;
                return params.data.enableDrawing
                  ? <Tag color="blue" className={styles.margin0}>开启</Tag>
                  : <Tag style={{ margin: 0, color: dt.textPlaceholder }}>关闭</Tag>;
              },
            });
          }
          optColumns.push({
            headerName: '操作',
            width: 100,
            sortable: false,
            resizable: false,
            cellRenderer: (params: ICellRendererParams<CharacteristicOptionItem>) => {
              const opt = params.data;
              if (!opt) return null;
              // 平台预置选项（PACK 来源）不可修改/删除
              if (opt.data_origin === 'PACK') {
                return (
                  <Tag color="blue" className={styles.margin0}>行业标准</Tag>
                );
              }
              return (
                <Space size={4}>
                  <Tooltip title="编辑">
                    <Button type="text" size="small" icon={<EditOutlined />} onClick={() => handleEditOpt(opt)} />
                  </Tooltip>
                  <Tooltip title="删除">
                    <Button type="text" size="small" danger icon={<DeleteOutlined />} onClick={() => handleDeleteOpt(opt)} />
                  </Tooltip>
                </Space>
              );
            },
          });

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: dt.spacing05 }}>
              {/* Options AG Grid */}
              <div>
                <div style={{ fontSize: dt.gridFontSize, fontWeight: dt.fontWeightSemibold, marginBottom: dt.spacing03 }}>选项列表</div>
                {sortedOpts.length === 0 ? (
                  <Empty description="暂无选项" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                ) : (
                  <div style={{ height: Math.min(sortedOpts.length * dt.gridRowHeight + dt.gridHeaderHeight, 300) }}>
                    <AgGridCrudPage<CharacteristicOptionItem>
                      rowData={sortedOpts}
                      columnDefs={optColumns}
                      defaultColDef={{ sortable: true, resizable: true }}
                      rowHeight={dt.gridRowHeight}
                      headerHeight={dt.gridHeaderHeight}
                      getRowId={(params) => params.data.id}
                      suppressCellFocus
                      showToolbar={false}
                      enableRowSelection={false}
                    />
                  </div>
                )}
              </div>

              {/* Reverse reference: items using this characteristic (R4-3) */}
              <div>
                <div style={{ fontSize: dt.gridFontSize, fontWeight: dt.fontWeightSemibold, marginBottom: dt.spacing03 }}>使用该属性的物料</div>
                <ReverseCharacteristicReferencesPanel characteristicId={characteristic?.id} />
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* ── Option Create/Edit Modal ── */}
      <Modal
        title={optDrawer.mode === 'create' ? '新增属性选项' : '编辑属性选项'}
        open={optDrawer.open}
        onCancel={() => { setOptDrawer({ open: false, mode: 'create' }); optForm.resetFields(); }}
        width={312}
        forceRender
        centered
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: dt.spacing03 }}>
            <Button onClick={() => { setOptDrawer({ open: false, mode: 'create' }); optForm.resetFields(); }}>取消</Button>
            <Button type="primary" onClick={handleOptFormSubmit} loading={createOptMutation.isPending || updateOptMutation.isPending}>
              {optDrawer.mode === 'create' ? '创建' : '保存'}
            </Button>
          </div>
        }
      >
        <Form form={optForm} layout="vertical">
          {optDrawer.mode === 'create' ? (
            <>
              {/* 创建模式：单一 value 输入，后端根据特征 dataType 自动生成 valueCode/valueDisplay/sortOrder */}
              {(() => {
                const isNumeric = (characteristic?.dataType === 'integer' || characteristic?.dataType === 'number') && characteristic?.unitId;
                const unitCode = characteristic?.unit?.code ?? '';
                return (
                  <Form.Item
                    name="value"
                    label={isNumeric ? '数值' : '选项名称'}
                    rules={[{ required: true, message: isNumeric ? '请输入数值' : '请输入选项名称' }, { max: 60, message: '最多60个字符' }]}
                    extra={isNumeric ? `将自动生成编码和显示名（如 5 → 5${unitCode}）` : '将自动生成编码（如 OPT-001）'}
                  >
                    <Input
                      placeholder={isNumeric ? `如: 5（单位: ${unitCode}）` : '如: 红色、矩形'}
                      suffix={isNumeric ? unitCode : undefined}
                    />
                  </Form.Item>
                );
              })()}
              {characteristic?.dataType === 'drawing' ? (
                <Form.Item
                  name="enableDrawing"
                  label="开启绘图"
                  extra="开启后，选择该选项时需上传绘图"
                >
                  <Select
                    options={[
                      { label: '开启', value: true },
                      { label: '关闭', value: false },
                    ]}
                    placeholder="选择是否开启绘图"
                  />
                </Form.Item>
              ) : null}
            </>
          ) : (
            <>
              {/* 编辑模式：保留原有字段，直接编辑 */}
              <Form.Item name="valueCode" label="值编码" rules={[{ required: true, message: '请输入值编码' }, { max: 60, message: '最多60个字符' }]}>
                <Input placeholder="如: RED, BLUE" />
              </Form.Item>
              <Form.Item name="valueDisplay" label="显示名称" rules={[{ required: true, message: '请输入显示名称' }, { max: 60, message: '最多60个字符' }]}>
                <Input placeholder="如: 红色、蓝色" />
              </Form.Item>
              <Form.Item name="sortOrder" label="排序号" rules={[{ required: true, message: '请输入排序号' }]}>
                <InputNumber min={0} className={styles.w100} />
              </Form.Item>
              {characteristic?.dataType === 'drawing' ? (
                <Form.Item
                  name="enableDrawing"
                  label="开启绘图"
                  extra="开启后，选择该选项时需上传绘图"
                >
                  <Select
                    options={[
                      { label: '开启', value: true },
                      { label: '关闭', value: false },
                    ]}
                    placeholder="选择是否开启绘图"
                  />
                </Form.Item>
              ) : null}
            </>
          )}
        </Form>
      </Modal>
    </>
  );
};

export default CharacteristicOptionsDrawer;
