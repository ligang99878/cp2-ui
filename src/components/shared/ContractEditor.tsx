import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { AgGridCrudPage, designTokens } from '@pane/web-core';
import type { ColDef, ICellRendererParams } from '@pane/web-core';
import { Button, Input, Select, Checkbox, Popconfirm, Typography } from 'antd';
import React, { useCallback, useMemo } from 'react';

import styles from './ContractEditor.module.css';

const { Text } = Typography;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ContractField {
  key: string;
  label: string;
  type: 'text' | 'number' | 'boolean' | 'enum' | 'date';
  options?: string[];
  required?: boolean;
}

export interface ContractEditorProps {
  value?: { fields: ContractField[] };
  onChange?: (value: { fields: ContractField[] }) => void;
  disabled?: boolean;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const FIELD_TYPES = [
  { label: '文本', value: 'text' as const },
  { label: '数值', value: 'number' as const },
  { label: '布尔', value: 'boolean' as const },
  { label: '枚举', value: 'enum' as const },
  { label: '日期', value: 'date' as const },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ContractEditor({ value, onChange, disabled }: ContractEditorProps) {
  const fields = useMemo(() => value?.fields ?? [], [value?.fields]);

  const handleFieldChange = useCallback((index: number, field: Partial<ContractField>) => {
    const newFields = [...fields];
    newFields[index] = { ...newFields[index]!, ...field };
    onChange?.({ fields: newFields });
  }, [fields, onChange]);

  const handleAdd = () => {
    const newField: ContractField = {
      key: `field_${fields.length + 1}`,
      label: '',
      type: 'text',
      required: false,
    };
    onChange?.({ fields: [...fields, newField] });
  };

  const handleRemove = useCallback((index: number) => {
    const newFields = fields.filter((_, i) => i !== index);
    onChange?.({ fields: newFields });
  }, [fields, onChange]);

  const columnDefs = useMemo((): ColDef<ContractField>[] => {
    const cols: ColDef<ContractField>[] = [
      {
        headerName: '字段标识',
        field: 'key',
        width: 150,
        cellRenderer: (params: ICellRendererParams<ContractField>) => {
          const idx = params.node.rowIndex ?? 0;
          const record = params.data;
          if (!record) return null;
          return (
            <Input
              size="small"
              value={record.key}
              onChange={(e) => handleFieldChange(idx, { key: e.target.value })}
              placeholder="field_key"
              disabled={disabled}
            />
          );
        },
      },
      {
        headerName: '显示名称',
        field: 'label',
        width: 180,
        cellRenderer: (params: ICellRendererParams<ContractField>) => {
          const idx = params.node.rowIndex ?? 0;
          const record = params.data;
          if (!record) return null;
          return (
            <Input
              size="small"
              value={record.label}
              onChange={(e) => handleFieldChange(idx, { label: e.target.value })}
              placeholder="字段名称"
              disabled={disabled}
            />
          );
        },
      },
      {
        headerName: '类型',
        field: 'type',
        width: 120,
        cellRenderer: (params: ICellRendererParams<ContractField>) => {
          const idx = params.node.rowIndex ?? 0;
          const record = params.data;
          if (!record) return null;
          return (
            <Select
              size="small"
              value={record.type}
              onChange={(val) => handleFieldChange(idx, { type: val })}
              options={FIELD_TYPES}
              className={styles.w100}
              disabled={disabled}
            />
          );
        },
      },
      {
        headerName: '可选值',
        width: 200,
        cellRenderer: (params: ICellRendererParams<ContractField>) => {
          const idx = params.node.rowIndex ?? 0;
          const record = params.data;
          if (!record) return null;
          if (record.type === 'enum') {
            return (
              <Input
                size="small"
                value={(record.options ?? []).join(', ')}
                onChange={(e) => handleFieldChange(idx, {
                  options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                })}
                placeholder="选项1, 选项2, ..."
                disabled={disabled}
              />
            );
          }
          return <Text type="secondary">&mdash;</Text>;
        },
      },
      {
        headerName: '必填',
        field: 'required',
        width: 60,
        cellRenderer: (params: ICellRendererParams<ContractField>) => {
          const idx = params.node.rowIndex ?? 0;
          const record = params.data;
          if (!record) return null;
          return (
            <Checkbox
              checked={record.required}
              onChange={(e) => handleFieldChange(idx, { required: e.target.checked })}
              disabled={disabled}
            />
          );
        },
      },
    ];

    if (!disabled) {
      cols.push({
        headerName: '',
        width: 50,
        sortable: false,
        cellRenderer: (params: ICellRendererParams<ContractField>) => {
          const idx = params.node.rowIndex ?? 0;
          return (
            <Popconfirm title="确定删除？" onConfirm={() => handleRemove(idx)}>
              <Button type="text" size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          );
        },
      });
    }

    return cols;
  }, [disabled, handleFieldChange, handleRemove]);

  return (
    <div>
      <AgGridCrudPage<ContractField>
        autoHeight
        rowData={fields}
        columnDefs={columnDefs}
        defaultColDef={{ sortable: false, resizable: true }}
        getRowId={(params) => String(params.data.key)}
        showToolbar={false}
        enableRowSelection={false}
      />
      {!disabled && (
        <Button
          type="dashed"
          size="small"
          icon={<PlusOutlined />}
          onClick={handleAdd}
          style={{ marginTop: designTokens.spacing03, width: '100%' }}
        >
          添加字段
        </Button>
      )}
    </div>
  );
}

export default ContractEditor;
