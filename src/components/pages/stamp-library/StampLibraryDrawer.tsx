import { PaperClipOutlined } from '@ant-design/icons';
import { App, Drawer, Form, Input, InputNumber, Select, Switch, Button, Row, Col, Tag, Typography } from 'antd';
import React, { useEffect, useMemo, useState } from 'react';

import styles from './StampLibraryDrawer.module.css';
import { isCodeDuplicated } from './stamp-library-mock';
import type { StampLibrary, StampLibraryFormValues, PrintPosition, MirrorType, OwnershipType, Attachment } from './types';
import {
  PRINT_POSITION_OPTIONS, MIRROR_OPTIONS,
  computeStampCode, computeOwnership,
} from './types';

import AttachmentManagerModal, { type AttachmentItem } from '@/components/common/AttachmentManagerModal';
import { CUSTOMER_PARTNERS, getBrandsByPartner } from '@/mocks/partner-dropdown-mock';


const OWNERSHIP_LABEL: Record<OwnershipType, string> = {
  TENANT: '租户',
  PARTNER: '业务伙伴',
  BRAND: '业务伙伴品牌',
};

const { Text } = Typography;

interface Props {
  open: boolean;
  mode: 'create' | 'edit';
  record: StampLibrary | null;
  onClose: () => void;
  onSaved: () => void;
  onSave: (values: StampLibraryFormValues) => void;
}

const PARTNER_OPTIONS = CUSTOMER_PARTNERS.map((p) => ({
  label: `${p.code} ${p.name}`,
  value: p.id,
}));

const StampLibraryDrawer: React.FC<Props> = ({ open, mode, record, onClose, onSaved, onSave }) => {
  const { message } = App.useApp();
  const [form] = Form.useForm<StampLibraryFormValues>();
  const isEdit = mode === 'edit';

  // 附件管理
  const [attItems, setAttItems] = useState<AttachmentItem[]>([]);
  const [attModalOpen, setAttModalOpen] = useState(false);
  const attSeqRef = useMemo(() => ({ current: 0 }), []);

  // 监听字段值，联动品牌下拉 + 归属计算 + 标印码预览
  const watchPartnerId = Form.useWatch('businessPartnerId', form);
  const watchBrandId = Form.useWatch('businessPartnerBrandId', form);
  const watchCode = Form.useWatch('code', form);
  const watchWidth = Form.useWatch('stampWidth', form);
  const watchHeight = Form.useWatch('stampHeight', form);
  const watchPosition = Form.useWatch('printPosition', form);
  const watchHMargin = Form.useWatch('horizontalMargin', form);
  const watchVMargin = Form.useWatch('verticalMargin', form);
  const watchMirror = Form.useWatch('mirror', form);
  const computedOwnership = computeOwnership(watchPartnerId ?? null, watchBrandId ?? null);

  const brandOptions = useMemo(() => {
    const brands = getBrandsByPartner(watchPartnerId ?? null);
    return brands.map((b) => ({ label: `${b.code} ${b.name}`, value: b.id }));
  }, [watchPartnerId]);

  // 标印码实时预览
  const previewStampCode = useMemo(() => {
    if (!watchCode || !watchWidth || !watchHeight || !watchPosition) return '';
    return computeStampCode(
      watchCode, watchWidth, watchHeight,
      watchPosition as PrintPosition,
      watchHMargin ?? 0, watchVMargin ?? 0,
      (watchMirror ?? 'NONE') as MirrorType,
    );
  }, [watchCode, watchWidth, watchHeight, watchPosition, watchHMargin, watchVMargin, watchMirror]);

  useEffect(() => {
    if (open && record) {
      form.setFieldsValue({
        code: record.code,
        name: record.name,
        businessPartnerId: record.businessPartnerId,
        businessPartnerBrandId: record.businessPartnerBrandId,
        stampWidth: record.stampWidth,
        stampHeight: record.stampHeight,
        printPosition: record.printPosition,
        horizontalMargin: record.horizontalMargin,
        verticalMargin: record.verticalMargin,
        mirror: record.mirror,
        isActive: record.isActive,
        attachments: record.attachments,
      });
      // 初始化附件列表
      setAttItems(record.attachments.map((a, i) => ({
        uid: `att_edit_${i}_${Date.now()}`,
        name: a.name, size: a.size, url: a.url,
      })));
    } else if (open) {
      form.resetFields();
      setAttItems([]);
    }
  }, [open, record, form]);

  const handleSave = async () => {
    try {
      const values = await form.validateFields();

      // 编码唯一性校验
      if (isCodeDuplicated(values.code, isEdit ? record?.id : undefined)) {
        message.error('标印编号已存在，请更换编号');
        return;
      }

      // 把附件数据拼入表单值
      const finalAttachments: Attachment[] = attItems.map((a) => ({
        name: a.name, url: a.url ?? '#', size: a.size ?? 0,
      }));

      onSave({ ...values, attachments: finalAttachments });
      onSaved();
      onClose();
    } catch {
      // 校验失败，Antd 会自动标红
    }
  };

  return (
    <Drawer
      title={isEdit ? `编辑标印 - ${record?.code ?? ''}` : '新建标印'}
      size={940}
      open={open}
      destroyOnHidden
      onClose={onClose}
      footer={
        <div className={styles.drawerFooter}>
          <Button className={styles.footerBtn} onClick={onClose}>取消</Button>
          <Button className={styles.footerBtn} type="primary" onClick={() => void handleSave()}>保存</Button>
        </div>
      }
    >
      <Form form={form} layout="vertical" initialValues={{
        mirror: 'NONE', isActive: true,
      }}>
        {/* 业务伙伴 + 业务伙伴品牌 */}
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name="businessPartnerId" label="业务伙伴">
              <Select
                showSearch={{ filterOption: (input, option) =>
                  (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
                }}
                allowClear
                placeholder="输入名称或编码搜索"
                options={PARTNER_OPTIONS}
                onChange={() => form.setFieldValue('businessPartnerBrandId', null)}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="businessPartnerBrandId" label="业务伙伴品牌">
              <Select
                showSearch={{ filterOption: (input, option) =>
                  (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
                }}
                allowClear
                placeholder={watchPartnerId ? '输入名称或编码搜索' : '请先选择业务伙伴'}
                options={brandOptions}
                disabled={!watchPartnerId}
              />
            </Form.Item>
          </Col>
        </Row>

        {/* 标印编号 + 标印名称 */}
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name="code" label="标印编号" rules={[
              { required: true, message: '请输入标印编号' },
              { max: 30, message: '编号最多30个字符' },
            ]}>
              <Input placeholder="如 1001" disabled={isEdit} style={isEdit ? { fontFamily: 'monospace' } : undefined} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="name" label="标印名称" rules={[
              { required: true, message: '请输入标印名称' },
              { max: 100, message: '名称最多100个字符' },
            ]}>
              <Input placeholder="如 标准标印" />
            </Form.Item>
          </Col>
        </Row>

        {/* 标印宽 + 标印高 */}
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name="stampWidth" label="标印宽 (mm)" rules={[
              { required: true, message: '请输入标印宽' },
            ]}>
              <InputNumber className={styles.fullWidth} min={1} max={9999} placeholder="如 30" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="stampHeight" label="标印高 (mm)" rules={[
              { required: true, message: '请输入标印高' },
            ]}>
              <InputNumber className={styles.fullWidth} min={1} max={9999} placeholder="如 15" />
            </Form.Item>
          </Col>
        </Row>

        {/* 打印位置 */}
        <Form.Item name="printPosition" label="打印位置" rules={[
          { required: true, message: '请选择打印位置' },
        ]}>
          <Select options={PRINT_POSITION_OPTIONS} placeholder="请选择打印位置" />
        </Form.Item>

        {/* 水平边距 + 垂直边距 */}
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name="horizontalMargin" label="水平边距 (mm)" rules={[
              { required: true, message: '请输入水平边距' },
            ]}>
              <InputNumber className={styles.fullWidth} min={0} max={9999} placeholder="如 30" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="verticalMargin" label="垂直边距 (mm)" rules={[
              { required: true, message: '请输入垂直边距' },
            ]}>
              <InputNumber className={styles.fullWidth} min={0} max={9999} placeholder="如 30" />
            </Form.Item>
          </Col>
        </Row>

        {/* 镜向 */}
        <Form.Item name="mirror" label="镜向">
          <Select options={MIRROR_OPTIONS} />
        </Form.Item>

        {/* 标印码预览（只读） */}
        {previewStampCode && (
          <div className={styles.stampCodePreview}>
            <Text type="secondary" className={styles.previewLabel}>标印码预览：</Text>
            <Text code className={styles.previewValue}>{previewStampCode}</Text>
          </div>
        )}

        {/* 归属（系统自动计算，纯展示） */}
        <Form.Item label="归属（系统自动计算）">
          <Tag color={computedOwnership === 'BRAND' ? 'blue' : computedOwnership === 'PARTNER' ? 'orange' : 'default'}>
            {OWNERSHIP_LABEL[computedOwnership]}
          </Tag>
        </Form.Item>

        {/* 附件 */}
        <Form.Item label="附件">
          <Button icon={<PaperClipOutlined />} onClick={() => setAttModalOpen(true)}>
            {attItems.length > 0 ? `附件管理 (${attItems.length})` : '上传附件'}
          </Button>
        </Form.Item>

        {/* 状态 */}
        <Form.Item name="isActive" label="启用" valuePropName="checked">
          <Switch />
        </Form.Item>
      </Form>

      <AttachmentManagerModal
        mode="edit"
        open={attModalOpen}
        onClose={() => setAttModalOpen(false)}
        attachments={attItems}
        onAdd={(files) => {
          const newItems: AttachmentItem[] = Array.from(files).map((f) => ({
            uid: `att_${++attSeqRef.current}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            name: f.name, size: f.size,
          }));
          setAttItems((prev) => [...prev, ...newItems]);
        }}
        onRemove={(uid) => setAttItems((prev) => prev.filter((a) => a.uid !== uid))}
      />
    </Drawer>
  );
};

export default StampLibraryDrawer;
