import {
  LeftOutlined,
  RightOutlined,
  SearchOutlined,
  DownOutlined,
  InfoCircleFilled,
  CloseOutlined,
  ExportOutlined,
  PrinterOutlined,
  FolderOutlined,
  FolderOpenOutlined
} from '@ant-design/icons';
import { Divider, AgGridCrudPage, Space, Spin, Tag, useTabStore, CapsuleTabs } from '@pane/web-core';
import type { ICellRendererParams } from '@pane/web-core';
import { Button, Input, Dropdown, App } from 'antd';
import React, { useState, useMemo, useCallback } from 'react';

import styles from './OptimizationResultDetailPage.module.css';
import PrintLabelModal from './PrintLabelModal';
import { useOptimizationResultsQuery, useDispatchSchemeMutation } from './api/scheduling-api';
import { useExportOptimization } from './utils/export';
import type { ExportFormat } from './utils/export';
import { designTokens } from '@pane/web-core';

// ===================== 类型定义 =====================

interface OptimizationSolution {
  id: string;
  name: string;
  type: 'balance' | 'full' | 'maxCapacity';
  optimizationRate: number;
  inputArea: number;
  optionalArea: number;
  inputSheets: number;
  inputCost: string;
}

interface LayoutPiece {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
}

interface LayoutSheet {
  id: string;
  sheetNo: string;
  sheetSize: string;
  utilizationRate: number;
  cutCount: number;
  pieces: LayoutPiece[];
}

interface MaterialSummary {
  materialName: string;
  createTime: string;
  sheetSize: string;
  totalSheetArea: number;
  totalSheetCount: number;
  totalUtilization: number;
  totalCutArea: number;
  totalCutCount: number;
  totalCutDistance: number;
  layouts: LayoutSheet[];
}

interface OptimizationResultData {
  solutions: OptimizationSolution[];
  materials: MaterialSummary[];
  tipMessage: string;
  productionRecordIds: string[];
}

// Mock 物料树形数据（按方案区分）- 已废弃，保留用于参考
// 现在使用 API 返回的真实 materials 数据

// ===================== 组件 =====================

export default function OptimizationResultDetailPage({ id }: { id?: string }) {
  const openTab = useTabStore((s) => s.openTab);
  const closeTab = useTabStore((s) => s.closeTab);
  const { modal, message } = App.useApp();
  const schemeId = id || null;

  // 本地状态
  const [selectedSolutionId, setSelectedSolutionId] = useState<string | null>(null);
  const [tipVisible, setTipVisible] = useState(true);
  const [selectedMaterialIndex, setSelectedMaterialIndex] = useState(0);
  const [selectedLayoutIndex, setSelectedLayoutIndex] = useState(0);
  const [materialSearchText, setMaterialSearchText] = useState('');
  const [expandedMaterialKeys, setExpandedMaterialKeys] = useState<string[]>([]);
  const [selectedSheetSpec, setSelectedSheetSpec] = useState<string | null>(null);

  // 打印
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [defaultPrintCategory, setDefaultPrintCategory] = useState<'finished' | 'semi_finished' | 'process_card'>(
    'finished'
  );

  // 数据获取 - 传入选中的方案ID用于过滤
  const { data: resData, isLoading } = useOptimizationResultsQuery(schemeId, selectedSolutionId);

  // 转换 API 数据
  const resultData = useMemo<OptimizationResultData | null>(() => {
    if (!resData) return null;
    return {
      tipMessage: resData.tipMessage || '优化完成',
      solutions: resData.solutions,
      materials: resData.materials,
      productionRecordIds: resData.productionRecordIds ?? []
    };
  }, [resData]);

  // 默认选中第一个方案（渲染阶段调整）
  const [prevResultData, setPrevResultData] = useState<OptimizationResultData | null>(null);
  if (resultData && resultData !== prevResultData) {
    setPrevResultData(resultData);
    if (resultData.solutions?.length && !selectedSolutionId) {
      setSelectedSolutionId(resultData!.solutions[0]!.id);
      setExpandedMaterialKeys(resultData.materials.map((m) => m.materialName));
    }
  }

  // 派生状态
  const currentMaterial = useMemo(() => {
    return resultData?.materials[selectedMaterialIndex] || null;
  }, [resultData, selectedMaterialIndex]);

  // 从 API 数据生成物料树形数据 - 按方案过滤
  const materialTree = useMemo(() => {
    if (!resultData?.materials?.length) return [];

    // 根据当前选中的方案，筛选对应的数据
    const currentSolution = resultData.solutions.find((s) => s.id === selectedSolutionId);
    if (!currentSolution) return [];

    // materials 数据已经是按方案过滤后的，直接使用
    // 需要构建树形结构
    const materials = resultData.materials;

    // 按材质聚合子规格
    const materialMap = new Map<
      string,
      {
        materialName: string;
        materialIndex: number;
        totalSheetCount: number;
        totalUtilization: number;
        children: Array<{
          sheetSpec: string;
          sheetCount: number;
          avgUtilization: number;
        }>;
      }
    >();

    materials.forEach((mat, idx) => {
      if (!materialMap.has(mat.materialName)) {
        materialMap.set(mat.materialName, {
          materialName: mat.materialName,
          materialIndex: idx,
          totalSheetCount: 0,
          totalUtilization: 0,
          children: []
        });
      }
      const entry = materialMap.get(mat.materialName)!;
      entry.totalSheetCount += mat.totalSheetCount;
      entry.totalUtilization = mat.totalUtilization; // 使用平均值

      // 从 layouts 中提取规格
      const specCountMap = new Map<string, { count: number; totalUtil: number }>();
      mat.layouts.forEach((layout) => {
        const spec = layout.sheetSize;
        if (!specCountMap.has(spec)) {
          specCountMap.set(spec, { count: 0, totalUtil: 0 });
        }
        const item = specCountMap.get(spec)!;
        item.count += 1;
        item.totalUtil += layout.utilizationRate;
      });

      specCountMap.forEach((item, spec) => {
        const existing = entry.children.find((c) => c.sheetSpec === spec);
        if (existing) {
          existing.sheetCount += item.count;
        } else {
          entry.children.push({
            sheetSpec: spec,
            sheetCount: item.count,
            avgUtilization: Math.round((item.totalUtil / item.count) * 10) / 10
          });
        }
      });
    });

    const tree = Array.from(materialMap.values());
    // 应用搜索过滤
    if (materialSearchText) {
      return tree.filter((m) => m.materialName.toLowerCase().includes(materialSearchText.toLowerCase()));
    }
    return tree;
  }, [resultData, selectedSolutionId, materialSearchText]);

  // 按选中规格过滤 layouts
  const filteredLayouts = useMemo(() => {
    if (!currentMaterial) return [];
    if (selectedSheetSpec === null) return currentMaterial.layouts;
    return currentMaterial.layouts.filter((l) => l.sheetSize === selectedSheetSpec);
  }, [currentMaterial, selectedSheetSpec]);

  const currentLayout = useMemo(() => {
    return filteredLayouts[selectedLayoutIndex] || null;
  }, [filteredLayouts, selectedLayoutIndex]);

  // 原片尺寸 Tags
  const sheetSizeTags = useMemo(() => {
    if (!currentMaterial) return [];
    const sizeMap = new Map<string, number>();
    for (const layout of currentMaterial.layouts) {
      const spec = layout.sheetSize || '未知';
      sizeMap.set(spec, (sizeMap.get(spec) || 0) + 1);
    }
    return Array.from(sizeMap.entries()).map(([spec, count]) => ({
      spec,
      count
    }));
  }, [currentMaterial]);

  // 从方案结果中获取生产记录ID（用于标签打印）
  const allPieceIds = useMemo(() => {
    return resultData?.productionRecordIds || [];
  }, [resultData]);

  // 回调
  const handleGoBack = useCallback(() => {
    openTab({
      key: 'scheme-management',
      label: '方案管理',
      componentKey: 'SchemeManagementPage'
    });
    if (schemeId) {
      closeTab(`scheme-management:detail:${schemeId}`);
    }
  }, [schemeId, openTab, closeTab]);

  // 投产
  const dispatchScheme = useDispatchSchemeMutation();

  const handlePutIntoProduction = useCallback(() => {
    if (!schemeId) return;
    modal.confirm({
      title: '确认投产',
      content: '投产后方案将转为生产单，所有相关产品标记为已投产。确定继续？',
      okText: '确认投产',
      cancelText: '取消',
      onOk: () => {
        dispatchScheme.mutate(schemeId, {
          onSuccess: () => message.success('投产成功'),
          onError: (err: unknown) =>
            message.error(
              (err as Record<string, Record<string, string>>)?.data?.message ||
                (err as Record<string, string>)?.message ||
                '投产失败'
            )
        });
      }
    });
  }, [schemeId, dispatchScheme, modal, message]);

  // 导出
  const { exportCurrentMaterial, exportAllMaterials, isExporting } = useExportOptimization(resultData);

  const materialExportMenuItems = [
    { key: 'csv', label: '导出 CSV' },
    { key: 'excel', label: '导出 Excel' },
    { key: 'xml', label: '导出 XML（车间）' },
    { key: 'opt', label: '导出 OPT（切割机）' }
  ];

  const allExportMenuItems = [
    { key: 'csv', label: '全部导出 CSV' },
    { key: 'excel', label: '全部导出 Excel' },
    { key: 'xml', label: '全部导出 XML（车间）' },
    { key: 'opt', label: '全部导出 OPT（切割机）' }
  ];

  // 加载中
  if (isLoading || !resultData) {
    return (
      <CapsuleTabs
        items={[
          {
            key: 'main',
            label: '优化结果详情',
            children: (
              <div className={styles.flexCenter}>
                <Spin description='加载优化结果...' size='large' />
              </div>
            )
          }
        ]}
      />
    );
  }

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '优化结果详情',
          children: (
            <div className={styles.flexCol}>
              {/* 顶部返回导航 */}
              <div className={styles.flexAlign}>
                <div className={styles.flexAlign2} onClick={handleGoBack}>
                  <LeftOutlined />
                  <span>返回</span>
                </div>
                <Divider vertical className={styles.styled} />
                <span className={styles.weight500}>方案管理</span>
              </div>

              {/* 蓝色提示条 */}
              {tipVisible && (
                <div className={styles.flexAlign3}>
                  <InfoCircleFilled className={styles.styled2} />
                  <span className={styles.flex1}>{resultData.tipMessage}</span>
                  <CloseOutlined className={styles.colored} onClick={() => setTipVisible(false)} />
                </div>
              )}

              {/* 主体区域 */}
              <div className={styles.flexRow}>
                {/* ── 左侧方案列表 ── */}
                <div className={styles.flexCol2}>
                  {/* 方案卡片 - 竖排堆叠 */}
                  <div className={styles.flexCol3}>
                    <div className={styles.flexAlign4}>优化方案</div>
                    {resultData.solutions.map((sol) => {
                      const isActive = selectedSolutionId === sol.id;
                      return (
                        <div
                          key={sol.id}
                          onClick={() => {
                            setSelectedSolutionId(sol.id);
                            setSelectedMaterialIndex(0);
                            setSelectedSheetSpec(null);
                            setSelectedLayoutIndex(0);
                          }}
                          style={{
                            padding: '12px 16px',
                            borderRadius: 8,
                            border: isActive ? '2px solid designTokens.blue60' : '1px solid designTokens.borderDefault',
                            background: isActive ? designTokens.blue60 : designTokens.background,
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                            color: isActive ? designTokens.background : designTokens.textPrimary
                          }}
                        >
                          {/* 第一行：名称 + 百分比 */}
                          <div className={styles.flexCenter2}>
                            <span className={styles.weight600}>{sol.name}</span>
                            <span
                              style={{
                                fontSize: 24,
                                fontWeight: designTokens.fontWeightSemibold,
                                color: isActive
                                  ? designTokens.background
                                  : sol.type === 'maxCapacity'
                                    ? designTokens.supportSuccess
                                    : designTokens.blue60
                              }}
                            >
                              {sol.optimizationRate}
                              <span className={styles.weight400}>%</span>
                            </span>
                          </div>
                          {/* 第二行：三列统计 */}
                          <div className={styles.flexJustify}>
                            <div>
                              <div
                                style={{
                                  fontSize: designTokens.fontSizeCaption,
                                  color: isActive ? 'rgba(255,255,255,0.7)' : designTokens.textPlaceholder,
                                  marginBottom: designTokens.spacing01
                                }}
                              >
                                排入面积
                              </div>
                              <div className={styles.weight5002}>{sol.inputArea}m&sup2;</div>
                            </div>
                            <div>
                              <div
                                style={{
                                  fontSize: designTokens.fontSizeCaption,
                                  color: isActive ? 'rgba(255,255,255,0.7)' : designTokens.textPlaceholder,
                                  marginBottom: designTokens.spacing01
                                }}
                              >
                                可选面积
                              </div>
                              <div className={styles.weight5002}>{sol.optionalArea}m&sup2;</div>
                            </div>
                            <div>
                              <div
                                style={{
                                  fontSize: designTokens.fontSizeCaption,
                                  color: isActive ? 'rgba(255,255,255,0.7)' : designTokens.textPlaceholder,
                                  marginBottom: designTokens.spacing01
                                }}
                              >
                                排入原片
                              </div>
                              <div className={styles.weight5002}>{sol.inputSheets}片</div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* 搜索 + 物料树 */}
                  <div className={styles.padded}>
                    <Input
                      placeholder='搜索分类'
                      suffix={<SearchOutlined className={styles.text_disabled} />}
                      value={materialSearchText}
                      onChange={(e) => setMaterialSearchText(e.target.value)}
                      className={styles.mb12}
                      allowClear
                    />
                    {materialTree.length === 0 ? (
                      <div className={styles.padded2}>暂无分类数据</div>
                    ) : (
                      materialTree.map((node) => {
                        const isExpanded = expandedMaterialKeys.includes(node.materialName);
                        const isParentActive =
                          node.materialIndex === selectedMaterialIndex && selectedSheetSpec === null;
                        return (
                          <div key={node.materialName} className={styles.mb4}>
                            {/* 父节点 */}
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: designTokens.spacing025 + designTokens.spacing025,
                                padding: '8px 10px',
                                borderRadius: 6,
                                cursor: 'pointer',
                                border: isParentActive ? '1px solid designTokens.blue60' : '1px solid transparent',
                                background: isParentActive ? designTokens.blue10 : 'transparent'
                              }}
                            >
                              <span
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedMaterialKeys((prev) =>
                                    prev.includes(node.materialName)
                                      ? prev.filter((k) => k !== node.materialName)
                                      : [...prev, node.materialName]
                                  );
                                }}
                                className={styles.inlineFlex}
                              >
                                {isExpanded ? '▾' : '▸'}
                              </span>
                              {isExpanded ? (
                                <FolderOpenOutlined className={styles.colored2} />
                              ) : (
                                <FolderOutlined className={styles.colored3} />
                              )}
                              <span
                                onClick={() => {
                                  setSelectedMaterialIndex(node.materialIndex);
                                  setSelectedSheetSpec(null);
                                  setSelectedLayoutIndex(0);
                                }}
                                style={{
                                  flex: 1,
                                  fontSize: designTokens.fontSizeBody,
                                  fontWeight: designTokens.fontWeightMedium,
                                  color: isParentActive ? designTokens.blue60 : designTokens.textPrimary,
                                  cursor: 'pointer'
                                }}
                              >
                                {node.materialName}
                              </span>
                              <span className={styles.styled3}>
                                <span className={styles.text_secondary}>{node.totalSheetCount}片</span>{' '}
                                <span className={styles.weight5003}>{node.totalUtilization.toFixed(1)}%</span>
                              </span>
                            </div>
                            {/* 子节点 */}
                            {isExpanded &&
                              node.children.map((child, ci) => {
                                const isChildActive =
                                  node.materialIndex === selectedMaterialIndex && selectedSheetSpec === child.sheetSpec;
                                const isLast = ci === node.children.length - 1;
                                return (
                                  <div
                                    key={child.sheetSpec}
                                    onClick={() => {
                                      setSelectedMaterialIndex(node.materialIndex);
                                      setSelectedSheetSpec(child.sheetSpec);
                                      setSelectedLayoutIndex(0);
                                    }}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: designTokens.spacing025 + designTokens.spacing025,
                                      padding: '6px 10px 6px 40px',
                                      cursor: 'pointer',
                                      borderRadius: 4,
                                      border: isChildActive ? '1px solid designTokens.blue60' : '1px solid transparent',
                                      background: isChildActive ? designTokens.blue10 : 'transparent'
                                    }}
                                  >
                                    <span className={styles.colored4}>{isLast ? '└' : '├'}</span>
                                    <span
                                      style={{
                                        flex: 1,
                                        fontSize: designTokens.fontSizeBody,
                                        color: isChildActive ? designTokens.blue60 : designTokens.textSecondary
                                      }}
                                    >
                                      {child.sheetSpec}
                                    </span>
                                    <span className={styles.styled3}>
                                      <span className={styles.text_secondary}>{child.sheetCount}片</span>{' '}
                                      <span className={styles.weight5003}>{child.avgUtilization.toFixed(1)}%</span>
                                    </span>
                                  </div>
                                );
                              })}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* ── 右侧内容区 ── */}
                <div className={styles.flexCol4}>
                  {/* 标题行 */}
                  {currentMaterial && (
                    <div className={styles.padded3}>
                      <div className={styles.flexCenter3}>
                        <div>
                          <span className={styles.weight6002}>{currentMaterial.materialName}</span>
                          <span className={styles.colored5}>创建时间：{currentMaterial.createTime}</span>
                        </div>
                        <Space size={8}>
                          <Dropdown
                            menu={{
                              items: materialExportMenuItems,
                              onClick: ({ key }) => exportCurrentMaterial(key as ExportFormat, selectedMaterialIndex)
                            }}
                          >
                            <Button icon={<ExportOutlined />}>
                              导出 <DownOutlined />
                            </Button>
                          </Dropdown>
                          <Dropdown
                            menu={{
                              items: [
                                { key: 'finished', label: '成品标签' },
                                { key: 'semi_finished', label: '半成品标签' },
                                { key: 'process_card', label: '流程卡' }
                              ],
                              onClick: ({ key }) => {
                                setDefaultPrintCategory(key as 'finished' | 'semi_finished' | 'process_card');
                                setPrintModalOpen(true);
                              }
                            }}
                          >
                            <Button icon={<PrinterOutlined />}>
                              打印 <DownOutlined />
                            </Button>
                          </Dropdown>
                        </Space>
                      </div>
                      {/* 统计行 - 渐变蓝背景 */}
                      <div className={styles.flexRow2}>
                        {/* 原片尺寸 - Tag展示 */}
                        <div className={styles.styled4}>
                          <div className={styles.mb42}>原片尺寸</div>
                          <div className={styles.flexJustify2}>
                            {sheetSizeTags.length > 0 ? (
                              sheetSizeTags.map((tag) => (
                                <Tag key={tag.spec} color='blue' className={styles.styled5}>
                                  {tag.spec}({tag.count})
                                </Tag>
                              ))
                            ) : (
                              <span className={styles.weight5004}>---</span>
                            )}
                          </div>
                        </div>
                        {[
                          {
                            label: '原片总面积',
                            value: `${currentMaterial.totalSheetArea.toFixed(2)}m\u00B2`
                          },
                          {
                            label: '原片总数量',
                            value: `${currentMaterial.totalSheetCount}片`
                          },
                          {
                            label: '总优率',
                            value: `${currentMaterial.totalUtilization.toFixed(1)}%`
                          },
                          {
                            label: '切品总面积',
                            value: `${currentMaterial.totalCutArea.toFixed(2)}m\u00B2`
                          },
                          {
                            label: '切品总数量',
                            value: `${currentMaterial.totalCutCount}`
                          },
                          {
                            label: '总切割距离',
                            value: `${currentMaterial.totalCutDistance.toFixed(2)}m`
                          }
                        ].map((item, i) => (
                          <div
                            key={i}
                            style={{
                              flex: 1,
                              textAlign: 'center',
                              borderRight: i < 5 ? '1px solid rgba(190,218,255,0.3)' : 'none'
                            }}
                          >
                            <div className={styles.mb42}>{item.label}</div>
                            <div className={styles.weight5004}>{item.value}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 版面明细 */}
                  <div className={styles.flexCol5}>
                    {/* Tab 标题 */}
                    <div className={styles.mb0}>
                      <span className={styles.inlineBlock}>版面明细</span>
                    </div>
                    <Divider className={styles.margin0012px} />

                    <div className={styles.flexRow3}>
                      {/* 左：版图列表 + 表格 */}
                      <div className={styles.flexCol6}>
                        <div className={styles.padded4}>版图列表(共{filteredLayouts.length}张)</div>
                        <div className={styles.padded5}>
                          <AgGridCrudPage<LayoutSheet>
                            autoHeight
                            rowData={filteredLayouts}
                            getRowId={(params) => params.data?.id}
                            onRowClicked={(event) => {
                              if (event.rowIndex != null) setSelectedLayoutIndex(event.rowIndex);
                            }}
                            getRowStyle={(params) => ({
                              cursor: 'pointer',
                              ...(params.rowIndex === selectedLayoutIndex ? { background: designTokens.layer01 } : {})
                            })}
                            columnDefs={[
                              {
                                headerName: '图号',
                                field: 'sheetNo',
                                width: 60,
                                cellRenderer: (params: ICellRendererParams<LayoutSheet>) => (
                                  <span
                                    style={{
                                      borderLeft:
                                        params.node.rowIndex === selectedLayoutIndex
                                          ? '3px solid designTokens.blue60'
                                          : '3px solid transparent',
                                      paddingLeft: designTokens.spacing025 + designTokens.spacing025
                                    }}
                                  >
                                    {params.value}
                                  </span>
                                )
                              },
                              {
                                headerName: '原片尺寸',
                                field: 'sheetSize',
                                flex: 1
                              },
                              {
                                headerName: '利用率',
                                field: 'utilizationRate',
                                width: 70,
                                cellRenderer: (params: ICellRendererParams<LayoutSheet>) => (
                                  <span className={styles.weight5003}>{params.value}%</span>
                                )
                              },
                              {
                                headerName: '切品数',
                                field: 'cutCount',
                                width: 70
                              }
                            ]}
                            pagination={false}
                            showToolbar={false}
                            enableRowSelection={false}
                          />
                        </div>
                      </div>

                      {/* 右：切割方案详情 + 画布 */}
                      <div className={styles.flexCol7}>
                        {/* 切割方案详情标题 */}
                        <div className={styles.flexAlign5}>
                          <span className={styles.colored6}>切割方案详情图{selectedLayoutIndex + 1}</span>
                          <Space size={4}>
                            <Button
                              size='small'
                              type='text'
                              icon={<LeftOutlined />}
                              disabled={selectedLayoutIndex === 0}
                              onClick={() => setSelectedLayoutIndex((p) => Math.max(0, p - 1))}
                            />
                            <Button
                              size='small'
                              type='text'
                              icon={<RightOutlined />}
                              disabled={selectedLayoutIndex >= filteredLayouts.length - 1}
                              onClick={() => setSelectedLayoutIndex((p) => p + 1)}
                            />
                          </Space>
                        </div>
                        {/* 画布区 */}
                        <div className={styles.flexCenter4}>
                          {currentLayout ? (
                            (() => {
                              const sheetParts = currentLayout.sheetSize.split('\u00D7');
                              const sheetW = parseInt(sheetParts[0]!) || 4880;
                              const sheetH = parseInt(sheetParts[1]!) || 2440;
                              const scale = Math.min(560 / sheetW, 400 / sheetH);
                              const canvasW = sheetW * scale;
                              const canvasH = sheetH * scale;
                              const pieceColors = [
                                designTokens.blue10,
                                designTokens.blue10,
                                designTokens.supportSuccessBg,
                                designTokens.supportWarningBg,
                                designTokens.supportErrorBg,
                                designTokens.blue10,
                                designTokens.supportInfoBg,
                                designTokens.supportSuccessBg
                              ];
                              return (
                                <div className={styles.relativePos}>
                                  {/* 顶部宽度标注 */}
                                  <div className={styles.weight5005}>{sheetW}mm</div>
                                  <div className={styles.flexAlign6}>
                                    <div
                                      style={{
                                        position: 'relative',
                                        width: canvasW,
                                        height: canvasH,
                                        border: '2px solid designTokens.blue60',
                                        background: 'var(--layer-01)',
                                        borderRadius: 2
                                      }}
                                    >
                                      {currentLayout.pieces.map((piece, pi) => (
                                        <div
                                          key={piece.id}
                                          style={{
                                            position: 'absolute',
                                            left: piece.x * scale,
                                            top: piece.y * scale,
                                            width: piece.width * scale,
                                            height: piece.height * scale,
                                            background: pieceColors[pi % pieceColors.length],
                                            border: '1px solid rgba(22,93,255,0.2)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            fontSize: 11,
                                            color: 'var(--text-secondary)',
                                            overflow: 'hidden',
                                            boxSizing: 'border-box'
                                          }}
                                        >
                                          {piece.width * scale > 40 && <span>{piece.label}</span>}
                                        </div>
                                      ))}
                                    </div>
                                    {/* 右侧高度标注 */}
                                    <div
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        height: canvasH,
                                        fontSize: designTokens.fontSizeCaption,
                                        color: 'var(--text-primary)',
                                        writingMode: 'vertical-rl',
                                        fontWeight: designTokens.fontWeightMedium
                                      }}
                                    >
                                      {sheetH}mm
                                    </div>
                                  </div>
                                </div>
                              );
                            })()
                          ) : (
                            <div className={styles.colored7}>暂无版图数据</div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 底部操作栏 */}
              <div className={styles.flexJustify3}>
                <Dropdown
                  menu={{
                    items: allExportMenuItems,
                    onClick: ({ key }) => exportAllMaterials(key as ExportFormat)
                  }}
                >
                  <Button loading={isExporting}>
                    导出全部 <DownOutlined />
                  </Button>
                </Dropdown>
                <Button
                  type='primary'
                  onClick={handlePutIntoProduction}
                  loading={dispatchScheme.isPending}
                  disabled={resData?.status === 'dispatched'}
                >
                  {resData?.status === 'dispatched' ? '已投产' : '投产'}
                </Button>
              </div>

              <PrintLabelModal
                open={printModalOpen}
                onClose={() => setPrintModalOpen(false)}
                pieceIds={allPieceIds}
                defaultCategory={defaultPrintCategory}
              />
            </div>
          )
        }
      ]}
    />
  );
}
