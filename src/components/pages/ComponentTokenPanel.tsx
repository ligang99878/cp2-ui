import { UndoOutlined } from '@ant-design/icons';
import { useThemeSettingsStore, PaneCard, AgGridCrudPage, type AgGridCrudPageProps } from '@pane/web-core';
import { Alert, App, AutoComplete, Avatar, Badge, Breadcrumb, Button, Calendar, Cascader, Checkbox, Collapse, ColorPicker, DatePicker, Descriptions, Divider, Drawer, Dropdown, Empty, Flex, FloatButton, Form, Image, Input, InputNumber, List, Menu, Modal, Pagination, Popconfirm, Popover, Progress, QRCode, Radio, Rate, Result, Segmented, Select, Skeleton, Slider, Space, Spin, Statistic, Steps, Switch, Tabs, Tag, Timeline, Tooltip, Transfer, Tree, TreeSelect, Typography, Upload, notification } from 'antd';
import React, { useCallback, useMemo, useState } from 'react';
import { theme as antdTheme } from 'antd';

import { COMPONENT_TOKEN_REGISTRY } from './theme-token-registry';

import { designTokens } from '@pane/web-core';


const { Text, Title, Paragraph } = Typography;

interface ComponentTokenPanelProps {
  /** 当前选中的组件名（如 'Button'） */
  componentName: string;
  /** 已定制组件集合（外部传入，用于高亮提示） */
  customizedSet?: Set<string>;
}

/**
 * ComponentTokenPanel — 组件 Token 编辑面板 + 实时预览
 * 布局：顶部预览区（固定可见）+ 下方颜色/尺寸/字符串三栏并排编辑
 */
const ComponentTokenPanel: React.FC<ComponentTokenPanelProps> = ({ componentName }) => {
  const entry = COMPONENT_TOKEN_REGISTRY[componentName];
  const { token: globalToken } = antdTheme.useToken();
  // 统一转换为 Record<string, unknown>，避免在每处 JSX 中重复 `as unknown as`
  const globalTokenMap = globalToken as unknown as Record<string, unknown>;
  const {
    componentOverrides,
    setComponentToken,
    resetComponentToken,
    resetComponentTokens,
  } = useThemeSettingsStore();

  const currentOverrides = componentOverrides[componentName] ?? {};
  const modifiedCount = Object.keys(currentOverrides).length;

  const handleChange = useCallback(
    (tokenKey: string, value: string | number) => {
      setComponentToken(componentName, tokenKey, value);
    },
    [componentName, setComponentToken],
  );

  const handleReset = useCallback(
    (tokenKey: string) => {
      resetComponentToken(componentName, tokenKey);
    },
    [componentName, resetComponentToken],
  );

  if (!entry) {
    return <Empty description={`组件 "${componentName}" 未注册`} />;
  }

  // 按类型拆分 Token，方便分区展示
  const tokenEntries = Object.entries(entry.tokens);
  const colorTokens = tokenEntries.filter(([, def]) => def.type === 'color');
  const numberTokens = tokenEntries.filter(([, def]) => def.type === 'number');
  const stringTokens = tokenEntries.filter(([, def]) => def.type === 'string');

  // 分区最大高度：按最高列撑开，其他列可滚动，避免三栏高度差异过大
  const MAX_SECTION_HEIGHT = 480;

  const sectionStyle: React.CSSProperties = {
    background: 'var(--ant-color-bg-container)',
    borderRadius: designTokens.radiusMd,
    border: '1px solid var(--ant-color-border-secondary)',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  };

  const sectionBodyStyle: React.CSSProperties = {
    padding: `${designTokens.spacing03 } ${designTokens.spacing04}`,
    overflowY: 'auto',
    maxHeight: MAX_SECTION_HEIGHT,
  };

  const sectionHeaderStyle: React.CSSProperties = {
    padding: `${designTokens.spacing02 } ${designTokens.spacing04}`,
    borderBottom: '1px solid var(--ant-color-border-secondary)',
    background: 'var(--ant-color-fill-quaternary)',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: designTokens.spacing04, height: '100%' }}>
      {/* ── 顶栏：标题 + 预览 ── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          padding: `${designTokens.spacing03 } ${designTokens.spacing04}`,
          background: 'var(--ant-color-bg-container)',
          borderRadius: designTokens.radiusMd,
          border: '1px solid var(--ant-color-border-secondary)',
          flexWrap: 'wrap',
          gap: designTokens.spacing03,
        }}
      >
        {/* 左：组件名 + 修改计数 */}
        <Space style={{ flexShrink: 0 }}>
          <Text strong style={{ fontSize: 15 }}>{entry.label}</Text>
          <Tag color="processing" style={{ fontFamily: 'monospace', fontSize: 11 }}>{componentName}</Tag>
          {modifiedCount > 0 && (
            <Tag color="warning">
              已修改 {modifiedCount} 项
            </Tag>
          )}
        </Space>
        {/* 中：实时预览（flex:1 自动填满剩余宽度，最小 160px，不超 500px） */}
        <div
          style={{
            flex: '1 1 160px',
            maxWidth: 500,
            padding: `${designTokens.spacing02 } ${designTokens.spacing04}`,
            borderRadius: designTokens.radiusSm,
            background: 'var(--ant-color-bg-layout)',
            border: '1px dashed var(--ant-color-border)',
            overflow: 'auto',
            minHeight: 36,
          }}
        >
          <ComponentPreview componentName={componentName} />
        </div>
        {/* 右：重置按钮（仅有修改时出现） */}
        {modifiedCount > 0 && (
          <Button
            type="text"
            size="small"
            danger
            icon={<UndoOutlined />}
            onClick={() => resetComponentTokens(componentName)}
            style={{ flexShrink: 0 }}
          >
            重置全部
          </Button>
        )}
      </div>

      {/* ── 编辑区：三栏并排，各列独立滚动 ── */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: designTokens.spacing04,
          alignItems: 'start',
        }}
      >
        {/* 颜色分区 */}
        {colorTokens.length > 0 && (
          <div style={sectionStyle}>
            <div style={sectionHeaderStyle}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'linear-gradient(135deg,#f56c6c,#409eff)', display: 'inline-block', flexShrink: 0 }} />
              <Text strong style={{ fontSize: designTokens.fontSizeCaption }}>颜色</Text>
              <Text type="secondary" style={{ fontSize: 11, marginLeft: 'auto' }}>{colorTokens.length} 项</Text>
            </div>
            <div style={sectionBodyStyle}>
              {colorTokens.map(([tokenKey, def]) => (
                <TokenEditor
                  key={tokenKey}
                  tokenKey={tokenKey}
                  label={def.label}
                  type="color"
                  value={currentOverrides[tokenKey]}
                  globalToken={globalTokenMap}
                  onChange={(val) => handleChange(tokenKey, val)}
                  onReset={() => handleReset(tokenKey)}
                />
              ))}
            </div>
          </div>
        )}

        {/* 尺寸分区 */}
        {numberTokens.length > 0 && (
          <div style={sectionStyle}>
            <div style={sectionHeaderStyle}>
              <span style={{ width: 14, height: 3, borderRadius: 2, background: '#52c41a', display: 'inline-block', flexShrink: 0 }} />
              <Text strong style={{ fontSize: designTokens.fontSizeCaption }}>尺寸 / 间距</Text>
              <Text type="secondary" style={{ fontSize: 11, marginLeft: 'auto' }}>{numberTokens.length} 项</Text>
            </div>
            <div style={sectionBodyStyle}>
              {numberTokens.map(([tokenKey, def]) => (
                <TokenEditor
                  key={tokenKey}
                  tokenKey={tokenKey}
                  label={def.label}
                  type="number"
                  value={currentOverrides[tokenKey]}
                  globalToken={globalTokenMap}
                  onChange={(val) => handleChange(tokenKey, val)}
                  onReset={() => handleReset(tokenKey)}
                />
              ))}
            </div>
          </div>
        )}

        {/* 字符串分区（阴影等） */}
        {stringTokens.length > 0 && (
          <div style={sectionStyle}>
            <div style={sectionHeaderStyle}>
              <span style={{ width: 10, height: 10, borderRadius: 2, boxShadow: designTokens.shadow01, background: 'var(--ant-color-bg-elevated)', display: 'inline-block', flexShrink: 0 }} />
              <Text strong style={{ fontSize: designTokens.fontSizeCaption }}>阴影 / 其他</Text>
              <Text type="secondary" style={{ fontSize: 11, marginLeft: 'auto' }}>{stringTokens.length} 项</Text>
            </div>
            <div style={sectionBodyStyle}>
              {stringTokens.map(([tokenKey, def]) => (
                <TokenEditor
                  key={tokenKey}
                  tokenKey={tokenKey}
                  label={def.label}
                  type="string"
                  value={currentOverrides[tokenKey]}
                  globalToken={globalTokenMap}
                  onChange={(val) => handleChange(tokenKey, val)}
                  onReset={() => handleReset(tokenKey)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ComponentTokenPanel;

// ═══════════════════ Token 编辑器 ═══════════════════

interface TokenEditorProps {
  tokenKey: string;
  label: string;
  type: 'color' | 'number' | 'string';
  value: string | number | undefined;
  /** antd 全局 token 对象，用于读取当前默认值 */
  globalToken: Record<string, unknown>;
  onChange: (val: string | number) => void;
  onReset: () => void;
}

const TokenEditor: React.FC<TokenEditorProps> = ({ label, type, value, globalToken, onChange, onReset }) => {
  const isModified = value !== undefined;
  const defaultVal = globalToken[label] ?? globalToken[label.toLowerCase()];
  const numberDefault = typeof defaultVal === 'number' ? defaultVal : undefined;
  const stepSize = numberDefault !== undefined && numberDefault < 10 ? 0.5 : 1;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: designTokens.spacing02,
        marginBottom: designTokens.spacing02,
        padding: '3px 6px',
        borderRadius: 4,
        background: isModified ? 'var(--ant-color-warning-bg)' : 'transparent',
        transition: 'background 0.2s',
      }}
    >
      {/* 标签：宽度放宽到 130px，购入 ellipsis 防溢出 */}
      <Tooltip title={label} placement="topLeft" mouseEnterDelay={0.5}>
        <Text
          ellipsis
          style={{
            width: 130,
            flexShrink: 0,
            fontSize: designTokens.fontSizeCaption,
            fontWeight: isModified ? 500 : 400,
            cursor: 'default',
          }}
        >
          {label}
        </Text>
      </Tooltip>
      {type === 'color' && (
        <ColorPicker
          value={typeof value === 'string' && value ? value : undefined}
          onChange={(_, hex) => onChange(hex)}
          size="small"
          showText
          allowClear
          // 未设置时显示空块而非 ‘无色’ 文字
          format="hex"
        />
      )}
      {type === 'number' && (
        <InputNumber
          value={typeof value === 'number' ? value : undefined}
          onChange={(v) => v !== null && onChange(v)}
          size="small"
          style={{ width: 120 }}
          placeholder={numberDefault !== undefined ? String(numberDefault) : '默认'}
          step={stepSize}
          controls
        />
      )}
      {type === 'string' && (
        <Input
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
          size="small"
          style={{ flex: 1, minWidth: 0 }}
          placeholder="默认"
          allowClear
        />
      )}
      {isModified && (
        <Tooltip title="重置为默认">
          <Button
            type="text"
            size="small"
            icon={<UndoOutlined />}
            onClick={onReset}
            style={{ color: 'var(--ant-color-warning)', flexShrink: 0, padding: '0 2px' }}
          />
        </Tooltip>
      )}
    </div>
  );
};

// ═══════════════════ 组件预览 ═══════════════════

const ComponentPreview: React.FC<{ componentName: string }> = ({ componentName }) => {
  const previewMap: Record<string, React.ReactNode> = useMemo(() => ({
    Button: <ButtonPreview />,
    Input: <InputPreview />,
    Select: <SelectPreview />,
    Table: <TablePreview />,
    Modal: <ModalPreview />,
    Form: <FormPreview />,
    Tabs: <TabsPreview />,
    Card: <CardPreview />,
    Tag: <TagPreview />,
    Tree: <TreePreview />,
    Menu: <MenuPreview />,
    Dropdown: <DropdownPreview />,
    Pagination: <PaginationPreview />,
    DatePicker: <DatePickerPreview />,
    TimePicker: <TimePickerPreview />,
    Checkbox: <CheckboxPreview />,
    Radio: <RadioPreview />,
    Switch: <SwitchPreview />,
    Slider: <SliderPreview />,
    Upload: <UploadPreview />,
    Progress: <ProgressPreview />,
    Badge: <BadgePreview />,
    Alert: <AlertPreview />,
    Drawer: <DrawerPreview />,
    Popover: <PopoverPreview />,
    Tooltip: <TooltipPreview />,
    Collapse: <CollapsePreview />,
    Cascader: <CascaderPreview />,
    Transfer: <TransferPreview />,
    Steps: <StepsPreview />,
    Divider: <DividerPreview />,
    Spin: <SpinPreview />,
    Skeleton: <SkeletonPreview />,
    Empty: <EmptyPreview />,
    Result: <ResultPreview />,
    Descriptions: <DescriptionsPreview />,
    Statistic: <StatisticPreview />,
    Timeline: <TimelinePreview />,
    Rate: <RatePreview />,
    Avatar: <AvatarPreview />,
    List: <ListPreview />,
    Segmented: <SegmentedPreview />,
    FloatButton: <FloatButtonPreview />,
    Breadcrumb: <BreadcrumbPreview />,
    InputNumber: <InputNumberPreview />,
    ColorPicker: <ColorPickerPreview />,
    Flex: <FlexPreview />,
    Typography: <TypographyPreview />,
    Layout: <LayoutPreview />,
    Space: <SpacePreview />,
    Message: <MessagePreview />,
    Notification: <NotificationPreviewComp />,
    Popconfirm: <PopconfirmPreview />,
    TreeSelect: <TreeSelectPreview />,
    AutoComplete: <AutoCompletePreview />,
    Image: <ImagePreview />,
    QRCode: <QRCodePreview />,
    Calendar: <CalendarPreview />,
  }), []);

  return (
    <div style={{ minHeight: 60 }}>
      {previewMap[componentName] ?? <Text type="secondary">暂无预览</Text>}
    </div>
  );
};

// ── 各组件 Preview 实现 ──

function ButtonPreview() {
  return (
    <Space wrap>
      <Button type="primary">主按钮</Button>
      <Button>默认按钮</Button>
      <Button type="dashed">虚线按钮</Button>
      <Button danger>危险</Button>
      <Button type="primary" disabled>禁用</Button>
    </Space>
  );
}

function InputPreview() {
  return (
    <Space direction="vertical" style={{ width: '100%' }}>
      <Input placeholder="请输入内容" />
      <Input.Search placeholder="搜索" />
      <Input.TextArea rows={2} placeholder="多行输入" />
    </Space>
  );
}

function SelectPreview() {
  return (
    <Space direction="vertical" style={{ width: '100%' }}>
      <Select placeholder="请选择" style={{ width: '100%' }} options={[{ label: '选项一', value: '1' }, { label: '选项二', value: '2' }]} />
      <Select mode="multiple" placeholder="多选" style={{ width: '100%' }} options={[{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }]} />
    </Space>
  );
}

interface TablePreviewRow {
  key: string;
  name: string;
  age: number;
  address: string;
}

function TablePreview() {
  const columns: NonNullable<AgGridCrudPageProps<TablePreviewRow>['columnDefs']> = [
    { headerName: '名称', field: 'name' },
    { headerName: '年龄', field: 'age' },
    { headerName: '地址', field: 'address' },
  ];
  const data: TablePreviewRow[] = [
    { key: '1', name: '张三', age: 28, address: '北京市' },
    { key: '2', name: '李四', age: 32, address: '上海市' },
  ];
  return (
    <AgGridCrudPage<TablePreviewRow>
      rowData={data}
      columnDefs={columns}
      autoHeight
      pagination={false}
      showToolbar={false}
      enableRowSelection={false}
      getRowId={(params) => params.data.key}
    />
  );
}

function ModalPreview() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>打开对话框</Button>
      <Modal title="预览对话框" open={open} onCancel={() => setOpen(false)} onOk={() => setOpen(false)} width={360}>
        <p>这是对话框内容</p>
      </Modal>
    </>
  );
}

function FormPreview() {
  return (
    <Form size="small" layout="vertical">
      <Form.Item label="用户名" required>
        <Input placeholder="输入用户名" />
      </Form.Item>
      <Form.Item label="密码">
        <Input.Password placeholder="输入密码" />
      </Form.Item>
    </Form>
  );
}

function TabsPreview() {
  return (
    <Tabs items={[
      { key: '1', label: '标签一', children: '内容一' },
      { key: '2', label: '标签二', children: '内容二' },
      { key: '3', label: '标签三', children: '内容三' },
    ]} />
  );
}

function CardPreview() {
  return (
    <PaneCard size="small" title="卡片标题" extra={<a href="#">更多</a>}>
      <p>卡片内容</p>
    </PaneCard>
  );
}

function TagPreview() {
  return (
    <Space wrap>
      <Tag>默认</Tag>
      <Tag color="processing">处理中</Tag>
      <Tag color="success">成功</Tag>
      <Tag color="warning">警告</Tag>
      <Tag color="error">错误</Tag>
    </Space>
  );
}

function TreePreview() {
  return (
    <Tree
      defaultExpandAll
      treeData={[
        { title: '父节点', key: '0', children: [{ title: '子节点 1', key: '0-0' }, { title: '子节点 2', key: '0-1' }] },
      ]}
    />
  );
}

function MenuPreview() {
  return (
    <Menu
      mode="vertical"
      style={{ width: 200 }}
      items={[
        { key: '1', label: '菜单项一' },
        { key: '2', label: '菜单项二' },
        { key: '3', label: '菜单项三' },
      ]}
      defaultSelectedKeys={['1']}
    />
  );
}

function DropdownPreview() {
  return (
    <Dropdown menu={{ items: [{ key: '1', label: '操作一' }, { key: '2', label: '操作二' }] }}>
      <Button>下拉菜单</Button>
    </Dropdown>
  );
}

function PaginationPreview() {
  return <Pagination defaultCurrent={1} total={50} size="small" />;
}

function DatePickerPreview() {
  return (
    <Space direction="vertical">
      <DatePicker placeholder="选择日期" />
    </Space>
  );
}

function TimePickerPreview() {
  return <DatePicker picker="time" placeholder="选择时间" />;
}

function CheckboxPreview() {
  return (
    <Space direction="vertical">
      <Checkbox>选项 A</Checkbox>
      <Checkbox defaultChecked>选项 B（已选）</Checkbox>
      <Checkbox disabled>禁用</Checkbox>
    </Space>
  );
}

function RadioPreview() {
  return (
    <Radio.Group defaultValue="a">
      <Radio value="a">选项 A</Radio>
      <Radio value="b">选项 B</Radio>
      <Radio value="c" disabled>禁用</Radio>
    </Radio.Group>
  );
}

function SwitchPreview() {
  return (
    <Space>
      <Switch defaultChecked />
      <Switch />
      <Switch disabled />
    </Space>
  );
}

function SliderPreview() {
  return <Slider defaultValue={30} style={{ width: 200 }} />;
}

function UploadPreview() {
  return (
    <Upload.Dragger name="file" action="" style={{ padding: '8px' }}>
      <p style={{ margin: 0, fontSize: designTokens.fontSizeCaption }}>点击或拖拽上传</p>
    </Upload.Dragger>
  );
}

function ProgressPreview() {
  return (
    <Space direction="vertical" style={{ width: '100%' }}>
      <Progress percent={70} />
      <Progress percent={50} status="active" />
      <Progress type="circle" percent={75} size={60} />
    </Space>
  );
}

function BadgePreview() {
  return (
    <Space size={24}>
      <Badge count={5}><Avatar shape="square" size="large" /></Badge>
      <Badge dot><Avatar shape="square" size="large" /></Badge>
      <Badge count={0} showZero><Avatar shape="square" size="large" /></Badge>
    </Space>
  );
}

function AlertPreview() {
  return (
    <Space direction="vertical" style={{ width: '100%' }}>
      <Alert message="信息提示" type="info" showIcon />
      <Alert message="成功提示" type="success" showIcon />
      <Alert message="警告提示" type="warning" showIcon />
    </Space>
  );
}

function DrawerPreview() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>打开抽屉</Button>
      <Drawer title="预览抽屉" open={open} onClose={() => setOpen(false)} size={360}>
        <p>抽屉内容</p>
      </Drawer>
    </>
  );
}

function PopoverPreview() {
  return (
    <Popover content="这是气泡卡片内容" title="标题">
      <Button>悬停显示</Button>
    </Popover>
  );
}

function TooltipPreview() {
  return (
    <Tooltip title="提示文本">
      <Button>悬停提示</Button>
    </Tooltip>
  );
}

function CollapsePreview() {
  return (
    <Collapse
      items={[
        { key: '1', label: '面板一', children: <p>内容一</p> },
        { key: '2', label: '面板二', children: <p>内容二</p> },
      ]}
      defaultActiveKey={['1']}
    />
  );
}

function CascaderPreview() {
  return (
    <Cascader
      placeholder="请选择"
      options={[{ value: 'zj', label: '浙江', children: [{ value: 'hz', label: '杭州' }] }]}
    />
  );
}

function TransferPreview() {
  return (
    <Transfer
      dataSource={[
        { key: '1', title: '项目 1' },
        { key: '2', title: '项目 2' },
        { key: '3', title: '项目 3' },
      ]}
      targetKeys={['2']}
      render={(item) => item.title ?? ''}
      listStyle={{ width: 120, height: 120 }}
    />
  );
}

function StepsPreview() {
  return (
    <Steps
      size="small"
      current={1}
      items={[{ title: '完成' }, { title: '进行中' }, { title: '等待' }]}
    />
  );
}

function DividerPreview() {
  return (
    <div>
      <Text>上方内容</Text>
      <Divider>分割线</Divider>
      <Text>下方内容</Text>
    </div>
  );
}

function SpinPreview() {
  return (
    <Space>
      <Spin size="small" />
      <Spin />
      <Spin size="large" />
    </Space>
  );
}

function SkeletonPreview() {
  return <Skeleton active paragraph={{ rows: 2 }} />;
}

function EmptyPreview() {
  return <Empty description="暂无数据" />;
}

function ResultPreview() {
  return <Result status="success" title="操作成功" subTitle="示例结果展示" />;
}

function DescriptionsPreview() {
  return (
    <Descriptions size="small" column={1}>
      <Descriptions.Item label="名称">示例名称</Descriptions.Item>
      <Descriptions.Item label="状态">正常</Descriptions.Item>
    </Descriptions>
  );
}

function StatisticPreview() {
  return (
    <Space>
      <Statistic title="活跃用户" value={112893} />
      <Statistic title="完成率" value={93.6} suffix="%" />
    </Space>
  );
}

function TimelinePreview() {
  return (
    <Timeline
      items={[
        { children: '创建订单 2024-01-01' },
        { children: '审核通过 2024-01-02', color: 'green' },
        { children: '处理中 2024-01-03', color: 'blue' },
      ]}
    />
  );
}

function RatePreview() {
  return <Rate defaultValue={3} />;
}

function AvatarPreview() {
  return (
    <Space>
      <Avatar size="large">U</Avatar>
      <Avatar>A</Avatar>
      <Avatar size="small">S</Avatar>
    </Space>
  );
}

function ListPreview() {
  return (
    <List
      size="small"
      bordered
      dataSource={['项目一', '项目二', '项目三']}
      renderItem={(item) => <List.Item>{item}</List.Item>}
    />
  );
}

function SegmentedPreview() {
  return <Segmented options={['日', '周', '月', '年']} />;
}

function FloatButtonPreview() {
  return (
    <div style={{ position: 'relative', height: 60 }}>
      <FloatButton tooltip="帮助" style={{ position: 'absolute', right: 0, bottom: 0 }} />
    </div>
  );
}

function BreadcrumbPreview() {
  return (
    <Breadcrumb items={[{ title: '首页' }, { title: '列表' }, { title: '详情' }]} />
  );
}

function InputNumberPreview() {
  return (
    <Space>
      <InputNumber min={1} max={100} defaultValue={10} />
      <InputNumber min={0} max={100} defaultValue={50} suffix="%" />
    </Space>
  );
}

function ColorPickerPreview() {
  return <ColorPicker defaultValue="designTokens.brand60" showText />;
}

function FlexPreview() {
  return (
    <Flex gap={8} wrap="wrap">
      <Button>A</Button>
      <Button>B</Button>
      <Button>C</Button>
    </Flex>
  );
}

function TypographyPreview() {
  return (
    <div>
      <Title level={5}>标题文本</Title>
      <Paragraph>正文段落文本示例，展示排版效果。</Paragraph>
      <Text type="secondary">辅助文本</Text>
    </div>
  );
}

function LayoutPreview() {
  return (
    <div style={{ background: 'var(--ant-color-bg-layout)', padding: designTokens.spacing03, borderRadius: 4 }}>
      <div style={{ background: 'var(--ant-color-bg-container)', padding: designTokens.spacing03, marginBottom: designTokens.spacing02, borderRadius: 4, textAlign: 'center', fontSize: designTokens.fontSizeCaption }}>Header</div>
      <Flex gap={4}>
        <div style={{ background: 'var(--ant-color-bg-container)', padding: designTokens.spacing03, width: 60, borderRadius: 4, textAlign: 'center', fontSize: designTokens.fontSizeCaption }}>Sider</div>
        <div style={{ background: 'var(--ant-color-bg-container)', padding: designTokens.spacing03, flex: 1, borderRadius: 4, textAlign: 'center', fontSize: designTokens.fontSizeCaption }}>Content</div>
      </Flex>
    </div>
  );
}

function SpacePreview() {
  return (
    <Space>
      <Button>按钮A</Button>
      <Button>按钮B</Button>
      <Button>按钮C</Button>
    </Space>
  );
}

function MessagePreview() {
  const { message } = App.useApp();
  return (
    <Button onClick={() => void message.success('这是一条全局提示')}>
      触发消息
    </Button>
  );
}

function NotificationPreviewComp() {
  return (
    <Button onClick={() => void notification.info({ message: '通知标题', description: '这是通知内容' })}>
      触发通知
    </Button>
  );
}

function PopconfirmPreview() {
  return (
    <Popconfirm
      title="确认报废此物料？"
      description="报废后库存将归零，且无法恢复，请确认。"
      okText="确认报废"
      cancelText="取消"
      okButtonProps={{ danger: true }}
    >
      <Button danger>报废物料</Button>
    </Popconfirm>
  );
}

function TreeSelectPreview() {
  return (
    <TreeSelect
      placeholder="选择工艺路线"
      style={{ width: '100%' }}
      treeDefaultExpandAll
      treeData={[
        {
          title: '玻璃瓶生产线',
          value: 'line-1',
          children: [
            { title: '配料工序', value: 'step-1' },
            { title: '熔化工序', value: 'step-2' },
            { title: '成型工序', value: 'step-3' },
          ],
        },
      ]}
    />
  );
}

function AutoCompletePreview() {
  return (
    <AutoComplete
      placeholder="输入物料编码快速检索"
      style={{ width: '100%' }}
      options={[
        { value: 'MAT-001 玻璃原料-硅砂' },
        { value: 'MAT-002 玻璃原料-纯碱' },
        { value: 'MAT-003 玻璃原料-石灰石' },
      ]}
    />
  );
}

function ImagePreview() {
  return (
    <img
      width={140}
      height={88}
      src="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='140' height='88'><rect width='140' height='88' fill='%23E6F4FF'/><text x='70' y='48' text-anchor='middle' fill='%23003153' font-family='sans-serif' font-size='12'>检验报告附图</text></svg>"
      alt="检验报告附图"
    />
  );
}

function QRCodePreview() {
  return <QRCode value="WO-2026-000123" size={120} />;
}

function CalendarPreview() {
  return (
    <div style={{ width: '100%' }}>
      <Calendar fullscreen={false} />
    </div>
  );
}
