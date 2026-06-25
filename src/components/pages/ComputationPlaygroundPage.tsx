/**
 * ComputationPlaygroundPage（计算验证页）
 *
 * 选择 BOM → 输入变体特征值 → 执行公式求值 / BOM 展开计算 → 即时查看结果。
 * 解决 P0 瓶颈：计算引擎无 admin 验证入口。
 */

import { PlayCircleOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { Spin, designTokens, useTenantCode } from '@pane/web-core';
import { App, Button, Empty, Segmented, Typography } from 'antd';
import React, { useState, useCallback, useEffect } from 'react';

import BomSelector from '../computation-playground/bom-selector';
import CharacteristicForm from '../computation-playground/characteristic-form';
import ComputeResults from '../computation-playground/compute-results';
import EvaluateResults from '../computation-playground/evaluate-results';
import FormulaSandbox from '../computation-playground/formula-sandbox';
import {
  useBomListQuery,
  useBomTenantContextQuery,
  useEvaluateMutation,
  useComputeMutation
} from '../computation-playground/use-computation';

import styles from './ComputationPlaygroundPage.module.css';

const { Text } = Typography;

export default function ComputationPlaygroundPage() {
  const [mode, setMode] = useState<'bom' | 'formula'>('bom');
  const [selectedBomId, setSelectedBomId] = useState<string | null>(null);
  const [fieldValues, setFieldValues] = useState<Record<string, unknown>>({});
  const [orderQuantity, setOrderQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'evaluate' | 'compute'>('evaluate');

  const tenantCode = useTenantCode();

  // ── 数据获取 ──
  const { data: boms, isLoading: bomsLoading } = useBomListQuery();
  const { data: bomContext, isLoading: contextLoading } = useBomTenantContextQuery(selectedBomId);

  // ── 计算 mutations ──
  const evaluateMut = useEvaluateMutation();
  const computeMut = useComputeMutation();

  // BOM 切换时重置表单和结果
  const evaluateMutReset = evaluateMut.reset;
  const computeMutReset = computeMut.reset;
  useEffect(() => {
    setFieldValues({});
    evaluateMutReset();
    computeMutReset();
  }, [selectedBomId, evaluateMutReset, computeMutReset]);

  // BOM 上下文加载完成后，预填 FIXED 特征值到 fieldValues
  useEffect(() => {
    if (!bomContext) return;
    const init: Record<string, unknown> = {};
    for (const c of bomContext.characteristics.fixed) {
      if (c.value != null) init[c.code] = c.value;
    }
    // 也预填 variant 中有默认值的
    for (const c of bomContext.characteristics.variant) {
      if (c.value != null) init[c.code] = c.value;
    }

    setFieldValues(init);
  }, [bomContext]);

  const handleEvaluate = useCallback(() => {
    if (!selectedBomId) return;
    evaluateMut.mutate({
      bomId: selectedBomId,
      fieldValues,
      ...(tenantCode ? { tenantCode } : {})
    });
    setActiveTab('evaluate');
  }, [selectedBomId, fieldValues, tenantCode, evaluateMut]);

  const handleCompute = useCallback(() => {
    if (!selectedBomId) return;
    computeMut.mutate({
      bomId: selectedBomId,
      fieldValues,
      orderQuantity,
      ...(tenantCode ? { tenantCode } : {})
    });
    setActiveTab('compute');
  }, [selectedBomId, fieldValues, orderQuantity, tenantCode, computeMut]);

  return (
    <div className={styles.pageWrapper}>
      <App>
        <div className={styles.flexCol}>
          {/* 顶栏 */}
          <div
            style={{
              padding: '16px 24px',
              borderBottom: `1px solid ${designTokens.borderSubtle}`,
              flexShrink: 0
            }}
          >
            <div className={styles.flexAlign}>
              <Text strong className={styles.styled}>
                计算引擎验证
              </Text>
              <Segmented
                value={mode}
                onChange={(v) => setMode(v as 'bom' | 'formula')}
                size='small'
                options={[
                  { value: 'bom', label: 'BOM 计算' },
                  { value: 'formula', label: '公式沙箱' }
                ]}
              />
              {mode === 'bom' && (
                <BomSelector
                  boms={boms}
                  loading={bomsLoading}
                  selectedBomId={selectedBomId}
                  onChange={setSelectedBomId}
                />
              )}
            </div>
            {mode === 'bom' && bomContext && (
              <div className={styles.flexAlign2}>
                <Text type='secondary' className={styles.textvar___font_size_caption}>
                  {bomContext.bom.code} — {bomContext.bom.name}
                  {bomContext.item && ` | ${bomContext.item.code} ${bomContext.item.standardName}`}
                </Text>
              </div>
            )}
          </div>

          {/* 主内容区 */}
          {mode === 'formula' ? (
            <FormulaSandbox />
          ) : (
            <>
              {!selectedBomId ? (
                <div className={styles.flexCenter}>
                  <Empty description='请在上方选择一个 BOM 开始验证计算引擎' />
                </div>
              ) : contextLoading ? (
                <div className={styles.flexCenter}>
                  <Spin description='加载 BOM 上下文...' />
                </div>
              ) : bomContext ? (
                <div className={styles.flexRow}>
                  {/* 左侧面板：特征输入 */}
                  <div
                    style={{
                      width: '40%',
                      minWidth: 300,
                      borderRight: `1px solid ${designTokens.borderSubtle}`,
                      overflow: 'auto',
                      padding: '16px 24px'
                    }}
                  >
                    <CharacteristicForm
                      characteristics={bomContext.characteristics}
                      fieldValues={fieldValues}
                      onChange={setFieldValues}
                      computedValues={evaluateMut.data?.computedValues}
                      orderQuantity={orderQuantity}
                      onOrderQuantityChange={setOrderQuantity}
                    />

                    {/* 操作按钮 */}
                    <div className={styles.flexRow2}>
                      <Button
                        type='primary'
                        icon={<PlayCircleOutlined className={styles.textvar___font_size_body} />}
                        loading={evaluateMut.isPending}
                        onClick={handleEvaluate}
                      >
                        执行公式求值
                      </Button>
                      <Button
                        icon={<ThunderboltOutlined className={styles.textvar___font_size_body} />}
                        loading={computeMut.isPending}
                        onClick={handleCompute}
                      >
                        执行完整计算
                      </Button>
                    </div>
                  </div>

                  {/* 右侧面板：结果展示 */}
                  <div className={styles.padded}>
                    <Segmented
                      value={activeTab}
                      onChange={(v) => setActiveTab(v as 'evaluate' | 'compute')}
                      size='small'
                      className={styles.mbvar___spacing_04}
                      options={[
                        {
                          value: 'evaluate',
                          label: '公式求值 (Layer 2)'
                        },
                        {
                          value: 'compute',
                          label: 'BOM展开计算 (Layer 3)'
                        }
                      ]}
                    />

                    {activeTab === 'evaluate' && (
                      <EvaluateResults
                        data={evaluateMut.data ?? null}
                        loading={evaluateMut.isPending}
                        error={evaluateMut.error}
                      />
                    )}
                    {activeTab === 'compute' && (
                      <ComputeResults
                        data={computeMut.data ?? null}
                        loading={computeMut.isPending}
                        error={computeMut.error}
                      />
                    )}
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </App>
    </div>
  );
}
