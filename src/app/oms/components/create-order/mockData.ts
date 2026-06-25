import type {
  CustomerOption,
  MaterialCategory,
  MaterialSlot,
  MaterialOption,
  CraftOption,
  CategoryTreeNode,
  MaterialSpu,
  PackageBomMaterial,
} from './types';

import type { ProcessGroup } from '@/services/mdm';

// 模拟 IAM 合作伙伴数据
export const MOCK_PARTNERS: CustomerOption[] = [
  { value: '1', label: '张三玻璃店', contactPerson: '张三', contactPhone: '13800138001' },
  { value: '2', label: '李四装饰', contactPerson: '李四', contactPhone: '13800138002' },
  { value: '3', label: '王五门窗厂', contactPerson: '王五', contactPhone: '13800138003' },
  { value: '4', label: '赵六幕墙工程', contactPerson: '赵六', contactPhone: '13800138004' },
  { value: '5', label: '钱七建材', contactPerson: '钱七', contactPhone: '13800138005' },
];

// 别名导出，兼容旧代码
export { MOCK_PARTNERS as MOCK_CUSTOMERS };

// 模拟 MDM 物料分类（区分成品/半成品/原料）
export const MOCK_MATERIAL_CATEGORIES: MaterialCategory[] = [
  // 成品
  {
    id: 'c1',
    name: '双层中空玻璃',
    materialTag: 'finished',
    defaultUnit: '件',
    defaultMeasureUnit: 'm²',
  },
  {
    id: 'c2',
    name: '三层中空玻璃',
    materialTag: 'finished',
    defaultUnit: '件',
    defaultMeasureUnit: 'm²',
  },
  {
    id: 'c3',
    name: '夹胶中空玻璃',
    materialTag: 'finished',
    defaultUnit: '件',
    defaultMeasureUnit: 'm²',
  },
  {
    id: 'c4',
    name: '夹胶玻璃',
    materialTag: 'finished',
    defaultUnit: '件',
    defaultMeasureUnit: 'm²',
  },
  // 半成品
  {
    id: 's1',
    name: '钢化玻璃',
    materialTag: 'semi_finished',
    defaultUnit: '件',
    defaultMeasureUnit: 'm²',
  },
  {
    id: 's2',
    name: '磨砂玻璃',
    materialTag: 'semi_finished',
    defaultUnit: '件',
    defaultMeasureUnit: 'm²',
  },
  {
    id: 's3',
    name: '镀膜玻璃',
    materialTag: 'semi_finished',
    defaultUnit: '件',
    defaultMeasureUnit: 'm²',
  },
  // 原料
  {
    id: 'r1',
    name: '白玻原片',
    materialTag: 'raw_material',
    defaultUnit: '件',
    defaultMeasureUnit: 'm²',
  },
  {
    id: 'r2',
    name: '超白原片',
    materialTag: 'raw_material',
    defaultUnit: '件',
    defaultMeasureUnit: 'm²',
  },
  {
    id: 'r3',
    name: '结构胶',
    materialTag: 'raw_material',
    defaultUnit: '桶',
    defaultMeasureUnit: '桶',
  },
  {
    id: 'r4',
    name: '丁基胶',
    materialTag: 'raw_material',
    defaultUnit: 'kg',
    defaultMeasureUnit: 'kg',
  },
  {
    id: 'r5',
    name: '干燥剂',
    materialTag: 'raw_material',
    defaultUnit: 'kg',
    defaultMeasureUnit: 'kg',
  },
  {
    id: 'r6',
    name: '铝隔条',
    materialTag: 'raw_material',
    defaultUnit: '米',
    defaultMeasureUnit: '米',
  },
];

// MDM 物料分类树形结构
export const MOCK_CATEGORY_TREE: CategoryTreeNode[] = [
  {
    id: 'raw',
    name: '原材料',
    parentId: null,
    materialTag: 'raw_material',
    children: [
      {
        id: 'raw-glass',
        name: '玻璃原片',
        parentId: 'raw',
        materialTag: 'raw_material',
        children: [
          {
            id: 'raw-glass-white',
            name: '白玻',
            parentId: 'raw-glass',
            materialTag: 'raw_material',
            isLeaf: true,
            hasCraftBom: true,
            sizeFields: [
              { key: 'width', label: '宽', unit: 'mm' },
              { key: 'height', label: '高', unit: 'mm' },
            ],
          },
          {
            id: 'raw-glass-ultra',
            name: '超白玻璃',
            parentId: 'raw-glass',
            materialTag: 'raw_material',
            isLeaf: true,
            hasCraftBom: true,
            sizeFields: [
              { key: 'width', label: '宽', unit: 'mm' },
              { key: 'height', label: '高', unit: 'mm' },
            ],
          },
          {
            id: 'raw-glass-colored',
            name: '有色玻璃',
            parentId: 'raw-glass',
            materialTag: 'raw_material',
            isLeaf: true,
            hasCraftBom: true,
            sizeFields: [
              { key: 'width', label: '宽', unit: 'mm' },
              { key: 'height', label: '高', unit: 'mm' },
            ],
          },
          {
            id: 'raw-glass-lowe1',
            name: '单银Low-E玻璃',
            parentId: 'raw-glass',
            materialTag: 'raw_material',
            isLeaf: true,
            hasCraftBom: true,
            sizeFields: [
              { key: 'width', label: '宽', unit: 'mm' },
              { key: 'height', label: '高', unit: 'mm' },
            ],
          },
          {
            id: 'raw-glass-lowe2',
            name: '双银Low-E玻璃',
            parentId: 'raw-glass',
            materialTag: 'raw_material',
            isLeaf: true,
            hasCraftBom: true,
            sizeFields: [
              { key: 'width', label: '宽', unit: 'mm' },
              { key: 'height', label: '高', unit: 'mm' },
            ],
          },
          {
            id: 'raw-glass-lowe3',
            name: '三银Low-E玻璃',
            parentId: 'raw-glass',
            materialTag: 'raw_material',
            isLeaf: true,
            hasCraftBom: true,
            sizeFields: [
              { key: 'width', label: '宽', unit: 'mm' },
              { key: 'height', label: '高', unit: 'mm' },
            ],
          },
          {
            id: 'raw-glass-offline',
            name: '离线镀膜玻璃',
            parentId: 'raw-glass',
            materialTag: 'raw_material',
            isLeaf: true,
            hasCraftBom: true,
            sizeFields: [
              { key: 'width', label: '宽', unit: 'mm' },
              { key: 'height', label: '高', unit: 'mm' },
            ],
          },
        ],
      },
      {
        id: 'raw-hollow',
        name: '中空材料',
        parentId: 'raw',
        materialTag: 'raw_material',
        children: [
          {
            id: 'raw-hollow-alu',
            name: '铝隔条',
            parentId: 'raw-hollow',
            materialTag: 'raw_material',
            isLeaf: true,
            sizeFields: [{ key: 'length', label: '长度', unit: 'm' }],
          },
          {
            id: 'raw-hollow-warm',
            name: '暖边间隔条',
            parentId: 'raw-hollow',
            materialTag: 'raw_material',
            isLeaf: true,
            sizeFields: [{ key: 'length', label: '长度', unit: 'm' }],
          },
        ],
      },
      {
        id: 'raw-butyl',
        name: '丁基胶',
        parentId: 'raw',
        materialTag: 'raw_material',
        isLeaf: true,
        sizeFields: [{ key: 'volume', label: '容量', unit: 'L' }],
      },
      {
        id: 'raw-polysulfide',
        name: '聚硫胶',
        parentId: 'raw',
        materialTag: 'raw_material',
        isLeaf: true,
        sizeFields: [{ key: 'volume', label: '容量', unit: 'L' }],
      },
      {
        id: 'raw-silicone',
        name: '硅酮胶',
        parentId: 'raw',
        materialTag: 'raw_material',
        isLeaf: true,
        sizeFields: [{ key: 'volume', label: '容量', unit: 'L' }],
      },
      {
        id: 'raw-molecular',
        name: '分子筛',
        parentId: 'raw',
        materialTag: 'raw_material',
        isLeaf: true,
        sizeFields: [{ key: 'weight', label: '重量', unit: 'kg' }],
      },
      {
        id: 'raw-argon',
        name: '氩气',
        parentId: 'raw',
        materialTag: 'raw_material',
        isLeaf: true,
        sizeFields: [{ key: 'weight', label: '重量', unit: 'kg' }],
      },
      {
        id: 'raw-laminate',
        name: '夹层材料',
        parentId: 'raw',
        materialTag: 'raw_material',
        children: [
          {
            id: 'raw-laminate-pvb',
            name: 'PVB胶片',
            parentId: 'raw-laminate',
            materialTag: 'raw_material',
            isLeaf: true,
            sizeFields: [{ key: 'weight', label: '重量', unit: 'kg' }],
          },
          {
            id: 'raw-laminate-sgp',
            name: 'SGP胶片',
            parentId: 'raw-laminate',
            materialTag: 'raw_material',
            isLeaf: true,
            sizeFields: [{ key: 'weight', label: '重量', unit: 'kg' }],
          },
          {
            id: 'raw-laminate-eva',
            name: 'EVA胶片',
            parentId: 'raw-laminate',
            materialTag: 'raw_material',
            isLeaf: true,
            sizeFields: [{ key: 'weight', label: '重量', unit: 'kg' }],
          },
        ],
      },
      {
        id: 'raw-consumable',
        name: '通用耗材',
        parentId: 'raw',
        materialTag: 'raw_material',
        children: [
          {
            id: 'raw-consumable-tape',
            name: '封边胶带',
            parentId: 'raw-consumable',
            materialTag: 'raw_material',
            isLeaf: true,
          },
          {
            id: 'raw-consumable-powder',
            name: '玻璃粉',
            parentId: 'raw-consumable',
            materialTag: 'raw_material',
            isLeaf: true,
          },
        ],
      },
    ],
  },
  {
    id: 'semi',
    name: '半成品',
    parentId: null,
    materialTag: 'semi_finished',
    children: [
      {
        id: 'semi-tempered',
        name: '钢化玻璃',
        parentId: 'semi',
        materialTag: 'semi_finished',
        isLeaf: true,
        hasSlots: true,
        hasCraftBom: true,
        hasPackageBom: true,
        sizeFields: [
          { key: 'width', label: '宽', unit: 'mm' },
          { key: 'height', label: '高', unit: 'mm' },
        ],
      },
      {
        id: 'semi-frosted',
        name: '磨砂玻璃',
        parentId: 'semi',
        materialTag: 'semi_finished',
        isLeaf: true,
        hasSlots: true,
        hasCraftBom: true,
        hasPackageBom: true,
        sizeFields: [
          { key: 'width', label: '宽', unit: 'mm' },
          { key: 'height', label: '高', unit: 'mm' },
        ],
      },
      {
        id: 'semi-coated',
        name: '镀膜玻璃',
        parentId: 'semi',
        materialTag: 'semi_finished',
        isLeaf: true,
        hasSlots: true,
        hasCraftBom: true,
        hasPackageBom: true,
        sizeFields: [
          { key: 'width', label: '宽', unit: 'mm' },
          { key: 'height', label: '高', unit: 'mm' },
        ],
      },
    ],
  },
  {
    id: 'finished',
    name: '成品',
    parentId: null,
    materialTag: 'finished',
    children: [
      {
        id: 'f-plain',
        name: '普通加工玻璃（成品）',
        parentId: 'finished',
        materialTag: 'finished',
        children: [
          {
            id: 'f-plain-single',
            name: '单片加工',
            parentId: 'f-plain',
            materialTag: 'finished',
            isLeaf: true,
            hasSlots: true,
            hasCraftBom: true,
            hasPackageBom: true,
            sizeFields: [
              { key: 'width', label: '宽', unit: 'mm' },
              { key: 'height', label: '高', unit: 'mm' },
            ],
          },
        ],
      },
      {
        id: 'f-tempered',
        name: '钢化玻璃（成品）',
        parentId: 'finished',
        materialTag: 'finished',
        children: [
          {
            id: 'f-tempered-single',
            name: '单钢化',
            parentId: 'f-tempered',
            materialTag: 'finished',
            isLeaf: true,
            hasSlots: true,
            hasCraftBom: true,
            hasPackageBom: true,
            sizeFields: [
              { key: 'width', label: '宽', unit: 'mm' },
              { key: 'height', label: '高', unit: 'mm' },
            ],
          },
          {
            id: 'f-tempered-double',
            name: '双钢化',
            parentId: 'f-tempered',
            materialTag: 'finished',
            isLeaf: true,
            hasSlots: true,
            hasCraftBom: true,
            hasPackageBom: true,
            sizeFields: [
              { key: 'width', label: '宽', unit: 'mm' },
              { key: 'height', label: '高', unit: 'mm' },
            ],
          },
        ],
      },
      {
        id: 'f-hollow',
        name: '中空玻璃（成品）',
        parentId: 'finished',
        materialTag: 'finished',
        children: [
          {
            id: 'f-hollow-double',
            name: '双层中空玻璃',
            parentId: 'f-hollow',
            materialTag: 'finished',
            isLeaf: true,
            hasSlots: true,
            hasCraftBom: true,
            hasPackageBom: true,
            sizeFields: [
              { key: 'width', label: '宽', unit: 'mm' },
              { key: 'height', label: '高', unit: 'mm' },
            ],
          },
          {
            id: 'f-hollow-triple',
            name: '三层中空玻璃',
            parentId: 'f-hollow',
            materialTag: 'finished',
            isLeaf: true,
            hasSlots: true,
            hasCraftBom: true,
            hasPackageBom: true,
            sizeFields: [
              { key: 'width', label: '宽', unit: 'mm' },
              { key: 'height', label: '高', unit: 'mm' },
            ],
          },
        ],
      },
      {
        id: 'f-laminate',
        name: '夹层玻璃（成品）',
        parentId: 'finished',
        materialTag: 'finished',
        children: [
          {
            id: 'f-laminate-double',
            name: '双层夹胶',
            parentId: 'f-laminate',
            materialTag: 'finished',
            isLeaf: true,
            hasSlots: true,
            hasCraftBom: true,
            hasPackageBom: true,
            sizeFields: [
              { key: 'width', label: '宽', unit: 'mm' },
              { key: 'height', label: '高', unit: 'mm' },
            ],
          },
          {
            id: 'f-laminate-triple',
            name: '三层夹胶',
            parentId: 'f-laminate',
            materialTag: 'finished',
            isLeaf: true,
            hasSlots: true,
            hasCraftBom: true,
            hasPackageBom: true,
            sizeFields: [
              { key: 'width', label: '宽', unit: 'mm' },
              { key: 'height', label: '高', unit: 'mm' },
            ],
          },
        ],
      },
      {
        id: 'f-coated',
        name: '镀膜玻璃（成品）',
        parentId: 'finished',
        materialTag: 'finished',
        children: [
          {
            id: 'f-coated-single',
            name: '单片镀膜',
            parentId: 'f-coated',
            materialTag: 'finished',
            isLeaf: true,
            hasSlots: true,
            hasCraftBom: true,
            hasPackageBom: true,
            sizeFields: [
              { key: 'width', label: '宽', unit: 'mm' },
              { key: 'height', label: '高', unit: 'mm' },
            ],
          },
        ],
      },
      {
        id: 'f-combo',
        name: '组合加工玻璃（成品）',
        parentId: 'finished',
        materialTag: 'finished',
        children: [
          {
            id: 'f-combo-laminate-hollow',
            name: '夹胶中空',
            parentId: 'f-combo',
            materialTag: 'finished',
            isLeaf: true,
            hasSlots: true,
            hasCraftBom: true,
            hasPackageBom: true,
            sizeFields: [
              { key: 'width', label: '宽', unit: 'mm' },
              { key: 'height', label: '高', unit: 'mm' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'packaging',
    name: '包装材料',
    parentId: null,
    materialTag: 'packaging',
    children: [
      {
        id: 'pkg-wood',
        name: '木架',
        parentId: 'packaging',
        materialTag: 'packaging',
        isLeaf: true,
      },
      {
        id: 'pkg-paper',
        name: '纸垫',
        parentId: 'packaging',
        materialTag: 'packaging',
        isLeaf: true,
      },
      {
        id: 'pkg-film',
        name: '保护膜',
        parentId: 'packaging',
        materialTag: 'packaging',
        isLeaf: true,
      },
    ],
  },
  {
    id: 'equipment',
    name: '设备备件',
    parentId: null,
    materialTag: 'equipment',
    children: [
      {
        id: 'equip-blade',
        name: '切割刀轮',
        parentId: 'equipment',
        materialTag: 'equipment',
        isLeaf: true,
      },
      {
        id: 'equip-wheel',
        name: '磨轮',
        parentId: 'equipment',
        materialTag: 'equipment',
        isLeaf: true,
      },
    ],
  },
  {
    id: 'hardware',
    name: '五金配件',
    parentId: null,
    materialTag: 'hardware',
    children: [
      { id: 'hw-hinge', name: '合页', parentId: 'hardware', materialTag: 'hardware', isLeaf: true },
      { id: 'hw-lock', name: '门锁', parentId: 'hardware', materialTag: 'hardware', isLeaf: true },
      {
        id: 'hw-handle',
        name: '拉手',
        parentId: 'hardware',
        materialTag: 'hardware',
        isLeaf: true,
      },
    ],
  },
];

// 订单类型选项
export const ORDER_TYPE_OPTIONS = [
  { value: 'home', label: '家装' },
  { value: 'project', label: '工程' },
];

// 模拟工艺选项（成品/半成品可用）
export const MOCK_CRAFT_OPTIONS: CraftOption[] = [
  { id: 'p1', name: '全钢化', unitPrice: 15, applicableTags: ['finished', 'semi_finished'] },
  { id: 'p2', name: '半钢化', unitPrice: 12, applicableTags: ['finished', 'semi_finished'] },
  { id: 'p3', name: '磨砂', unitPrice: 10, applicableTags: ['finished', 'semi_finished'] },
  { id: 'p4', name: '精磨边', unitPrice: 8, applicableTags: ['finished', 'semi_finished'] },
  { id: 'p5', name: '粗磨边', unitPrice: 5, applicableTags: ['finished', 'semi_finished'] },
  { id: 'p6', name: '抛光', unitPrice: 12, applicableTags: ['finished', 'semi_finished'] },
  { id: 'p7', name: '倒角', unitPrice: 3, applicableTags: ['finished', 'semi_finished'] },
  { id: 'p8', name: '开孔', unitPrice: 20, applicableTags: ['finished', 'semi_finished'] },
  { id: 'p9', name: '开缺', unitPrice: 18, applicableTags: ['finished', 'semi_finished'] },
  { id: 'p10', name: '夹胶封边', unitPrice: 6, applicableTags: ['finished'] },
  { id: 'p11', name: '热弯', unitPrice: 25, applicableTags: ['finished'] },
  { id: 'p12', name: '均质', unitPrice: 8, applicableTags: ['finished', 'semi_finished'] },
];

// 数量单位选项
export const QUANTITY_UNIT_OPTIONS = [
  { value: '件', label: '件' },
  { value: '桶', label: '桶' },
  { value: 'kg', label: 'kg' },
  { value: '米', label: '米' },
];

// 计量单位选项
export const MEASURE_UNIT_OPTIONS = [
  { value: 'm²', label: 'm²' },
  { value: '桶', label: '桶' },
  { value: 'kg', label: 'kg' },
  { value: '米', label: '米' },
];

// 税率选项
export const TAX_RATE_OPTIONS = [
  { value: 0, label: '0%' },
  { value: 3, label: '3%' },
  { value: 6, label: '6%' },
  { value: 9, label: '9%' },
  { value: 13, label: '13%' },
];

// 物料分类 → 槽位配置映射
export const MOCK_MATERIAL_SLOTS: Record<string, MaterialSlot[]> = {
  // 成品 - 中空玻璃
  'f-hollow-double': [
    // 双层中空玻璃
    { key: 'glass1', label: '玻璃1', required: true, materialType: 'glass' },
    { key: 'spacer', label: '间隔条', required: true, materialType: 'spacer' },
    { key: 'gas', label: '气体', required: false, materialType: 'gas' },
    { key: 'sealant', label: '密封胶', required: false, materialType: 'sealant' },
    { key: 'glass2', label: '玻璃2', required: true, materialType: 'glass' },
  ],
  'f-hollow-triple': [
    // 三层中空玻璃
    { key: 'glass1', label: '玻璃1', required: true, materialType: 'glass' },
    { key: 'spacer1', label: '间隔条1', required: true, materialType: 'spacer' },
    { key: 'gas1', label: '气体1', required: false, materialType: 'gas' },
    { key: 'glass2', label: '玻璃2', required: true, materialType: 'glass' },
    { key: 'spacer2', label: '间隔条2', required: true, materialType: 'spacer' },
    { key: 'gas2', label: '气体2', required: false, materialType: 'gas' },
    { key: 'glass3', label: '玻璃3', required: true, materialType: 'glass' },
  ],
  // 成品 - 夹层玻璃
  'f-laminate-double': [
    // 双层夹胶
    { key: 'glass1', label: '玻璃1', required: true, materialType: 'glass' },
    { key: 'film', label: '胶片', required: true, materialType: 'film' },
    { key: 'glass2', label: '玻璃2', required: true, materialType: 'glass' },
  ],
  'f-laminate-triple': [
    // 三层夹胶
    { key: 'glass1', label: '玻璃1', required: true, materialType: 'glass' },
    { key: 'film1', label: '胶片1', required: true, materialType: 'film' },
    { key: 'glass2', label: '玻璃2', required: true, materialType: 'glass' },
    { key: 'film2', label: '胶片2', required: true, materialType: 'film' },
    { key: 'glass3', label: '玻璃3', required: true, materialType: 'glass' },
  ],
  // 成品 - 组合加工
  'f-combo-laminate-hollow': [
    // 夹胶中空
    { key: 'glass1', label: '玻璃1', required: true, materialType: 'glass' },
    { key: 'film', label: '胶片', required: true, materialType: 'film' },
    { key: 'glass2', label: '玻璃2', required: true, materialType: 'glass' },
    { key: 'spacer', label: '间隔条', required: true, materialType: 'spacer' },
    { key: 'glass3', label: '玻璃3', required: true, materialType: 'glass' },
  ],
  // 成品 - 钢化玻璃
  'f-tempered-single': [{ key: 'glass1', label: '玻璃', required: true, materialType: 'glass' }],
  'f-tempered-double': [{ key: 'glass1', label: '玻璃', required: true, materialType: 'glass' }],
  // 成品 - 普通加工
  'f-plain-single': [{ key: 'glass1', label: '玻璃', required: true, materialType: 'glass' }],
  // 成品 - 镀膜玻璃
  'f-coated-single': [{ key: 'glass1', label: '玻璃', required: true, materialType: 'glass' }],
  // 半成品
  'semi-tempered': [{ key: 'glass1', label: '玻璃', required: true, materialType: 'glass' }],
  'semi-frosted': [{ key: 'glass1', label: '玻璃', required: true, materialType: 'glass' }],
  'semi-coated': [{ key: 'glass1', label: '玻璃', required: true, materialType: 'glass' }],
};

// 物料类型 → 可选物料列表
export const MOCK_MATERIAL_OPTIONS: Record<string, MaterialOption[]> = {
  glass: [
    {
      id: 'm1',
      name: '5mm白玻',
      shortName: '5',
      materialType: 'glass',
      costUnitPrice: 45,
      stdUnitPrice: 68,
      unit: 'm²',
    },
    {
      id: 'm2',
      name: '6mm白玻',
      shortName: '6',
      materialType: 'glass',
      costUnitPrice: 52,
      stdUnitPrice: 78,
      unit: 'm²',
    },
    {
      id: 'm3',
      name: '8mm白玻',
      shortName: '8',
      materialType: 'glass',
      costUnitPrice: 68,
      stdUnitPrice: 96,
      unit: 'm²',
    },
    {
      id: 'm4',
      name: '5mm超白',
      shortName: '5超白',
      materialType: 'glass',
      costUnitPrice: 65,
      stdUnitPrice: 95,
      unit: 'm²',
    },
    {
      id: 'm5',
      name: '10mm白玻',
      shortName: '10',
      materialType: 'glass',
      costUnitPrice: 85,
      stdUnitPrice: 120,
      unit: 'm²',
    },
  ],
  spacer: [
    {
      id: 'm10',
      name: '12A铝隔条',
      shortName: '12A',
      materialType: 'spacer',
      costUnitPrice: 12,
      stdUnitPrice: 18,
      unit: 'm²',
    },
    {
      id: 'm11',
      name: '15A铝隔条',
      shortName: '15A',
      materialType: 'spacer',
      costUnitPrice: 14,
      stdUnitPrice: 20,
      unit: 'm²',
    },
    {
      id: 'm12',
      name: '20A铝隔条',
      shortName: '20A',
      materialType: 'spacer',
      costUnitPrice: 16,
      stdUnitPrice: 24,
      unit: 'm²',
    },
  ],
  gas: [
    {
      id: 'm20',
      name: '普通空气',
      shortName: '',
      materialType: 'gas',
      costUnitPrice: 0,
      stdUnitPrice: 0,
      unit: 'm²',
    },
    {
      id: 'm21',
      name: '氩气',
      shortName: 'Ar',
      materialType: 'gas',
      costUnitPrice: 8,
      stdUnitPrice: 12,
      unit: 'm²',
    },
  ],
  sealant: [
    {
      id: 'm30',
      name: '聚硫胶',
      shortName: '',
      materialType: 'sealant',
      costUnitPrice: 5,
      stdUnitPrice: 8,
      unit: 'm²',
    },
    {
      id: 'm31',
      name: '结构胶',
      shortName: '',
      materialType: 'sealant',
      costUnitPrice: 8,
      stdUnitPrice: 12,
      unit: 'm²',
    },
  ],
  film: [
    {
      id: 'm40',
      name: '0.76PVB',
      shortName: '0.76PVB',
      materialType: 'film',
      costUnitPrice: 35,
      stdUnitPrice: 50,
      unit: 'm²',
    },
    {
      id: 'm41',
      name: '1.14PVB',
      shortName: '1.14PVB',
      materialType: 'film',
      costUnitPrice: 48,
      stdUnitPrice: 68,
      unit: 'm²',
    },
  ],
};

// 默认表单值
export const DEFAULT_ORDER_HEADER = {
  orderType: 'home',
  priceExecStd: 'TAX_EXCLUDED',
  taxRate: 13,
  enableMinMeasure: false,
  minMeasureUnit: 0.3,
  finishedPricingType: 'area',
};

// 包装工序下的工艺分组（来自 MDM 工序定义）
export const MOCK_PACKAGE_PROCESS_GROUPS: Array<{
  groupKey: string;
  groupName: string;
  items: Array<{ id: string; name: string; unitPrice: number }>;
}> = [
  {
    groupKey: 'pkg_crate',
    groupName: '装箱',
    items: [
      { id: 'p01', name: '木箱包装', unitPrice: 15 },
      { id: 'p02', name: '铁架包装', unitPrice: 20 },
      { id: 'p03', name: '纸箱包装', unitPrice: 8 },
    ],
  },
  {
    groupKey: 'pkg_protect',
    groupName: '保护',
    items: [
      { id: 'p04', name: '珍珠棉', unitPrice: 3 },
      { id: 'p05', name: '保护膜', unitPrice: 2 },
      { id: 'p06', name: '纸垫', unitPrice: 1 },
      { id: 'p07', name: '泡沫角', unitPrice: 1.5 },
    ],
  },
  {
    groupKey: 'pkg_label',
    groupName: '标识',
    items: [
      { id: 'p08', name: '产品标签', unitPrice: 0.5 },
      { id: 'p09', name: '合格证', unitPrice: 0.3 },
      { id: 'p10', name: '装箱单', unitPrice: 0.2 },
    ],
  },
  {
    groupKey: 'pkg_transport',
    groupName: '运输',
    items: [
      { id: 'p11', name: '托盘打包', unitPrice: 10 },
      { id: 'p12', name: '缠绕膜', unitPrice: 5 },
    ],
  },
];

// 物料分类 → 可选物料 SPU 列表（来自 MDM 物料主数据）
export const MOCK_CATEGORY_MATERIALS: Record<string, MaterialSpu[]> = {
  // 原料 - 白玻
  'raw-glass-white': [
    { id: 'spu-1', code: 'spu-1', name: '3mm白玻', defaultUnitPrice: 30, unit: 'm²' },
    { id: 'spu-2', code: 'spu-2', name: '4mm白玻', defaultUnitPrice: 35, unit: 'm²' },
    { id: 'spu-3', code: 'spu-3', name: '5mm白玻', defaultUnitPrice: 45, unit: 'm²' },
    { id: 'spu-4', code: 'spu-4', name: '6mm白玻', defaultUnitPrice: 52, unit: 'm²' },
    { id: 'spu-5', code: 'spu-5', name: '8mm白玻', defaultUnitPrice: 68, unit: 'm²' },
    { id: 'spu-6', code: 'spu-6', name: '10mm白玻', defaultUnitPrice: 85, unit: 'm²' },
    { id: 'spu-7', code: 'spu-7', name: '12mm白玻', defaultUnitPrice: 105, unit: 'm²' },
  ],
  // 原料 - 超白玻璃
  'raw-glass-ultra': [
    { id: 'spu-10', code: 'spu-10', name: '5mm超白', defaultUnitPrice: 65, unit: 'm²' },
    { id: 'spu-11', code: 'spu-11', name: '6mm超白', defaultUnitPrice: 75, unit: 'm²' },
    { id: 'spu-12', code: 'spu-12', name: '8mm超白', defaultUnitPrice: 95, unit: 'm²' },
    { id: 'spu-13', code: 'spu-13', name: '10mm超白', defaultUnitPrice: 120, unit: 'm²' },
  ],
  // 原料 - 有色玻璃
  'raw-glass-colored': [
    { id: 'spu-20', code: 'spu-20', name: '5mm茶色', defaultUnitPrice: 55, unit: 'm²' },
    { id: 'spu-21', code: 'spu-21', name: '6mm灰色', defaultUnitPrice: 60, unit: 'm²' },
    { id: 'spu-22', code: 'spu-22', name: '5mm蓝色', defaultUnitPrice: 58, unit: 'm²' },
  ],
  // 原料 - Low-E
  'raw-glass-lowe1': [
    { id: 'spu-30', code: 'spu-30', name: '5mm单银Low-E', defaultUnitPrice: 90, unit: 'm²' },
    { id: 'spu-31', code: 'spu-31', name: '6mm单银Low-E', defaultUnitPrice: 100, unit: 'm²' },
  ],
  'raw-glass-lowe2': [
    { id: 'spu-32', code: 'spu-32', name: '5mm双银Low-E', defaultUnitPrice: 120, unit: 'm²' },
    { id: 'spu-33', code: 'spu-33', name: '6mm双银Low-E', defaultUnitPrice: 135, unit: 'm²' },
  ],
  'raw-glass-lowe3': [{ id: 'spu-34', code: 'spu-34', name: '5mm三银Low-E', defaultUnitPrice: 150, unit: 'm²' }],
  'raw-glass-offline': [{ id: 'spu-35', code: 'spu-35', name: '6mm离线镀膜', defaultUnitPrice: 110, unit: 'm²' }],
  // 铝隔条
  'raw-hollow-alu': [
    { id: 'spu-40', code: 'spu-40', name: '6A铝隔条', defaultUnitPrice: 8, unit: 'm' },
    { id: 'spu-41', code: 'spu-41', name: '9A铝隔条', defaultUnitPrice: 10, unit: 'm' },
    { id: 'spu-42', code: 'spu-42', name: '12A铝隔条', defaultUnitPrice: 12, unit: 'm' },
    { id: 'spu-43', code: 'spu-43', name: '15A铝隔条', defaultUnitPrice: 14, unit: 'm' },
    { id: 'spu-44', code: 'spu-44', name: '20A铝隔条', defaultUnitPrice: 16, unit: 'm' },
  ],
  'raw-hollow-warm': [
    { id: 'spu-45', code: 'spu-45', name: '12A暖边条', defaultUnitPrice: 20, unit: 'm' },
    { id: 'spu-46', code: 'spu-46', name: '15A暖边条', defaultUnitPrice: 24, unit: 'm' },
  ],
  // 胶水
  'raw-butyl': [
    { id: 'spu-50', code: 'spu-50', name: '丁基胶(黑)', defaultUnitPrice: 25, unit: 'kg' },
    { id: 'spu-51', code: 'spu-51', name: '丁基胶(白)', defaultUnitPrice: 28, unit: 'kg' },
  ],
  'raw-polysulfide': [
    { id: 'spu-52', code: 'spu-52', name: '聚硫胶A组', defaultUnitPrice: 18, unit: 'kg' },
    { id: 'spu-53', code: 'spu-53', name: '聚硫胶B组', defaultUnitPrice: 15, unit: 'kg' },
  ],
  'raw-silicone': [
    { id: 'spu-54', code: 'spu-54', name: '结构胶', defaultUnitPrice: 35, unit: '支' },
    { id: 'spu-55', code: 'spu-55', name: '耐候胶', defaultUnitPrice: 30, unit: '支' },
  ],
  'raw-molecular': [{ id: 'spu-56', code: 'spu-56', name: '3A分子筛', defaultUnitPrice: 8, unit: 'kg' }],
  'raw-argon': [{ id: 'spu-57', code: 'spu-57', name: '高纯氩气', defaultUnitPrice: 50, unit: '瓶' }],
  // 夹层材料
  'raw-laminate-pvb': [
    { id: 'spu-60', code: 'spu-60', name: '0.38PVB', defaultUnitPrice: 25, unit: 'm²' },
    { id: 'spu-61', code: 'spu-61', name: '0.76PVB', defaultUnitPrice: 35, unit: 'm²' },
    { id: 'spu-62', code: 'spu-62', name: '1.14PVB', defaultUnitPrice: 48, unit: 'm²' },
    { id: 'spu-63', code: 'spu-63', name: '1.52PVB', defaultUnitPrice: 60, unit: 'm²' },
  ],
  'raw-laminate-sgp': [
    { id: 'spu-64', code: 'spu-64', name: '0.89SGP', defaultUnitPrice: 120, unit: 'm²' },
    { id: 'spu-65', code: 'spu-65', name: '1.52SGP', defaultUnitPrice: 180, unit: 'm²' },
  ],
  'raw-laminate-eva': [
    { id: 'spu-66', code: 'spu-66', name: '0.38EVA', defaultUnitPrice: 20, unit: 'm²' },
    { id: 'spu-67', code: 'spu-67', name: '0.76EVA', defaultUnitPrice: 30, unit: 'm²' },
  ],
  // 通用耗材
  'raw-consumable-tape': [{ id: 'spu-70', code: 'spu-70', name: '封边胶带20mm', defaultUnitPrice: 5, unit: '卷' }],
  'raw-consumable-powder': [
    { id: 'spu-71', code: 'spu-71', name: '玻璃粉200目', defaultUnitPrice: 12, unit: 'kg' },
  ],
  // 包装
  'pkg-wood': [
    { id: 'spu-80', code: 'spu-80', name: '标准木架', defaultUnitPrice: 80, unit: '个' },
    { id: 'spu-81', code: 'spu-81', name: '加强木架', defaultUnitPrice: 120, unit: '个' },
  ],
  'pkg-paper': [{ id: 'spu-82', code: 'spu-82', name: '纸垫A4', defaultUnitPrice: 0.5, unit: '张' }],
  'pkg-film': [{ id: 'spu-83', code: 'spu-83', name: 'PE保护膜', defaultUnitPrice: 3, unit: 'm²' }],
  // 设备
  'equip-blade': [{ id: 'spu-90', code: 'spu-90', name: '标准刀轮', defaultUnitPrice: 200, unit: '个' }],
  'equip-wheel': [{ id: 'spu-91', code: 'spu-91', name: '金刚石磨轮', defaultUnitPrice: 350, unit: '个' }],
  // 五金
  'hw-hinge': [{ id: 'spu-100', code: 'spu-100', name: '不锈钢合页', defaultUnitPrice: 15, unit: '个' }],
  'hw-lock': [{ id: 'spu-101', code: 'spu-101', name: '月牙锁', defaultUnitPrice: 8, unit: '个' }],
  'hw-handle': [{ id: 'spu-102', code: 'spu-102', name: '铝合金拉手', defaultUnitPrice: 12, unit: '个' }],
};

// 物料分类 → 加工工艺分组映射（模拟 MDM routingTemplate → craftGroups）
// 不同物料分类对应不同的可选工序组合，每个工序可带工序参数
export const MOCK_CRAFT_GROUPS_BY_CATEGORY: Record<string, ProcessGroup[]> = {
  // ===== 成品 - 中空玻璃 =====
  'f-hollow-double': [
    {
      groupKey: 'cutting',
      groupName: '切割',
      selectionMode: 'single',
      items: [
        {
          id: 'op-cut-1',
          stepId: 'step_10',
          name: '直线切割',
          unitPrice: 5,
          operationCode: 'CUT_LINE',
          sortOrder: 10,
          params: [
            {
              paramCode: 'cut_precision',
              paramName: '切割精度',
              paramType: 'select',
              paramOptions: '±0.5mm,±1.0mm,±1.5mm',
              defaultValue: '±1.0mm',
              required: true,
            },
          ],
        },
        {
          id: 'op-cut-2',
          stepId: 'step_11',
          name: '异形切割',
          unitPrice: 15,
          operationCode: 'CUT_SHAPE',
          sortOrder: 11,
          params: [
            {
              paramCode: 'cut_precision',
              paramName: '切割精度',
              paramType: 'select',
              paramOptions: '±0.5mm,±1.0mm',
              defaultValue: '±0.5mm',
              required: true,
            },
            {
              paramCode: 'shape_type',
              paramName: '形状类型',
              paramType: 'select',
              paramOptions: '圆形,椭圆,多边形,弧形',
              defaultValue: null,
              required: true,
            },
          ],
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'edging',
      groupName: '磨边',
      selectionMode: 'multiple',
      items: [
        {
          id: 'op-edge-1',
          stepId: 'step_20',
          name: '精磨边',
          unitPrice: 8,
          operationCode: 'EDGE_FINE',
          sortOrder: 20,
          params: [
            {
              paramCode: 'edge_width',
              paramName: '磨边宽度',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '2',
              required: true,
              minValue: 1,
              maxValue: 10,
            },
            {
              paramCode: 'edge_profile',
              paramName: '边型',
              paramType: 'select',
              paramOptions: '平边,圆边,斜边,鸭嘴边',
              defaultValue: '平边',
              required: true,
            },
          ],
        },
        {
          id: 'op-edge-2',
          stepId: 'step_21',
          name: '粗磨边',
          unitPrice: 5,
          operationCode: 'EDGE_ROUGH',
          sortOrder: 21,
          params: [
            {
              paramCode: 'edge_profile',
              paramName: '边型',
              paramType: 'select',
              paramOptions: '平边,圆边',
              defaultValue: '平边',
              required: true,
            },
          ],
        },
        {
          id: 'op-edge-3',
          stepId: 'step_22',
          name: '倒安全角',
          unitPrice: 3,
          operationCode: 'EDGE_CHAMFER',
          sortOrder: 22,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'tempering',
      groupName: '钢化',
      selectionMode: 'single',
      items: [
        {
          id: 'op-temp-1',
          stepId: 'step_30',
          name: '全钢化',
          unitPrice: 15,
          operationCode: 'TEMPER_FULL',
          sortOrder: 30,
          params: [
            {
              paramCode: 'temp_grade',
              paramName: '钢化等级',
              paramType: 'select',
              paramOptions: 'A级,B级',
              defaultValue: 'A级',
              required: true,
            },
            {
              paramCode: 'temp_stress',
              paramName: '表面应力(MPa)',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '95',
              required: false,
              minValue: 69,
              maxValue: 130,
            },
          ],
        },
        {
          id: 'op-temp-2',
          stepId: 'step_31',
          name: '半钢化',
          unitPrice: 12,
          operationCode: 'TEMPER_HEAT',
          sortOrder: 31,
          params: [
            {
              paramCode: 'temp_stress',
              paramName: '表面应力(MPa)',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '50',
              required: false,
              minValue: 24,
              maxValue: 69,
            },
          ],
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'washing',
      groupName: '清洗',
      selectionMode: 'single',
      items: [
        {
          id: 'op-wash-1',
          stepId: 'step_40',
          name: '自动清洗',
          unitPrice: 2,
          operationCode: 'WASH_AUTO',
          sortOrder: 40,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'insulating',
      groupName: '中空合片',
      selectionMode: 'single',
      items: [
        {
          id: 'op-ins-1',
          stepId: 'step_50',
          name: '标准中空合片',
          unitPrice: 10,
          operationCode: 'INS_STD',
          sortOrder: 50,
          params: [
            {
              paramCode: 'gas_fill',
              paramName: '充气类型',
              paramType: 'select',
              paramOptions: '空气,氩气,氪气',
              defaultValue: '空气',
              required: true,
            },
            {
              paramCode: 'gas_ratio',
              paramName: '充气浓度(%)',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '90',
              required: false,
              minValue: 80,
              maxValue: 99,
            },
            {
              paramCode: 'seal_type',
              paramName: '密封方式',
              paramType: 'select',
              paramOptions: '聚硫胶,结构胶,丁基胶+聚硫胶',
              defaultValue: '丁基胶+聚硫胶',
              required: true,
            },
          ],
        },
      ],
      isOptional: false,
    },
    {
      groupKey: 'drilling',
      groupName: '打孔',
      selectionMode: 'single',
      items: [
        {
          id: 'op-drill-1',
          stepId: 'step_60',
          name: '打孔',
          unitPrice: 20,
          operationCode: 'DRILL',
          sortOrder: 60,
          params: [
            {
              paramCode: 'hole_diameter',
              paramName: '孔径(mm)',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '10',
              required: true,
              minValue: 4,
              maxValue: 50,
            },
            {
              paramCode: 'hole_count',
              paramName: '孔数',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '1',
              required: true,
              minValue: 1,
              maxValue: 20,
            },
            {
              paramCode: 'hole_position',
              paramName: '孔位说明',
              paramType: 'text',
              paramOptions: null,
              defaultValue: null,
              required: false,
            },
          ],
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'notching',
      groupName: '开缺',
      selectionMode: 'single',
      items: [
        {
          id: 'op-notch-1',
          stepId: 'step_70',
          name: '开缺口',
          unitPrice: 18,
          operationCode: 'NOTCH',
          sortOrder: 70,
          params: [
            {
              paramCode: 'notch_count',
              paramName: '缺口数',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '1',
              required: true,
              minValue: 1,
              maxValue: 8,
            },
            {
              paramCode: 'notch_spec',
              paramName: '缺口规格说明',
              paramType: 'text',
              paramOptions: null,
              defaultValue: null,
              required: false,
            },
          ],
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'screen_print',
      groupName: '丝印',
      selectionMode: 'single',
      items: [
        {
          id: 'op-print-1',
          stepId: 'step_80',
          name: '单色丝印',
          unitPrice: 12,
          operationCode: 'PRINT_MONO',
          sortOrder: 80,
          params: [
            {
              paramCode: 'print_color',
              paramName: '颜色',
              paramType: 'select',
              paramOptions: '黑色,白色,灰色,蓝色,绿色',
              defaultValue: '黑色',
              required: true,
            },
            {
              paramCode: 'print_area',
              paramName: '丝印面积比(%)',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '30',
              required: false,
              minValue: 5,
              maxValue: 100,
            },
          ],
        },
        {
          id: 'op-print-2',
          stepId: 'step_81',
          name: '多色丝印',
          unitPrice: 25,
          operationCode: 'PRINT_MULTI',
          sortOrder: 81,
          params: [
            {
              paramCode: 'print_colors',
              paramName: '颜色数',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '2',
              required: true,
              minValue: 2,
              maxValue: 6,
            },
            {
              paramCode: 'print_area',
              paramName: '丝印面积比(%)',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '30',
              required: false,
              minValue: 5,
              maxValue: 100,
            },
          ],
        },
      ],
      isOptional: true,
    },
  ],

  // ===== 成品 - 三层中空 =====
  'f-hollow-triple': [
    {
      groupKey: 'cutting',
      groupName: '切割',
      selectionMode: 'single',
      items: [
        {
          id: 'op-cut-1',
          stepId: 'step_10',
          name: '直线切割',
          unitPrice: 5,
          operationCode: 'CUT_LINE',
          sortOrder: 10,
          params: [
            {
              paramCode: 'cut_precision',
              paramName: '切割精度',
              paramType: 'select',
              paramOptions: '±0.5mm,±1.0mm,±1.5mm',
              defaultValue: '±1.0mm',
              required: true,
            },
          ],
        },
        {
          id: 'op-cut-2',
          stepId: 'step_11',
          name: '异形切割',
          unitPrice: 15,
          operationCode: 'CUT_SHAPE',
          sortOrder: 11,
          params: [
            {
              paramCode: 'cut_precision',
              paramName: '切割精度',
              paramType: 'select',
              paramOptions: '±0.5mm,±1.0mm',
              defaultValue: '±0.5mm',
              required: true,
            },
            {
              paramCode: 'shape_type',
              paramName: '形状类型',
              paramType: 'select',
              paramOptions: '圆形,椭圆,多边形,弧形',
              defaultValue: null,
              required: true,
            },
          ],
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'edging',
      groupName: '磨边',
      selectionMode: 'multiple',
      items: [
        {
          id: 'op-edge-1',
          stepId: 'step_20',
          name: '精磨边',
          unitPrice: 8,
          operationCode: 'EDGE_FINE',
          sortOrder: 20,
          params: [
            {
              paramCode: 'edge_width',
              paramName: '磨边宽度',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '2',
              required: true,
              minValue: 1,
              maxValue: 10,
            },
            {
              paramCode: 'edge_profile',
              paramName: '边型',
              paramType: 'select',
              paramOptions: '平边,圆边,斜边,鸭嘴边',
              defaultValue: '平边',
              required: true,
            },
          ],
        },
        {
          id: 'op-edge-2',
          stepId: 'step_21',
          name: '粗磨边',
          unitPrice: 5,
          operationCode: 'EDGE_ROUGH',
          sortOrder: 21,
          params: [
            {
              paramCode: 'edge_profile',
              paramName: '边型',
              paramType: 'select',
              paramOptions: '平边,圆边',
              defaultValue: '平边',
              required: true,
            },
          ],
        },
        {
          id: 'op-edge-3',
          stepId: 'step_22',
          name: '倒安全角',
          unitPrice: 3,
          operationCode: 'EDGE_CHAMFER',
          sortOrder: 22,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'tempering',
      groupName: '钢化',
      selectionMode: 'single',
      items: [
        {
          id: 'op-temp-1',
          stepId: 'step_30',
          name: '全钢化',
          unitPrice: 15,
          operationCode: 'TEMPER_FULL',
          sortOrder: 30,
          params: [
            {
              paramCode: 'temp_grade',
              paramName: '钢化等级',
              paramType: 'select',
              paramOptions: 'A级,B级',
              defaultValue: 'A级',
              required: true,
            },
          ],
        },
        {
          id: 'op-temp-2',
          stepId: 'step_31',
          name: '半钢化',
          unitPrice: 12,
          operationCode: 'TEMPER_HEAT',
          sortOrder: 31,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'washing',
      groupName: '清洗',
      selectionMode: 'single',
      items: [
        {
          id: 'op-wash-1',
          stepId: 'step_40',
          name: '自动清洗',
          unitPrice: 2,
          operationCode: 'WASH_AUTO',
          sortOrder: 40,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'insulating',
      groupName: '中空合片',
      selectionMode: 'single',
      items: [
        {
          id: 'op-ins-1',
          stepId: 'step_50',
          name: '标准中空合片',
          unitPrice: 10,
          operationCode: 'INS_STD',
          sortOrder: 50,
          params: [
            {
              paramCode: 'gas_fill',
              paramName: '充气类型',
              paramType: 'select',
              paramOptions: '空气,氩气,氪气',
              defaultValue: '空气',
              required: true,
            },
            {
              paramCode: 'seal_type',
              paramName: '密封方式',
              paramType: 'select',
              paramOptions: '聚硫胶,结构胶,丁基胶+聚硫胶',
              defaultValue: '丁基胶+聚硫胶',
              required: true,
            },
          ],
        },
      ],
      isOptional: false,
    },
    {
      groupKey: 'drilling',
      groupName: '打孔',
      selectionMode: 'single',
      items: [
        {
          id: 'op-drill-1',
          stepId: 'step_60',
          name: '打孔',
          unitPrice: 20,
          operationCode: 'DRILL',
          sortOrder: 60,
          params: [
            {
              paramCode: 'hole_diameter',
              paramName: '孔径(mm)',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '10',
              required: true,
              minValue: 4,
              maxValue: 50,
            },
            {
              paramCode: 'hole_count',
              paramName: '孔数',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '1',
              required: true,
              minValue: 1,
              maxValue: 20,
            },
          ],
        },
      ],
      isOptional: true,
    },
  ],

  // ===== 成品 - 夹层玻璃 =====
  'f-laminate-double': [
    {
      groupKey: 'cutting',
      groupName: '切割',
      selectionMode: 'single',
      items: [
        {
          id: 'op-cut-1',
          stepId: 'step_10',
          name: '直线切割',
          unitPrice: 5,
          operationCode: 'CUT_LINE',
          sortOrder: 10,
          params: [
            {
              paramCode: 'cut_precision',
              paramName: '切割精度',
              paramType: 'select',
              paramOptions: '±0.5mm,±1.0mm,±1.5mm',
              defaultValue: '±1.0mm',
              required: true,
            },
          ],
        },
        {
          id: 'op-cut-2',
          stepId: 'step_11',
          name: '异形切割',
          unitPrice: 15,
          operationCode: 'CUT_SHAPE',
          sortOrder: 11,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'edging',
      groupName: '磨边',
      selectionMode: 'multiple',
      items: [
        {
          id: 'op-edge-1',
          stepId: 'step_20',
          name: '精磨边',
          unitPrice: 8,
          operationCode: 'EDGE_FINE',
          sortOrder: 20,
          params: [
            {
              paramCode: 'edge_width',
              paramName: '磨边宽度',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '2',
              required: true,
              minValue: 1,
              maxValue: 10,
            },
            {
              paramCode: 'edge_profile',
              paramName: '边型',
              paramType: 'select',
              paramOptions: '平边,圆边,斜边,鸭嘴边',
              defaultValue: '平边',
              required: true,
            },
          ],
        },
        {
          id: 'op-edge-2',
          stepId: 'step_21',
          name: '粗磨边',
          unitPrice: 5,
          operationCode: 'EDGE_ROUGH',
          sortOrder: 21,
        },
        {
          id: 'op-edge-3',
          stepId: 'step_22',
          name: '倒安全角',
          unitPrice: 3,
          operationCode: 'EDGE_CHAMFER',
          sortOrder: 22,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'tempering',
      groupName: '钢化',
      selectionMode: 'single',
      items: [
        {
          id: 'op-temp-1',
          stepId: 'step_30',
          name: '全钢化',
          unitPrice: 15,
          operationCode: 'TEMPER_FULL',
          sortOrder: 30,
          params: [
            {
              paramCode: 'temp_grade',
              paramName: '钢化等级',
              paramType: 'select',
              paramOptions: 'A级,B级',
              defaultValue: 'A级',
              required: true,
            },
          ],
        },
        {
          id: 'op-temp-2',
          stepId: 'step_31',
          name: '半钢化',
          unitPrice: 12,
          operationCode: 'TEMPER_HEAT',
          sortOrder: 31,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'laminating',
      groupName: '夹胶合片',
      selectionMode: 'single',
      items: [
        {
          id: 'op-lam-1',
          stepId: 'step_45',
          name: '高压釜夹胶',
          unitPrice: 18,
          operationCode: 'LAM_AUTOCLAVE',
          sortOrder: 45,
          params: [
            {
              paramCode: 'film_type',
              paramName: '胶片类型',
              paramType: 'select',
              paramOptions: 'PVB,SGP,EVA',
              defaultValue: 'PVB',
              required: true,
            },
            {
              paramCode: 'film_thickness',
              paramName: '胶片厚度(mm)',
              paramType: 'select',
              paramOptions: '0.38,0.76,1.14,1.52,2.28',
              defaultValue: '0.76',
              required: true,
            },
            {
              paramCode: 'film_color',
              paramName: '胶片颜色',
              paramType: 'select',
              paramOptions: '透明,乳白,灰色,蓝色,绿色',
              defaultValue: '透明',
              required: false,
            },
          ],
        },
        {
          id: 'op-lam-2',
          stepId: 'step_46',
          name: '真空袋夹胶',
          unitPrice: 15,
          operationCode: 'LAM_VACUUM',
          sortOrder: 46,
          params: [
            {
              paramCode: 'film_type',
              paramName: '胶片类型',
              paramType: 'select',
              paramOptions: 'EVA,PVB',
              defaultValue: 'EVA',
              required: true,
            },
            {
              paramCode: 'film_thickness',
              paramName: '胶片厚度(mm)',
              paramType: 'select',
              paramOptions: '0.38,0.76,1.14',
              defaultValue: '0.76',
              required: true,
            },
          ],
        },
      ],
      isOptional: false,
    },
    {
      groupKey: 'washing',
      groupName: '清洗',
      items: [
        {
          id: 'op-wash-1',
          stepId: 'step_40',
          name: '自动清洗',
          unitPrice: 2,
          operationCode: 'WASH_AUTO',
          sortOrder: 40,
        },
      ],
      isOptional: true,
    },
  ],

  // ===== 成品 - 三层夹胶 =====
  'f-laminate-triple': [
    {
      groupKey: 'cutting',
      groupName: '切割',
      items: [
        {
          id: 'op-cut-1',
          stepId: 'step_10',
          name: '直线切割',
          unitPrice: 5,
          operationCode: 'CUT_LINE',
          sortOrder: 10,
        },
        {
          id: 'op-cut-2',
          stepId: 'step_11',
          name: '异形切割',
          unitPrice: 15,
          operationCode: 'CUT_SHAPE',
          sortOrder: 11,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'edging',
      groupName: '磨边',
      items: [
        {
          id: 'op-edge-1',
          stepId: 'step_20',
          name: '精磨边',
          unitPrice: 8,
          operationCode: 'EDGE_FINE',
          sortOrder: 20,
        },
        {
          id: 'op-edge-2',
          stepId: 'step_21',
          name: '粗磨边',
          unitPrice: 5,
          operationCode: 'EDGE_ROUGH',
          sortOrder: 21,
        },
        {
          id: 'op-edge-3',
          stepId: 'step_22',
          name: '倒安全角',
          unitPrice: 3,
          operationCode: 'EDGE_CHAMFER',
          sortOrder: 22,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'tempering',
      groupName: '钢化',
      items: [
        {
          id: 'op-temp-1',
          stepId: 'step_30',
          name: '全钢化',
          unitPrice: 15,
          operationCode: 'TEMPER_FULL',
          sortOrder: 30,
        },
        {
          id: 'op-temp-2',
          stepId: 'step_31',
          name: '半钢化',
          unitPrice: 12,
          operationCode: 'TEMPER_HEAT',
          sortOrder: 31,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'laminating',
      groupName: '夹胶合片',
      items: [
        {
          id: 'op-lam-1',
          stepId: 'step_45',
          name: '高压釜夹胶',
          unitPrice: 18,
          operationCode: 'LAM_AUTOCLAVE',
          sortOrder: 45,
          params: [
            {
              paramCode: 'film_type',
              paramName: '胶片类型',
              paramType: 'select',
              paramOptions: 'PVB,SGP,EVA',
              defaultValue: 'PVB',
              required: true,
            },
            {
              paramCode: 'film_thickness',
              paramName: '胶片厚度(mm)',
              paramType: 'select',
              paramOptions: '0.38,0.76,1.14,1.52,2.28',
              defaultValue: '0.76',
              required: true,
            },
          ],
        },
      ],
      isOptional: false,
    },
    {
      groupKey: 'washing',
      groupName: '清洗',
      items: [
        {
          id: 'op-wash-1',
          stepId: 'step_40',
          name: '自动清洗',
          unitPrice: 2,
          operationCode: 'WASH_AUTO',
          sortOrder: 40,
        },
      ],
      isOptional: true,
    },
  ],

  // ===== 成品 - 钢化玻璃 =====
  'f-tempered-single': [
    {
      groupKey: 'cutting',
      groupName: '切割',
      items: [
        {
          id: 'op-cut-1',
          stepId: 'step_10',
          name: '直线切割',
          unitPrice: 5,
          operationCode: 'CUT_LINE',
          sortOrder: 10,
          params: [
            {
              paramCode: 'cut_precision',
              paramName: '切割精度',
              paramType: 'select',
              paramOptions: '±0.5mm,±1.0mm,±1.5mm',
              defaultValue: '±1.0mm',
              required: true,
            },
          ],
        },
        {
          id: 'op-cut-2',
          stepId: 'step_11',
          name: '异形切割',
          unitPrice: 15,
          operationCode: 'CUT_SHAPE',
          sortOrder: 11,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'edging',
      groupName: '磨边',
      items: [
        {
          id: 'op-edge-1',
          stepId: 'step_20',
          name: '精磨边',
          unitPrice: 8,
          operationCode: 'EDGE_FINE',
          sortOrder: 20,
          params: [
            {
              paramCode: 'edge_width',
              paramName: '磨边宽度',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '2',
              required: true,
              minValue: 1,
              maxValue: 10,
            },
            {
              paramCode: 'edge_profile',
              paramName: '边型',
              paramType: 'select',
              paramOptions: '平边,圆边,斜边,鸭嘴边',
              defaultValue: '平边',
              required: true,
            },
          ],
        },
        {
          id: 'op-edge-2',
          stepId: 'step_21',
          name: '粗磨边',
          unitPrice: 5,
          operationCode: 'EDGE_ROUGH',
          sortOrder: 21,
        },
        {
          id: 'op-edge-3',
          stepId: 'step_22',
          name: '倒安全角',
          unitPrice: 3,
          operationCode: 'EDGE_CHAMFER',
          sortOrder: 22,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'tempering',
      groupName: '钢化',
      items: [
        {
          id: 'op-temp-1',
          stepId: 'step_30',
          name: '全钢化',
          unitPrice: 15,
          operationCode: 'TEMPER_FULL',
          sortOrder: 30,
          params: [
            {
              paramCode: 'temp_grade',
              paramName: '钢化等级',
              paramType: 'select',
              paramOptions: 'A级,B级',
              defaultValue: 'A级',
              required: true,
            },
            {
              paramCode: 'temp_stress',
              paramName: '表面应力(MPa)',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '95',
              required: false,
              minValue: 69,
              maxValue: 130,
            },
          ],
        },
      ],
      isOptional: false,
    },
    {
      groupKey: 'washing',
      groupName: '清洗',
      items: [
        {
          id: 'op-wash-1',
          stepId: 'step_40',
          name: '自动清洗',
          unitPrice: 2,
          operationCode: 'WASH_AUTO',
          sortOrder: 40,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'drilling',
      groupName: '打孔',
      items: [
        {
          id: 'op-drill-1',
          stepId: 'step_60',
          name: '打孔',
          unitPrice: 20,
          operationCode: 'DRILL',
          sortOrder: 60,
          params: [
            {
              paramCode: 'hole_diameter',
              paramName: '孔径(mm)',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '10',
              required: true,
              minValue: 4,
              maxValue: 50,
            },
            {
              paramCode: 'hole_count',
              paramName: '孔数',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '1',
              required: true,
              minValue: 1,
              maxValue: 20,
            },
            {
              paramCode: 'hole_position',
              paramName: '孔位说明',
              paramType: 'text',
              paramOptions: null,
              defaultValue: null,
              required: false,
            },
          ],
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'screen_print',
      groupName: '丝印',
      items: [
        {
          id: 'op-print-1',
          stepId: 'step_80',
          name: '单色丝印',
          unitPrice: 12,
          operationCode: 'PRINT_MONO',
          sortOrder: 80,
          params: [
            {
              paramCode: 'print_color',
              paramName: '颜色',
              paramType: 'select',
              paramOptions: '黑色,白色,灰色,蓝色,绿色',
              defaultValue: '黑色',
              required: true,
            },
          ],
        },
        {
          id: 'op-print-2',
          stepId: 'step_81',
          name: '多色丝印',
          unitPrice: 25,
          operationCode: 'PRINT_MULTI',
          sortOrder: 81,
        },
      ],
      isOptional: true,
    },
  ],

  // ===== 成品 - 双钢化 =====
  'f-tempered-double': [
    {
      groupKey: 'cutting',
      groupName: '切割',
      items: [
        {
          id: 'op-cut-1',
          stepId: 'step_10',
          name: '直线切割',
          unitPrice: 5,
          operationCode: 'CUT_LINE',
          sortOrder: 10,
        },
        {
          id: 'op-cut-2',
          stepId: 'step_11',
          name: '异形切割',
          unitPrice: 15,
          operationCode: 'CUT_SHAPE',
          sortOrder: 11,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'edging',
      groupName: '磨边',
      items: [
        {
          id: 'op-edge-1',
          stepId: 'step_20',
          name: '精磨边',
          unitPrice: 8,
          operationCode: 'EDGE_FINE',
          sortOrder: 20,
        },
        {
          id: 'op-edge-2',
          stepId: 'step_21',
          name: '粗磨边',
          unitPrice: 5,
          operationCode: 'EDGE_ROUGH',
          sortOrder: 21,
        },
        {
          id: 'op-edge-3',
          stepId: 'step_22',
          name: '倒安全角',
          unitPrice: 3,
          operationCode: 'EDGE_CHAMFER',
          sortOrder: 22,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'tempering',
      groupName: '钢化',
      items: [
        {
          id: 'op-temp-1',
          stepId: 'step_30',
          name: '全钢化',
          unitPrice: 15,
          operationCode: 'TEMPER_FULL',
          sortOrder: 30,
          params: [
            {
              paramCode: 'temp_grade',
              paramName: '钢化等级',
              paramType: 'select',
              paramOptions: 'A级,B级',
              defaultValue: 'A级',
              required: true,
            },
          ],
        },
      ],
      isOptional: false,
    },
    {
      groupKey: 'washing',
      groupName: '清洗',
      items: [
        {
          id: 'op-wash-1',
          stepId: 'step_40',
          name: '自动清洗',
          unitPrice: 2,
          operationCode: 'WASH_AUTO',
          sortOrder: 40,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'hsg',
      groupName: '均质',
      items: [
        {
          id: 'op-hsg-1',
          stepId: 'step_55',
          name: 'HST均质',
          unitPrice: 8,
          operationCode: 'HSG_TEST',
          sortOrder: 55,
          params: [
            {
              paramCode: 'hst_standard',
              paramName: '均质标准',
              paramType: 'select',
              paramOptions: 'EN14179,GB15763.4',
              defaultValue: 'EN14179',
              required: true,
            },
          ],
        },
      ],
      isOptional: true,
    },
  ],

  // ===== 成品 - 普通加工 =====
  'f-plain-single': [
    {
      groupKey: 'cutting',
      groupName: '切割',
      items: [
        {
          id: 'op-cut-1',
          stepId: 'step_10',
          name: '直线切割',
          unitPrice: 5,
          operationCode: 'CUT_LINE',
          sortOrder: 10,
        },
        {
          id: 'op-cut-2',
          stepId: 'step_11',
          name: '异形切割',
          unitPrice: 15,
          operationCode: 'CUT_SHAPE',
          sortOrder: 11,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'edging',
      groupName: '磨边',
      items: [
        {
          id: 'op-edge-1',
          stepId: 'step_20',
          name: '精磨边',
          unitPrice: 8,
          operationCode: 'EDGE_FINE',
          sortOrder: 20,
        },
        {
          id: 'op-edge-2',
          stepId: 'step_21',
          name: '粗磨边',
          unitPrice: 5,
          operationCode: 'EDGE_ROUGH',
          sortOrder: 21,
        },
        {
          id: 'op-edge-3',
          stepId: 'step_22',
          name: '倒安全角',
          unitPrice: 3,
          operationCode: 'EDGE_CHAMFER',
          sortOrder: 22,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'washing',
      groupName: '清洗',
      items: [
        {
          id: 'op-wash-1',
          stepId: 'step_40',
          name: '自动清洗',
          unitPrice: 2,
          operationCode: 'WASH_AUTO',
          sortOrder: 40,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'drilling',
      groupName: '打孔',
      items: [
        {
          id: 'op-drill-1',
          stepId: 'step_60',
          name: '打孔',
          unitPrice: 20,
          operationCode: 'DRILL',
          sortOrder: 60,
          params: [
            {
              paramCode: 'hole_diameter',
              paramName: '孔径(mm)',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '10',
              required: true,
              minValue: 4,
              maxValue: 50,
            },
            {
              paramCode: 'hole_count',
              paramName: '孔数',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '1',
              required: true,
              minValue: 1,
              maxValue: 20,
            },
          ],
        },
      ],
      isOptional: true,
    },
  ],

  // ===== 成品 - 镀膜 =====
  'f-coated-single': [
    {
      groupKey: 'cutting',
      groupName: '切割',
      items: [
        {
          id: 'op-cut-1',
          stepId: 'step_10',
          name: '直线切割',
          unitPrice: 5,
          operationCode: 'CUT_LINE',
          sortOrder: 10,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'edging',
      groupName: '磨边',
      items: [
        {
          id: 'op-edge-1',
          stepId: 'step_20',
          name: '精磨边',
          unitPrice: 8,
          operationCode: 'EDGE_FINE',
          sortOrder: 20,
        },
        {
          id: 'op-edge-2',
          stepId: 'step_21',
          name: '粗磨边',
          unitPrice: 5,
          operationCode: 'EDGE_ROUGH',
          sortOrder: 21,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'coating',
      groupName: '镀膜',
      items: [
        {
          id: 'op-coat-1',
          stepId: 'step_35',
          name: '在线镀膜',
          unitPrice: 20,
          operationCode: 'COAT_ONLINE',
          sortOrder: 35,
          params: [
            {
              paramCode: 'coat_type',
              paramName: '镀膜类型',
              paramType: 'select',
              paramOptions: '单银Low-E,双银Low-E,三银Low-E,热反射',
              defaultValue: '单银Low-E',
              required: true,
            },
            {
              paramCode: 'coat_surface',
              paramName: '镀膜面',
              paramType: 'select',
              paramOptions: '#2面,#3面',
              defaultValue: '#2面',
              required: true,
            },
          ],
        },
        {
          id: 'op-coat-2',
          stepId: 'step_36',
          name: '离线镀膜',
          unitPrice: 30,
          operationCode: 'COAT_OFFLINE',
          sortOrder: 36,
          params: [
            {
              paramCode: 'coat_type',
              paramName: '镀膜类型',
              paramType: 'select',
              paramOptions: '单银Low-E,双银Low-E,三银Low-E',
              defaultValue: '双银Low-E',
              required: true,
            },
            {
              paramCode: 'coat_surface',
              paramName: '镀膜面',
              paramType: 'select',
              paramOptions: '#2面,#3面',
              defaultValue: '#2面',
              required: true,
            },
          ],
        },
      ],
      isOptional: false,
    },
    {
      groupKey: 'tempering',
      groupName: '钢化',
      items: [
        {
          id: 'op-temp-1',
          stepId: 'step_30',
          name: '全钢化',
          unitPrice: 15,
          operationCode: 'TEMPER_FULL',
          sortOrder: 30,
        },
        {
          id: 'op-temp-2',
          stepId: 'step_31',
          name: '半钢化',
          unitPrice: 12,
          operationCode: 'TEMPER_HEAT',
          sortOrder: 31,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'washing',
      groupName: '清洗',
      items: [
        {
          id: 'op-wash-1',
          stepId: 'step_40',
          name: '自动清洗',
          unitPrice: 2,
          operationCode: 'WASH_AUTO',
          sortOrder: 40,
        },
      ],
      isOptional: true,
    },
  ],

  // ===== 成品 - 夹胶中空 =====
  'f-combo-laminate-hollow': [
    {
      groupKey: 'cutting',
      groupName: '切割',
      items: [
        {
          id: 'op-cut-1',
          stepId: 'step_10',
          name: '直线切割',
          unitPrice: 5,
          operationCode: 'CUT_LINE',
          sortOrder: 10,
        },
        {
          id: 'op-cut-2',
          stepId: 'step_11',
          name: '异形切割',
          unitPrice: 15,
          operationCode: 'CUT_SHAPE',
          sortOrder: 11,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'edging',
      groupName: '磨边',
      items: [
        {
          id: 'op-edge-1',
          stepId: 'step_20',
          name: '精磨边',
          unitPrice: 8,
          operationCode: 'EDGE_FINE',
          sortOrder: 20,
        },
        {
          id: 'op-edge-2',
          stepId: 'step_21',
          name: '粗磨边',
          unitPrice: 5,
          operationCode: 'EDGE_ROUGH',
          sortOrder: 21,
        },
        {
          id: 'op-edge-3',
          stepId: 'step_22',
          name: '倒安全角',
          unitPrice: 3,
          operationCode: 'EDGE_CHAMFER',
          sortOrder: 22,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'tempering',
      groupName: '钢化',
      items: [
        {
          id: 'op-temp-1',
          stepId: 'step_30',
          name: '全钢化',
          unitPrice: 15,
          operationCode: 'TEMPER_FULL',
          sortOrder: 30,
        },
        {
          id: 'op-temp-2',
          stepId: 'step_31',
          name: '半钢化',
          unitPrice: 12,
          operationCode: 'TEMPER_HEAT',
          sortOrder: 31,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'laminating',
      groupName: '夹胶合片',
      items: [
        {
          id: 'op-lam-1',
          stepId: 'step_45',
          name: '高压釜夹胶',
          unitPrice: 18,
          operationCode: 'LAM_AUTOCLAVE',
          sortOrder: 45,
          params: [
            {
              paramCode: 'film_type',
              paramName: '胶片类型',
              paramType: 'select',
              paramOptions: 'PVB,SGP,EVA',
              defaultValue: 'PVB',
              required: true,
            },
            {
              paramCode: 'film_thickness',
              paramName: '胶片厚度(mm)',
              paramType: 'select',
              paramOptions: '0.38,0.76,1.14,1.52',
              defaultValue: '0.76',
              required: true,
            },
          ],
        },
      ],
      isOptional: false,
    },
    {
      groupKey: 'insulating',
      groupName: '中空合片',
      items: [
        {
          id: 'op-ins-1',
          stepId: 'step_50',
          name: '标准中空合片',
          unitPrice: 10,
          operationCode: 'INS_STD',
          sortOrder: 50,
          params: [
            {
              paramCode: 'gas_fill',
              paramName: '充气类型',
              paramType: 'select',
              paramOptions: '空气,氩气',
              defaultValue: '空气',
              required: true,
            },
            {
              paramCode: 'seal_type',
              paramName: '密封方式',
              paramType: 'select',
              paramOptions: '聚硫胶,结构胶,丁基胶+聚硫胶',
              defaultValue: '丁基胶+聚硫胶',
              required: true,
            },
          ],
        },
      ],
      isOptional: false,
    },
    {
      groupKey: 'washing',
      groupName: '清洗',
      items: [
        {
          id: 'op-wash-1',
          stepId: 'step_40',
          name: '自动清洗',
          unitPrice: 2,
          operationCode: 'WASH_AUTO',
          sortOrder: 40,
        },
      ],
      isOptional: true,
    },
  ],

  // ===== 半成品 - 钢化玻璃 =====
  'semi-tempered': [
    {
      groupKey: 'cutting',
      groupName: '切割',
      items: [
        {
          id: 'op-cut-1',
          stepId: 'step_10',
          name: '直线切割',
          unitPrice: 5,
          operationCode: 'CUT_LINE',
          sortOrder: 10,
        },
        {
          id: 'op-cut-2',
          stepId: 'step_11',
          name: '异形切割',
          unitPrice: 15,
          operationCode: 'CUT_SHAPE',
          sortOrder: 11,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'edging',
      groupName: '磨边',
      items: [
        {
          id: 'op-edge-1',
          stepId: 'step_20',
          name: '精磨边',
          unitPrice: 8,
          operationCode: 'EDGE_FINE',
          sortOrder: 20,
        },
        {
          id: 'op-edge-2',
          stepId: 'step_21',
          name: '粗磨边',
          unitPrice: 5,
          operationCode: 'EDGE_ROUGH',
          sortOrder: 21,
        },
        {
          id: 'op-edge-3',
          stepId: 'step_22',
          name: '倒安全角',
          unitPrice: 3,
          operationCode: 'EDGE_CHAMFER',
          sortOrder: 22,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'tempering',
      groupName: '钢化',
      items: [
        {
          id: 'op-temp-1',
          stepId: 'step_30',
          name: '全钢化',
          unitPrice: 15,
          operationCode: 'TEMPER_FULL',
          sortOrder: 30,
          params: [
            {
              paramCode: 'temp_grade',
              paramName: '钢化等级',
              paramType: 'select',
              paramOptions: 'A级,B级',
              defaultValue: 'A级',
              required: true,
            },
            {
              paramCode: 'temp_stress',
              paramName: '表面应力(MPa)',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '95',
              required: false,
              minValue: 69,
              maxValue: 130,
            },
          ],
        },
      ],
      isOptional: false,
    },
    {
      groupKey: 'washing',
      groupName: '清洗',
      items: [
        {
          id: 'op-wash-1',
          stepId: 'step_40',
          name: '自动清洗',
          unitPrice: 2,
          operationCode: 'WASH_AUTO',
          sortOrder: 40,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'drilling',
      groupName: '打孔',
      items: [
        {
          id: 'op-drill-1',
          stepId: 'step_60',
          name: '打孔',
          unitPrice: 20,
          operationCode: 'DRILL',
          sortOrder: 60,
          params: [
            {
              paramCode: 'hole_diameter',
              paramName: '孔径(mm)',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '10',
              required: true,
              minValue: 4,
              maxValue: 50,
            },
            {
              paramCode: 'hole_count',
              paramName: '孔数',
              paramType: 'number',
              paramOptions: null,
              defaultValue: '1',
              required: true,
              minValue: 1,
              maxValue: 20,
            },
          ],
        },
      ],
      isOptional: true,
    },
  ],

  // ===== 半成品 - 磨砂玻璃 =====
  'semi-frosted': [
    {
      groupKey: 'cutting',
      groupName: '切割',
      items: [
        {
          id: 'op-cut-1',
          stepId: 'step_10',
          name: '直线切割',
          unitPrice: 5,
          operationCode: 'CUT_LINE',
          sortOrder: 10,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'edging',
      groupName: '磨边',
      items: [
        {
          id: 'op-edge-1',
          stepId: 'step_20',
          name: '精磨边',
          unitPrice: 8,
          operationCode: 'EDGE_FINE',
          sortOrder: 20,
        },
        {
          id: 'op-edge-2',
          stepId: 'step_21',
          name: '粗磨边',
          unitPrice: 5,
          operationCode: 'EDGE_ROUGH',
          sortOrder: 21,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'frosting',
      groupName: '磨砂',
      items: [
        {
          id: 'op-frost-1',
          stepId: 'step_35',
          name: '酸蚀磨砂',
          unitPrice: 18,
          operationCode: 'FROST_ACID',
          sortOrder: 35,
          params: [
            {
              paramCode: 'frost_grade',
              paramName: '磨砂粗细',
              paramType: 'select',
              paramOptions: '细砂,中砂,粗砂',
              defaultValue: '中砂',
              required: true,
            },
            {
              paramCode: 'frost_surface',
              paramName: '磨砂面',
              paramType: 'select',
              paramOptions: '单面,双面',
              defaultValue: '单面',
              required: true,
            },
          ],
        },
        {
          id: 'op-frost-2',
          stepId: 'step_36',
          name: '喷砂磨砂',
          unitPrice: 15,
          operationCode: 'FROST_SAND',
          sortOrder: 36,
          params: [
            {
              paramCode: 'frost_grade',
              paramName: '磨砂粗细',
              paramType: 'select',
              paramOptions: '细砂,中砂,粗砂',
              defaultValue: '中砂',
              required: true,
            },
          ],
        },
      ],
      isOptional: false,
    },
    {
      groupKey: 'tempering',
      groupName: '钢化',
      items: [
        {
          id: 'op-temp-1',
          stepId: 'step_30',
          name: '全钢化',
          unitPrice: 15,
          operationCode: 'TEMPER_FULL',
          sortOrder: 30,
        },
        {
          id: 'op-temp-2',
          stepId: 'step_31',
          name: '半钢化',
          unitPrice: 12,
          operationCode: 'TEMPER_HEAT',
          sortOrder: 31,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'washing',
      groupName: '清洗',
      items: [
        {
          id: 'op-wash-1',
          stepId: 'step_40',
          name: '自动清洗',
          unitPrice: 2,
          operationCode: 'WASH_AUTO',
          sortOrder: 40,
        },
      ],
      isOptional: true,
    },
  ],

  // ===== 半成品 - 镀膜玻璃 =====
  'semi-coated': [
    {
      groupKey: 'cutting',
      groupName: '切割',
      items: [
        {
          id: 'op-cut-1',
          stepId: 'step_10',
          name: '直线切割',
          unitPrice: 5,
          operationCode: 'CUT_LINE',
          sortOrder: 10,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'edging',
      groupName: '磨边',
      items: [
        {
          id: 'op-edge-1',
          stepId: 'step_20',
          name: '精磨边',
          unitPrice: 8,
          operationCode: 'EDGE_FINE',
          sortOrder: 20,
        },
        {
          id: 'op-edge-2',
          stepId: 'step_21',
          name: '粗磨边',
          unitPrice: 5,
          operationCode: 'EDGE_ROUGH',
          sortOrder: 21,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'coating',
      groupName: '镀膜',
      items: [
        {
          id: 'op-coat-1',
          stepId: 'step_35',
          name: '在线镀膜',
          unitPrice: 20,
          operationCode: 'COAT_ONLINE',
          sortOrder: 35,
          params: [
            {
              paramCode: 'coat_type',
              paramName: '镀膜类型',
              paramType: 'select',
              paramOptions: '单银Low-E,双银Low-E,三银Low-E,热反射',
              defaultValue: '单银Low-E',
              required: true,
            },
            {
              paramCode: 'coat_surface',
              paramName: '镀膜面',
              paramType: 'select',
              paramOptions: '#2面,#3面',
              defaultValue: '#2面',
              required: true,
            },
          ],
        },
        {
          id: 'op-coat-2',
          stepId: 'step_36',
          name: '离线镀膜',
          unitPrice: 30,
          operationCode: 'COAT_OFFLINE',
          sortOrder: 36,
          params: [
            {
              paramCode: 'coat_type',
              paramName: '镀膜类型',
              paramType: 'select',
              paramOptions: '单银Low-E,双银Low-E,三银Low-E',
              defaultValue: '双银Low-E',
              required: true,
            },
          ],
        },
      ],
      isOptional: false,
    },
    {
      groupKey: 'tempering',
      groupName: '钢化',
      items: [
        {
          id: 'op-temp-1',
          stepId: 'step_30',
          name: '全钢化',
          unitPrice: 15,
          operationCode: 'TEMPER_FULL',
          sortOrder: 30,
        },
        {
          id: 'op-temp-2',
          stepId: 'step_31',
          name: '半钢化',
          unitPrice: 12,
          operationCode: 'TEMPER_HEAT',
          sortOrder: 31,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'washing',
      groupName: '清洗',
      items: [
        {
          id: 'op-wash-1',
          stepId: 'step_40',
          name: '自动清洗',
          unitPrice: 2,
          operationCode: 'WASH_AUTO',
          sortOrder: 40,
        },
      ],
      isOptional: true,
    },
  ],

  // ===== 原料 - 玻璃原片（简化工序：只有切割和磨边） =====
  'raw-glass-white': [
    {
      groupKey: 'cutting',
      groupName: '切割',
      items: [
        {
          id: 'op-cut-1',
          stepId: 'step_10',
          name: '直线切割',
          unitPrice: 5,
          operationCode: 'CUT_LINE',
          sortOrder: 10,
        },
        {
          id: 'op-cut-2',
          stepId: 'step_11',
          name: '异形切割',
          unitPrice: 15,
          operationCode: 'CUT_SHAPE',
          sortOrder: 11,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'edging',
      groupName: '磨边',
      items: [
        {
          id: 'op-edge-1',
          stepId: 'step_20',
          name: '精磨边',
          unitPrice: 8,
          operationCode: 'EDGE_FINE',
          sortOrder: 20,
        },
        {
          id: 'op-edge-2',
          stepId: 'step_21',
          name: '粗磨边',
          unitPrice: 5,
          operationCode: 'EDGE_ROUGH',
          sortOrder: 21,
        },
        {
          id: 'op-edge-3',
          stepId: 'step_22',
          name: '倒安全角',
          unitPrice: 3,
          operationCode: 'EDGE_CHAMFER',
          sortOrder: 22,
        },
      ],
      isOptional: true,
    },
  ],
  'raw-glass-ultra': [
    {
      groupKey: 'cutting',
      groupName: '切割',
      items: [
        {
          id: 'op-cut-1',
          stepId: 'step_10',
          name: '直线切割',
          unitPrice: 5,
          operationCode: 'CUT_LINE',
          sortOrder: 10,
        },
        {
          id: 'op-cut-2',
          stepId: 'step_11',
          name: '异形切割',
          unitPrice: 15,
          operationCode: 'CUT_SHAPE',
          sortOrder: 11,
        },
      ],
      isOptional: true,
    },
    {
      groupKey: 'edging',
      groupName: '磨边',
      items: [
        {
          id: 'op-edge-1',
          stepId: 'step_20',
          name: '精磨边',
          unitPrice: 8,
          operationCode: 'EDGE_FINE',
          sortOrder: 20,
        },
        {
          id: 'op-edge-2',
          stepId: 'step_21',
          name: '粗磨边',
          unitPrice: 5,
          operationCode: 'EDGE_ROUGH',
          sortOrder: 21,
        },
      ],
      isOptional: true,
    },
  ],
};

/**
 * 根据物料分类 ID 获取对应的 mock 加工工艺分组
 * 如果精确匹配不到，尝试向上查找父分类
 */
export function getMockCraftGroupsByCategoryId(categoryId: string): ProcessGroup[] {
  // 精确匹配
  if (MOCK_CRAFT_GROUPS_BY_CATEGORY[categoryId]) {
    return MOCK_CRAFT_GROUPS_BY_CATEGORY[categoryId];
  }
  // 通配：以 f- 开头的成品默认使用 f-tempered-single 的工序
  if (categoryId.startsWith('f-')) {
    return MOCK_CRAFT_GROUPS_BY_CATEGORY['f-tempered-single'] || [];
  }
  // 半成品默认
  if (categoryId.startsWith('semi-')) {
    return MOCK_CRAFT_GROUPS_BY_CATEGORY['semi-tempered'] || [];
  }
  // 原料默认
  if (categoryId.startsWith('raw-glass')) {
    return MOCK_CRAFT_GROUPS_BY_CATEGORY['raw-glass-white'] || [];
  }
  return [];
}

// 包装物料列表（来自生产BOM的包装段）
// 用户点击"添加包装"后，从物料列表中勾选需要的包装物料
export const MOCK_PACKAGE_MATERIALS: PackageBomMaterial[] = [
  { id: 'pbm-31', name: '出口木箱', category: '装箱', unitPrice: 35, unit: '件' },
  { id: 'pbm-32', name: '托盘', category: '装箱', unitPrice: 10, unit: '件' },
  { id: 'pbm-33', name: '珍珠棉', category: '保护', unitPrice: 3, unit: 'm²' },
  { id: 'pbm-34', name: '保护膜', category: '保护', unitPrice: 2, unit: 'm²' },
  { id: 'pbm-35', name: '缠绕膜', category: '保护', unitPrice: 5, unit: 'm²' },
  { id: 'pbm-36', name: '产品标签', category: '标识', unitPrice: 0.5, unit: '件' },
  { id: 'pbm-37', name: '合格证', category: '标识', unitPrice: 0.3, unit: '件' },
  { id: 'pbm-38', name: '装箱单', category: '标识', unitPrice: 0.2, unit: '件' },
];
