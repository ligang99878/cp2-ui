import { Space, Modal } from '@pane/web-core';
import { InputNumber, Switch } from 'antd';
import React, { useState } from 'react';

import styles from './BatchSheetParamsModal.module.css';
import { SIDES, SIDE_LABELS } from './OptimizationParamsPage';


export interface BatchSheetParamsModalProps {
  open: boolean;
  onClose: () => void;
  onApply: (edgeTrim: number[] | null, edgeTrimFourSides: boolean, snapMargin: number | null) => void;
  initialEdgeTrim?: number[];
  initialEdgeTrimFourSides?: boolean;
  initialSnapMargin?: number;
}

const inputStyle: React.CSSProperties = {
  width: 80,
};

/** 批量设置原片参数的 Modal */
export default function BatchSheetParamsModal({
  open,
  onClose,
  onApply,
  initialEdgeTrim,
  initialEdgeTrimFourSides = false,
  initialSnapMargin,
}: BatchSheetParamsModalProps) {
  const [fourSides, setFourSides] = useState(initialEdgeTrimFourSides);
  const [edgeTrim, setEdgeTrim] = useState<number[]>(initialEdgeTrim ?? [0, 0, 0, 0]);
  const [snapMargin, setSnapMargin] = useState<number | null>(initialSnapMargin ?? null);

  // 每次打开时重置 - render-phase state adjustment
  const [prevOpen, setPrevOpen] = useState(false);
  if (open && !prevOpen) {
    setPrevOpen(true);
    setFourSides(initialEdgeTrimFourSides ?? false);
    setEdgeTrim(initialEdgeTrim ?? [0, 0, 0, 0]);
    setSnapMargin(initialSnapMargin ?? null);
  }
  if (!open && prevOpen) {
    setPrevOpen(false);
  }

  const handleOk = () => {
    onApply(edgeTrim, fourSides, snapMargin);
  };

  return (
    <Modal
      title="批量设置原片参数"
      open={open}
      onCancel={onClose}
      onOk={handleOk}
      okText="确认"
      cancelText="取消"
      width={480}
      destroyOnHidden
    >
      <div className={styles.p12px0}>
        {/* 修边量区域 */}
        <div className={styles.mb20}>
          <div className={styles.weight500}>修边量</div>
          <div className={styles.flexAlign}>
            <Switch
              size="small"
              checked={fourSides}
              onChange={(v) => {
                setFourSides(v);
                if (!v) {
                  // 切换回统一模式：用当前第一边值同步所有边
                  setEdgeTrim((prev) => [prev[0]!, prev[0]!, prev[0]!, prev[0]!]);
                }
              }}
            />
            <span className={styles.colored}>四边分别配置</span>
          </div>
          {fourSides ? (
            <Space size={8}>
              {SIDES.map((side, idx) => (
                <span key={side} className={styles.inlineFlex}>
                  <span className={styles.colored2}>{SIDE_LABELS[side]}</span>
                  <InputNumber
                    style={inputStyle}
                    min={0}
                    value={edgeTrim[idx] ?? 0}
                    onChange={(v) => {
                      const next = [...edgeTrim];
                      next[idx] = v ?? 0;
                      setEdgeTrim(next);
                    }}
                  />
                </span>
              ))}
            </Space>
          ) : (
            <InputNumber
              style={inputStyle}
              min={0}
              value={edgeTrim[0]}
              onChange={(v) => {
                const val = v ?? 0;
                setEdgeTrim([val, val, val, val]);
              }}
            />
          )}
        </div>

        {/* 掰边量区域 */}
        <div>
          <div className={styles.weight500}>掰边量</div>
          <InputNumber
            style={inputStyle}
            min={0}
            value={snapMargin}
            onChange={(v) => setSnapMargin(v)}
          />
        </div>
      </div>
    </Modal>
  );
}
