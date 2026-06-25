import { EavTargetType } from '@pane/shared';
import { Button, Collapse, Drawer, Form, Input, Select, Switch, TreeSelect, Typography, App } from 'antd';

import {
  useCreateSimpleAttributeMutation,
  usePlatformUnitsOfMeasureQuery,
  type PlatformCharacteristicResp,
} from '@/hooks/useInlineAttributeQueries';
import {
  REFERENCE_TARGET_OPTIONS,
  useReferenceTreeQuery,
} from '@/hooks/useSharedQueries';
import { DATA_TYPE_OPTIONS, ROLE_OPTIONS } from '@/constants/enum-display';
import { usePlatformEntityFieldsQuery } from '@/hooks/usePlatformQueries';

import styles from './AttributeDefinitionDrawer.module.css';

const { Text } = Typography;

interface AttributeDefinitionDrawerValues {
  name: string;
  dataType: string;
  unitId?: string;
  allowedRoles: string[];
  referenceTarget?: string;
  /** 候选范围限定（树形节点 code，仅树形对象有效） */
  referenceScopeCode?: string;
  /** 引用展示字段 */
  referenceDisplayField?: string;
  /** 引用值字段 */
  referenceValueField?: string;
  required?: boolean;
}


export interface AttributeDefinitionDrawerProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (characteristic: PlatformCharacteristicResp) => void;
  targetId?: string;
  targetType?: EavTargetType;
  /** 自定义属性创建端点，默认使用平台级接口（/api/platform-characteristics/simple）。
   *  租户自洽场景（如 BOM 模板配置）可传入租户级端点以跳过平台写权限校验。 */
  createEndpoint?: string;
}


export default function AttributeDefinitionDrawer({
  open,
  onClose,
  onSuccess,
  targetId,
  targetType,
  createEndpoint,
}: AttributeDefinitionDrawerProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm<AttributeDefinitionDrawerValues>();
  const { data: units } = usePlatformUnitsOfMeasureQuery(open);
  const createMutation = useCreateSimpleAttributeMutation(targetId, targetType, createEndpoint);
  const selectedDataType = Form.useWatch('dataType', form);
  const selectedReferenceTarget = Form.useWatch('referenceTarget', form);

  // 仅当目标对象为树形结构时才加载树数据
  const { treeData, isHierarchical, isLoading: treeLoading } = useReferenceTreeQuery(
    selectedDataType === 'reference' && selectedReferenceTarget ? selectedReferenceTarget : '',
  );

  // 引用目标对象字段列表（用于展示字段 / 值字段选择）
  const { data: entityFields } = usePlatformEntityFieldsQuery(
    selectedDataType === 'reference' && selectedReferenceTarget ? selectedReferenceTarget : '',
  );
  const fieldOptions = (entityFields ?? []).map((f) => ({
    value: f.name,
    label: f.documentation?.trim() ? `${f.documentation}（${f.name}）` : f.name,
  }));

  const handleClose = () => {
    form.resetFields();
    onClose();
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const dataType = values.dataType;
      if (!dataType) {
        message.error('请选择数据类型');
        return;
      }
      const roles: string[] = values.allowedRoles?.length ? values.allowedRoles : ['FIXED', 'VARIANT'];
      // 树形范围限定 → 转换为后端 referenceFilter（parentCode 过滤）
      const referenceFilter: Record<string, string> | undefined =
        values.referenceScopeCode?.trim()
          ? { parentCode: values.referenceScopeCode.trim() }
          : undefined;
      createMutation.mutate(
        {
          name: values.name.trim(),
          dataType,
          unitId: values.unitId || undefined,
          allowedRoles: roles,
          referenceTarget: dataType === 'reference' ? values.referenceTarget : undefined,
          referenceFilter: dataType === 'reference' ? referenceFilter : undefined,
          referenceDisplayField: dataType === 'reference' ? (values.referenceDisplayField || undefined) : undefined,
          referenceValueField: dataType === 'reference' ? (values.referenceValueField || undefined) : undefined,
          bindingInputMode: values.required ? 'REQUIRED' : 'OPTIONAL',
          _targetType: targetType,
          _categoryId: targetId,
        },
        {
          onSuccess: (data) => {
            message.success('扩展属性创建成功');
            onSuccess(data);
            handleClose();
          },
          onError: (err: Error) => {
            let dataMsg: string | undefined;
            if (err && typeof err === 'object' && 'data' in err) {
              const data = err.data;
              if (data && typeof data === 'object' && 'message' in data && typeof data.message === 'string') {
                dataMsg = data.message;
              }
            }
            // 后端旧版本可能返回含 /api/char-values 引用的误导文案：
            // 属性配置是 EAV schema（模式）定义，不存在实例。
            // 这里做前端降级，过滤掉该引用避免误导用户。
            const finalMsg = (dataMsg || err.message || '创建失败')
              .replace(/。实例级特征值请使用\s*\/api\/char-values\s*端点。?/g, '。');
            message.error(finalMsg);
          },
        },
      );
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
    }
  };

  return (
    <Drawer
      title="新增扩展属性"
      open={open}
      onClose={handleClose}
      size={680}
      destroyOnHidden
      footer={
        <div className={styles.footer}>
          <Button onClick={handleClose}>取消</Button>
          <Button type="primary" loading={createMutation.isPending} onClick={() => { void handleSubmit(); }}>
            添加属性
          </Button>
        </div>
      }
    >
      <div className={styles.summary}>
        <Text type="secondary">属性编码由系统自动生成；创建成功后会自动关联到当前配置对象。</Text>
      </div>

      <Form<AttributeDefinitionDrawerValues>
        form={form}
        layout="vertical"
        preserve={false}
        initialValues={{ required: false }}
      >
        <div className={styles.formRow}>
          <Form.Item
            name="name"
            label="属性名称"
            rules={[
              { required: true, message: '请输入属性名称' },
              { max: 60, message: '最多 60 个字符' },
            ]}
          >
            <Input placeholder="如：厚度、颜色、玻璃类型" autoFocus />
          </Form.Item>

          <Form.Item
            name="dataType"
            label="数据类型"
            rules={[{ required: true, message: '请选择数据类型' }]}
          >
            <Select options={[...DATA_TYPE_OPTIONS]} placeholder="选择数据类型" />
          </Form.Item>
        </div>

        {selectedDataType === 'reference' && (
          <>
            <Form.Item
              name="referenceTarget"
              label="引用目标对象"
              rules={[{ required: true, message: '请选择引用目标对象' }]}
              extra="选中后，实例填写该属性时从对应类型中挑选一条记录，系统自动保存其编码并显示其名称。"
            >
              <Select
                showSearch={{ optionFilterProp: 'label' }}
                options={[...REFERENCE_TARGET_OPTIONS]}
                placeholder="选择可引用的对象类型"
                onChange={() => {
                  form.setFieldsValue({ referenceScopeCode: undefined, referenceDisplayField: undefined, referenceValueField: undefined });
                }}
              />
            </Form.Item>

            {selectedReferenceTarget && isHierarchical && (
              <Collapse
                ghost
                size="small"
                items={[{
                  key: 'scope',
                  label: <span style={{ fontSize: 13, color: 'var(--color-text-secondary, #5c6c7e)' }}>候选范围（可选）— 限定在某个节点下</span>,
                  children: (
                    <Form.Item
                      name="referenceScopeCode"
                      style={{ marginBottom: 0 }}
                      extra="选择后，候选列表只展示该节点下的子项；不选则显示全部。"
                    >
                      <TreeSelect
                        allowClear
                        showSearch
                        treeNodeFilterProp="title"
                        loading={treeLoading}
                        treeData={treeData}
                        placeholder="不限，显示全部"
                        treeDefaultExpandAll={false}
                      />
                    </Form.Item>
                  ),
                }]}
              />
            )}

            {selectedReferenceTarget && fieldOptions.length > 0 && (
              <div className={styles.formRow}>
                <Form.Item name="referenceDisplayField" label="展示字段" extra="UI 显示给用户的字段，默认 name">
                  <Select
                    allowClear
                    showSearch={{ optionFilterProp: 'label' }}
                    options={fieldOptions}
                    placeholder="默认 name"
                  />
                </Form.Item>
                <Form.Item name="referenceValueField" label="值字段" extra="实际保存/比较的字段，默认 code">
                  <Select
                    allowClear
                    showSearch={{ optionFilterProp: 'label' }}
                    options={fieldOptions}
                    placeholder="默认 code"
                  />
                </Form.Item>
              </div>
            )}
          </>
        )}

        <div className={styles.formRow}>
          <Form.Item name="unitId" label="单位（可选）">
            <Select
              allowClear
              showSearch={{ optionFilterProp: 'label' }}
              placeholder="选择单位"
              options={(units ?? []).map((unit) => ({
                value: unit.id,
                label: `${unit.symbol || unit.name}（${unit.code}）`,
              }))}
            />
          </Form.Item>

          <Form.Item name="allowedRoles" label="允许角色" rules={[{ required: true, message: '至少选择一种角色' }]}>
            <Select mode="multiple" options={[...ROLE_OPTIONS]} placeholder="选择允许角色" />
          </Form.Item>
        </div>

        <Form.Item name="required" label="填写要求" valuePropName="checked">
          <Switch checkedChildren="必填" unCheckedChildren="选填" />
        </Form.Item>
      </Form>
    </Drawer>
  );
}
