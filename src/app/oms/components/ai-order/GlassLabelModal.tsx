import { SearchOutlined, PictureOutlined } from '@ant-design/icons';

import { Modal } from '@pane/web-core';
import { Input, Select, InputNumber, Checkbox, Button, App } from 'antd';
import React, { useState, useEffect, useMemo, useCallback } from 'react';

import styles from './GlassLabelModal.module.css';
import type { LabelConfig } from './types';
import {
  MOCK_LABEL_NAME_OPTIONS, MOCK_LABEL_NUMBER_OPTIONS,
  MOCK_PRINT_POSITION_OPTIONS, MOCK_MIRROR_OPTIONS,
} from './types';
import { designTokens } from '@pane/web-core';


interface GlassLabelModalProps {
  open: boolean;
  glassLayerCount: number;
  initialConfigs?: Record<number, LabelConfig>;
  onConfirm: (configs: Record<number, LabelConfig>) => void;
  onCancel: () => void;
}

const EMPTY_CONFIG: LabelConfig = { labelMirror: 'none' };

 
export default function GlassLabelModal({
  open, glassLayerCount, initialConfigs, onConfirm, onCancel,
}: GlassLabelModalProps) {
  const { message } = App.useApp();

  const [checkedLayers, setCheckedLayers] = useState<Set<number>>(new Set());
  const [layerConfigs, setLayerConfigs] = useState<Record<number, LabelConfig>>({});
  const [searchText, setSearchText] = useState('');

  const layers = useMemo(() =>
    Array.from({ length: glassLayerCount }, (_, i) => ({ index: i, name: `${i + 1}` })),
    [glassLayerCount],
  );

  const filteredLayers = useMemo(() => {
    if (!searchText.trim()) return layers;
    return layers.filter(l => l.name.includes(searchText.trim()));
  }, [layers, searchText]);

  useEffect(() => {
    if (!open) return;
    void (async () => {
    await Promise.resolve();
    if (initialConfigs && Object.keys(initialConfigs).length > 0) {
      setLayerConfigs(JSON.parse(JSON.stringify(initialConfigs)));
      setCheckedLayers(new Set(Object.keys(initialConfigs).map(Number)));
    } else {
      setLayerConfigs({});
      setCheckedLayers(new Set(layers.map(l => l.index)));
    }
    setSearchText('');
    })();
  }, [open, initialConfigs, layers]);

  /* ---- 当前显示配置 ---- */
  const displayConfig: LabelConfig = useMemo(() => {
    const checked = Array.from(checkedLayers);
    if (checked.length === 0) return EMPTY_CONFIG;
    if (checked.length === 1) return layerConfigs[checked[0]!] || EMPTY_CONFIG;
    const first = layerConfigs[checked[0]!] || EMPTY_CONFIG;
    const result: LabelConfig = { ...first };
    for (let i = 1; i < checked.length; i++) {
      const c = layerConfigs[checked[i]!] || EMPTY_CONFIG;
      for (const key of Object.keys(result) as (keyof LabelConfig)[]) {
        if (result[key] !== c[key]) (result as Record<string, unknown>)[key] = undefined;
      }
    }
    return result;
  }, [checkedLayers, layerConfigs]);

  const updateField = useCallback(<K extends keyof LabelConfig>(key: K, value: LabelConfig[K]) => {
    if (checkedLayers.size === 0) return;
    setLayerConfigs(prev => {
      const next = { ...prev };
      for (const idx of checkedLayers) next[idx] = { ...(prev[idx] || EMPTY_CONFIG), [key]: value };
      return next;
    });
  }, [checkedLayers]);

  const toggleLayer = (idx: number) => {
    setCheckedLayers(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx); else next.add(idx);
      return next;
    });
  };

  const handleReset = () => {
    if (checkedLayers.size === 0) return;
    setLayerConfigs(prev => {
      const next = { ...prev };
      for (const idx of checkedLayers) next[idx] = { ...EMPTY_CONFIG };
      return next;
    });
  };

  const handleConfirm = () => {
    for (const [idxStr, config] of Object.entries(layerConfigs)) {
      if (config && Object.keys(config).length > 1 && !config.labelName) {
        message.warning(`第${Number(idxStr) + 1}层缺少标印名称`);
        return;
      }
    }
    onConfirm(layerConfigs);
  };

  /* ---- 预览 ---- */
  const previewStyle = useMemo((): React.CSSProperties | null => {
    const cfg = displayConfig;
    if (!cfg.labelWidth || !cfg.labelHeight || !cfg.printPosition) return null;
    const scale = 3;
    const style: React.CSSProperties = {
      position: 'absolute',
      width: cfg.labelWidth * scale,
      height: cfg.labelHeight * scale,
      backgroundColor: designTokens.background,
      border: '1px dashed designTokens.blue60',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: designTokens.blue60, borderRadius: designTokens.radiusXxs,
      transition: 'all 0.4s cubic-bezier(0.34, 0.69, 0.1, 1)',
      boxShadow: designTokens.shadowCard,
    };
    const x = (cfg.horizontalMargin || 0) * scale;
    const y = (cfg.verticalMargin || 0) * scale;
    switch (cfg.printPosition) {
      case 'top-left': style.top = y; style.left = x; break;
      case 'top-right': style.top = y; style.right = x; break;
      case 'bottom-left': style.bottom = y; style.left = x; break;
      case 'bottom-right': style.bottom = y; style.right = x; break;
      case 'center': style.top = '50%'; style.left = '50%'; style.transform = 'translate(-50%, -50%)'; break;
    }
    if (cfg.labelMirror === 'horizontal') style.transform = (style.transform || '') + ' scaleX(-1)';
    else if (cfg.labelMirror === 'vertical') style.transform = (style.transform || '') + ' scaleY(-1)';
    return style;
  }, [displayConfig]);

  const hasChecked = checkedLayers.size > 0;

  /* ---- 步骤徽标 ---- */
  const stepNum = (n: number) => (
    <span className={styles.inlineFlex}>{n}</span>
  );

  return (
    <Modal
      open={open}
      onCancel={onCancel}
      title={<span className={styles.weight600}>玻璃标设置</span>}
      width={1400}
      className={styles.maxW95vw}
      centered
      mask={{ closable: false }}
      footer={
        <div className={styles.flexJustify}>
          <Button onClick={onCancel}>取消</Button>
          <Button type="primary" onClick={handleConfirm}>确定</Button>
        </div>
      }
      styles={{
        content: { borderRadius: designTokens.radiusLg, overflow: 'hidden', padding: 0 },
        header: { padding: '16px 24px', marginBottom: 0, borderBottom: '1px solid designTokens.borderDefault' },
        footer: { padding: '12px 24px', borderTop: '1px solid designTokens.borderDefault', margin: 0 },
        body: { padding: '16px 20px' },
      } as Record<string, React.CSSProperties>}
    >
      <style>{`
        .gl-layer-row { transition: background 0.15s; cursor: pointer; user-select: none; }
        .gl-layer-row:hover { background: designTokens.layer01 !important; }
        .gl-col-list::-webkit-scrollbar { width: 5px; }
        .gl-col-list::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.15); border-radius: 3px; }
        .gl-col-list::-webkit-scrollbar-track { background: transparent; }
        .gl-form-scroll::-webkit-scrollbar { width: 5px; }
        .gl-form-scroll::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.15); border-radius: 3px; }
        .gl-form-scroll::-webkit-scrollbar-track { background: transparent; }
        .gl-step-reset { font-size: 13px; font-weight: 400; color: designTokens.blue60; cursor: pointer; margin-left: auto; }
        .gl-step-reset:hover { color: designTokens.blue50; }
      `}</style>

      {/* ===== 三栏并排 ===== */}
      <div className={styles.flexRow}>

        {/* ---- 第一栏：玻璃层选择 ---- */}
        <div className={styles.flexCol}>
          {/* 步骤标题 */}
          <div className={styles.flexAlign}>
            {stepNum(1)}
            <span className={styles.weight500}>请选择要操作的玻璃层</span>
          </div>
          {/* 边框盒子 */}
          <div className={styles.flexCol2}>
            {/* 玻璃层标题 */}
            <div className={styles.weight6002}>
              玻璃层
            </div>
            {/* 搜索框 */}
            <div className={styles.padded}>
              <Input
                placeholder="搜索"
                prefix={<SearchOutlined className={styles.text_disabled} />}
                value={searchText}
                onChange={e => setSearchText(e.target.value)}
                allowClear
                size="small"
              />
            </div>
            {/* 层列表 */}
            <div className={`${styles.padded2} gl-col-list`}>
              {filteredLayers.map(layer => {
                const checked = checkedLayers.has(layer.index);
                const config = layerConfigs[layer.index];
                const configured = !!config?.labelName;
                return (
                  <div
                    key={layer.index}
                    className="gl-layer-row"
                    onClick={() => toggleLayer(layer.index)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: designTokens.spacing03,
                      padding: '6px 8px', borderRadius: designTokens.radiusSm, fontSize: designTokens.fontSizeBody,
                      lineHeight: 'var(--spacing-06)', color: 'var(--text-secondary)',
                      backgroundColor: checked ? designTokens.blue10 : 'transparent',
                    }}
                  >
                    <Checkbox checked={checked} className={styles.shrink0} />
                    <span className={styles.styled}>
                      {layer.name}
                    </span>
                    {checked && !configured && (
                      <span className={styles.inlineBlock} />
                    )}
                  </div>
                );
              })}
              {filteredLayers.length === 0 && (
                <div className={styles.padded3}>暂无数据</div>
              )}
            </div>
          </div>
        </div>

        {/* ---- 第二栏：设置表单 ---- */}
        <div className={styles.flexCol3}>
          {/* 步骤标题 */}
          <div className={styles.flexAlign}>
            {stepNum(2)}
            <span className={styles.weight500}>
              {hasChecked ? `设置（已选${checkedLayers.size}层）` : '设置'}
            </span>
            {hasChecked && <span className="gl-step-reset" onClick={handleReset}>重置</span>}
          </div>
          {/* 边框盒子 */}
          <div className={styles.flexCol2}>
            {!hasChecked ? (
              <div className={styles.flexCenter}>
                请勾选左侧玻璃层以编辑配置
              </div>
            ) : (
              <div className={`${styles.padded4} gl-form-scroll`}>
                {/* 标印名称 */}
                <div className={styles.mb18}>
                  <label className={styles.mb8}>
                    <span className={styles.colored}>*</span>标印名称
                  </label>
                  <Select
                    className={styles.w100}
                    placeholder="请选择"
                    value={displayConfig.labelName || undefined}
                    onChange={(v: string) => updateField('labelName', v)}
                    options={MOCK_LABEL_NAME_OPTIONS}
                    allowClear
                    showSearch
                  />
                </div>

                {/* 标印编号 */}
                <div className={styles.mb18}>
                  <label className={styles.mb8}>标印编号</label>
                  <Select
                    className={styles.w100}
                    placeholder="请选择"
                    value={displayConfig.labelNumber || undefined}
                    onChange={(v: string) => updateField('labelNumber', v)}
                    options={MOCK_LABEL_NUMBER_OPTIONS}
                    allowClear
                  />
                </div>

                {/* 标印宽 x 标印高 */}
                <div className={styles.mb18}>
                  <label className={styles.mb8}>标印宽 x标印高</label>
                  <div className={styles.flexAlign2}>
                    <InputNumber
                      className={styles.flex1}
                      placeholder=""
                      min={0}
                      value={displayConfig.labelWidth}
                      onChange={v => updateField('labelWidth', v ?? undefined)}
                    />
                    <span className={styles.colored2}>mm</span>
                    <span className={styles.colored3}>X</span>
                    <InputNumber
                      className={styles.flex1}
                      placeholder=""
                      min={0}
                      value={displayConfig.labelHeight}
                      onChange={v => updateField('labelHeight', v ?? undefined)}
                    />
                    <span className={styles.colored2}>mm</span>
                  </div>
                </div>

                {/* 打印位置 */}
                <div className={styles.mb18}>
                  <label className={styles.mb8}>打印位置</label>
                  <Select
                    className={styles.w100}
                    placeholder="请选择"
                    value={displayConfig.printPosition || undefined}
                    onChange={(v: string) => updateField('printPosition', v)}
                    options={MOCK_PRINT_POSITION_OPTIONS}
                    allowClear
                  />
                </div>

                {/* 水平边距 / 垂直边距 */}
                <div className={styles.flexRow2}>
                  <div className={styles.flex1}>
                    <label className={styles.mb8}>以宽水平边距</label>
                    <div className={styles.flexAlign2}>
                      <InputNumber
                        className={styles.flex1}
                        min={0}
                        value={displayConfig.horizontalMargin}
                        onChange={v => updateField('horizontalMargin', v ?? undefined)}
                      />
                      <span className={styles.colored2}>mm</span>
                    </div>
                  </div>
                  <div className={styles.flex1}>
                    <label className={styles.mb8}>以宽垂直边距</label>
                    <div className={styles.flexAlign2}>
                      <InputNumber
                        className={styles.flex1}
                        min={0}
                        value={displayConfig.verticalMargin}
                        onChange={v => updateField('verticalMargin', v ?? undefined)}
                      />
                      <span className={styles.colored2}>mm</span>
                    </div>
                  </div>
                </div>

                {/* 标印镜像 */}
                <div className={styles.mb18}>
                  <label className={styles.mb8}>标印镜像</label>
                  <Select
                    className={styles.w100}
                    value={displayConfig.labelMirror || 'none'}
                    onChange={(v: string) => updateField('labelMirror', v)}
                    options={MOCK_MIRROR_OPTIONS}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ---- 第三栏：效果预览 ---- */}
        <div className={styles.flexCol4}>
          {/* 步骤标题 */}
          <div className={styles.flexAlign}>
            {stepNum(3)}
            <span className={styles.weight500}>效果预览</span>
          </div>
          {/* 边框盒子 */}
          <div className={styles.flexCenter2}>
            {previewStyle ? (
              <div className={styles.rounded}>
                <div style={previewStyle}>
                  <PictureOutlined style={{ fontSize: Math.min((displayConfig.labelWidth || 20) * 2, (displayConfig.labelHeight || 20) * 2, 48), opacity: 0.8, color: 'var(--interactive)' }} />
                </div>
              </div>
            ) : (
              <div className={styles.colored4}>
                {hasChecked ? '请填写标印尺寸和位置\n以预览效果' : '请先勾选玻璃层'}
              </div>
            )}
            {/* 钢标 tag */}
            <div className={styles.weight5002}>钢标</div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
