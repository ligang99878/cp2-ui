import { Space, Tag, Modal } from '@pane/web-core';
import { Input, Select, InputNumber, Form, Button, Switch } from 'antd';
import type { FormInstance } from 'antd';
import React from 'react';

import type { CustomFieldDef } from '../api/use-custom-field-defs';

import styles from './CustomFieldsEditor.module.css';
import { designTokens } from '@pane/web-core';



export interface CustomFieldsEditorProps {
  open: boolean;
  onClose: () => void;
  editingField: CustomFieldDef | null;
  fieldForm: FormInstance;
  onSubmit: () => void;
  confirmLoading: boolean;
  fieldDataSourceType: string;
  onDataSourceTypeChange: (val: string) => void;
  customFieldDefs: CustomFieldDef[];
  onEditField: (field: CustomFieldDef) => void;
  onDeleteField: (id: string) => void;
}

export function CustomFieldsEditor({
  open,
  onClose,
  editingField,
  fieldForm,
  onSubmit,
  confirmLoading,
  fieldDataSourceType,
  onDataSourceTypeChange,
  customFieldDefs,
  onEditField,
  onDeleteField,
}: CustomFieldsEditorProps) {
  return (
    <Modal
      open={open}
      title={editingField ? '编辑字段' : '新建自定义字段'}
      width={720}
      okText={editingField ? '更新' : '创建'}
      cancelText="取消"
      onOk={onSubmit}
      onCancel={onClose}
      confirmLoading={confirmLoading}
      destroyOnHidden
    >
      <Form form={fieldForm} preserve={false} layout="vertical" className={styles.mt16}>
        <div className={styles.gridContainer}>
          <Form.Item
            name="fieldKey"
            label="字段键"
            rules={[{ required: true, message: '请输入字段键' }, { pattern: /^[a-zA-Z_]\w*$/, message: '只能包含字母、数字和下划线，且不能以数字开头' }]}
            extra="英文唯一标识，如: custom_field_1"
          >
            <Input placeholder="custom_field_1" disabled={!!editingField} />
          </Form.Item>
          <Form.Item
            name="fieldName"
            label="字段名称"
            rules={[{ required: true, message: '请输入字段名称' }]}
          >
            <Input placeholder="客户定制字段" />
          </Form.Item>
        </div>
        <div className={styles.gridContainer}>
          <Form.Item name="fieldType" label="字段类型">
            <Select options={[
              { label: '文本', value: 'text' },
              { label: '数字', value: 'number' },
              { label: '日期', value: 'date' },
              { label: '布尔', value: 'boolean' },
              { label: '下拉选择', value: 'select' },
            ]} />
          </Form.Item>
          <Form.Item name="statScope" label="作用范围">
            <Select options={[
              { label: '单件级别', value: 'item' },
              { label: '分组聚合', value: 'group' },
              { label: '工序统计', value: 'process_stat' },
            ]} />
          </Form.Item>
        </div>
        <div className={styles.gridContainer}>
          <Form.Item name="dataSourceType" label="数据源类型">
            <Select
              options={[
                { label: '静态文本', value: 'static' },
                { label: '订单扩展字段', value: 'order_ext' },
                { label: '表达式', value: 'expression' },
                { label: '聚合统计', value: 'aggregate' },
                { label: '生产参数', value: 'production_params' },
              ]}
              onChange={(val) => {
                onDataSourceTypeChange(val);
                fieldForm.setFieldsValue({
                  staticValue: undefined,
                  orderExtPath: undefined,
                  expression: undefined,
                  aggFunc: undefined,
                  aggTargetField: undefined,
                  productionParamsPath: undefined,
                });
              }}
            />
          </Form.Item>
          <Form.Item name="applicableCategory" label="适用分类">
            <Select options={[
              { label: '流程卡', value: 'process_card' },
              { label: '半成品标签', value: 'semi_finished' },
              { label: '成品标签', value: 'finished' },
            ]} />
          </Form.Item>
        </div>

        {/* 数据源配置 — 根据类型动态渲染 */}
        {fieldDataSourceType === 'static' && (
          <Form.Item
            name="staticValue"
            label="静态文本值"
            extra="该字段将始终返回此固定文本"
          >
            <Input placeholder="请输入固定文本值" />
          </Form.Item>
        )}

        {fieldDataSourceType === 'order_ext' && (
          <Form.Item
            name="orderExtPath"
            label="绑定系统字段"
            rules={[{ required: true, message: '请选择要绑定的系统字段' }]}
            extra="选择要映射的系统字段，如 piece_no（编号）、customer_name（客户名称）等"
          >
            <Select
              placeholder="选择系统字段"
              showSearch={{ optionFilterProp: 'label' }}
              options={[
                { label: '编号', value: 'piece_no' },
                { label: '流程卡编号', value: 'process_card_no' },
                { label: '任务编号', value: 'task_no' },
                { label: '客户名称', value: 'customer_name' },
                { label: '订单号', value: 'order_no' },
                { label: '成品名称', value: 'product_name' },
                { label: '产品尺寸', value: 'product_size' },
                { label: '尺寸', value: 'size' },
                { label: '厚度/材质', value: 'thickness_material' },
                { label: '成品配置', value: 'glass_config' },
                { label: '合片位置', value: 'laminate_pos' },
                { label: '材质名称', value: 'material_name' },
                { label: '层编码', value: 'layer_code' },
                { label: '工艺路线', value: 'process_route' },
                { label: '工艺简称', value: 'process_abbr' },
                { label: '数量', value: 'quantity' },
                { label: '总数量', value: 'total_quantity' },
                { label: '单片面积', value: 'piece_area' },
                { label: '单片周长', value: 'piece_perimeter' },
                { label: '单片重量', value: 'piece_weight' },
                { label: '总面积', value: 'total_area' },
                { label: '包装要求', value: 'package_req' },
                { label: '批次', value: 'batch' },
                { label: '特殊要求', value: 'special_req' },
                { label: '订单说明', value: 'order_description' },
                { label: '交货日期', value: 'delivery_date' },
                { label: '序号', value: 'serial_no' },
              ]}
            />
          </Form.Item>
        )}

        {fieldDataSourceType === 'expression' && (
          <Form.Item
            name="expression"
            label="表达式模板"
            extra="使用 ${字段键} 引用系统字段，如: 编号: ${piece_no} | 尺寸: ${size}"
          >
            <Input.TextArea rows={2} placeholder="编号: ${piece_no} | 客户: ${customer_name}" />
          </Form.Item>
        )}

        {fieldDataSourceType === 'aggregate' && (
          <div>
            <div className={styles.mb12}>
              聚合计算配置（作用于分组内的所有件）
            </div>
            <div className={styles.gridContainer2}>
              <Form.Item
                name="aggFunc"
                label="聚合函数"
              >
                <Select options={[
                  { label: 'SUM 求和', value: 'SUM' },
                  { label: 'AVG 平均值', value: 'AVG' },
                  { label: 'COUNT 计数', value: 'COUNT' },
                  { label: 'MAX 最大值', value: 'MAX' },
                  { label: 'MIN 最小值', value: 'MIN' },
                ]} />
              </Form.Item>
              <Form.Item
                name="aggTargetField"
                label="目标字段"
                extra="要聚合的字段键，如: piece_area、quantity"
              >
                <Select
                  options={[
                    { label: '单片面积', value: 'piece_area' },
                    { label: '单片周长', value: 'piece_perimeter' },
                    { label: '单片重量', value: 'piece_weight' },
                    { label: '数量', value: 'quantity' },
                    { label: '总数量', value: 'total_quantity' },
                    { label: '总面积', value: 'total_area' },
                  ]}
                  showSearch
                  placeholder="选择要聚合的字段"
                />
              </Form.Item>
            </div>
          </div>
        )}

        {fieldDataSourceType === 'production_params' && (
          <Form.Item
            name="productionParamsPath"
            label="JSON 路径"
            rules={[{ required: true, message: '请输入 JSON 路径' }]}
            extra="从 production_params JSON 中提取的路径，如: inspection.result、custom_field_1"
          >
            <Input
              placeholder="inspection.result"
              prefix="production_params."
            />
          </Form.Item>
        )}

        <div className={styles.gridContainer}>
          <Form.Item name="groupKey" label="分组键">
            <Input placeholder="自定义分组标识" />
          </Form.Item>
          <Form.Item name="groupName" label="分组名称">
            <Input placeholder="自定义字段" />
          </Form.Item>
        </div>
        <div className={styles.gridContainer3}>
          <Form.Item name="icon" label="图标">
            <Input placeholder="tag" />
          </Form.Item>
          <Form.Item name="sortOrder" label="排序号">
            <InputNumber min={0} className={styles.w100} />
          </Form.Item>
          <Form.Item name="isActive" label="是否启用" valuePropName="checked">
            <Switch />
          </Form.Item>
        </div>
      </Form>

      {/* 已有字段列表 */}
      {customFieldDefs.length > 0 && (
        <div className={styles.styled}>
          <div className={styles.weight500}>已定义的自定义字段</div>
          <div className={styles.styled2}>
            {customFieldDefs.map(f => (
              <div
                key={f.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  marginBottom: designTokens.spacing02,
                  borderRadius: 6,
                  border: '1px solid designTokens.borderDefault',
                  background: f.isActive ? designTokens.background : designTokens.layer01,
                }}
              >
                <div className={styles.flexAlign}>
                  <Tag color={f.isActive ? 'blue' : 'default'}>{f.fieldKey}</Tag>
                  <span className={styles.text13}>{f.fieldName}</span>
                  <Tag>{f.dataSourceType}</Tag>
                  {!f.isActive && <Tag color="red">已停用</Tag>}
                </div>
                <Space>
                  <Button size="small" onClick={() => onEditField(f)}>编辑</Button>
                  <Button size="small" danger onClick={() => onDeleteField(f.id)}>删除</Button>
                </Space>
              </div>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
