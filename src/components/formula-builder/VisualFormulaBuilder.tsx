import { DeleteOutlined, ClearOutlined } from '@ant-design/icons';
import { FormFieldGroup, Space, Spin, Modal, designTokens } from '@pane/web-core';
import { App, Button, Typography } from 'antd';
import React, { useCallback, useEffect } from 'react';

import { FieldPalette } from './FieldPalette';
import { FormulaTokenEditor } from './FormulaTokenEditor';
import { OperatorBar } from './OperatorBar';
import { TrialPanel } from './TrialPanel';
import styles from './VisualFormulaBuilder.module.css';
import { serializeTokens } from './formula-serializer';
import { validateTokens } from './formula-validator';
import type { FormulaBuilderProps, FormulaToken } from './types';
import { useFormulaFields } from './useFormulaFields';
import { useFormulaTokens } from './useFormulaTokens';


const { Text } = Typography;

interface VisualFormulaBuilderModalProps extends FormulaBuilderProps {
  open: boolean;
  onClose: () => void;
}

export function VisualFormulaBuilder({
  open,
  onClose,
  value,
  onChange,
  disabled,
  context,
  modalTitle = '公式编辑器',
}: VisualFormulaBuilderModalProps) {
  const { modal } = App.useApp();
  const {
    tokens,
    cursorIndex,
    selectedIndex,
    insertToken,
    removeAtCursor,
    removeToken,
    setCursor,
    selectToken,
    clear,
    loadFromInfix,
  } = useFormulaTokens();

  const { fieldGroups, allFields, isLoading } = useFormulaFields(context);

  // 打开时从 value 加载
  useEffect(() => {
    if (open && allFields.length > 0) {
      if (value && value.trim()) {
        loadFromInfix(value, allFields);
      } else {
        clear();
      }
    }
  }, [open, allFields, value, loadFromInfix, clear]);

  const handleInsert = useCallback(
    (token: FormulaToken) => {
      insertToken(token);
    },
    [insertToken],
  );

  const handleDelete = useCallback(() => {
    if (selectedIndex !== null) {
      removeToken(selectedIndex);
    } else {
      removeAtCursor();
    }
  }, [selectedIndex, removeToken, removeAtCursor]);

  const handleSave = () => {
    if (tokens.length === 0) {
      onChange(null);
      onClose();
      return;
    }

    const validation = validateTokens(tokens);
    if (!validation.valid) {
      modal.warning({
        title: '公式校验未通过',
        content: (
          <ul style={{ paddingLeft: designTokens.spacing06, margin: 0 }}>
            {validation.errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        ),
      });
      return;
    }

    const formula = serializeTokens(tokens);
    onChange(formula);
    onClose();
  };

  return (
    <>
    <Modal
      title={modalTitle}
      open={open}
      onCancel={onClose}
      width={516}
      destroyOnHidden
      footer={
        <div className={styles.flexJustify}>
          <Space>
            <Button
              danger
              icon={<ClearOutlined />}
              onClick={clear}
              disabled={disabled || tokens.length === 0}
            >
              清空
            </Button>
            <Button
              icon={<DeleteOutlined />}
              onClick={handleDelete}
              disabled={disabled || tokens.length === 0}
            >
              删除
            </Button>
          </Space>
          <Space>
            <Button onClick={onClose}>取消</Button>
            <Button type="primary" onClick={handleSave} disabled={disabled}>
              确定
            </Button>
          </Space>
        </div>
      }
    >
      {isLoading ? (
        <div style={{ textAlign: 'center', padding: designTokens.spacing08 }}>
          <Spin description="加载字段..." />
        </div>
      ) : (
        <FormFieldGroup>
          {/* 上方: 运算符栏 */}
          <OperatorBar onInsert={handleInsert} disabled={disabled} />

          {/* 中间: 编辑器 + 字段面板 */}
          <div style={{ display: 'flex', gap: designTokens.spacing04, minHeight: 200 }}>
            {/* 左侧: Token 编辑区 */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: designTokens.spacing03 }}>
              <FormulaTokenEditor
                tokens={tokens}
                cursorIndex={cursorIndex}
                selectedIndex={selectedIndex}
                onCursorChange={setCursor}
                onSelect={selectToken}
                onDelete={handleDelete}
              />

              {/* 公式预览 */}
              {tokens.length > 0 && (
                <div
                  style={{
                    padding: '4px 8px',
                    background: designTokens.layer01,
                    borderRadius: 0,
                    border: '1px solid designTokens.layer01',
                  }}
                >
                  <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption, fontFamily: 'monospace' }}>
                    {serializeTokens(tokens)}
                  </Text>
                </div>
              )}
            </div>

            {/* 右侧: 字段面板 */}
            <div
              style={{
                width: 220,
                borderLeft: '1px solid designTokens.layer01',
                paddingLeft: designTokens.spacing04,
                flexShrink: 0,
              }}
            >
              <div style={{ fontSize: designTokens.fontSizeCaption, fontWeight: designTokens.fontWeightMedium, marginBottom: designTokens.spacing03, color: designTokens.textSecondary }}>
                可用字段
              </div>
              <FieldPalette
                fieldGroups={fieldGroups}
                onInsert={handleInsert}
                disabled={disabled}
              />
            </div>
          </div>

          {/* 下方: 试算区域 */}
          <div
            style={{
              borderTop: '1px solid designTokens.layer01',
              paddingTop: designTokens.spacing03,
            }}
          >
            <TrialPanel tokens={tokens} disabled={disabled} />
          </div>
        </FormFieldGroup>
      )}
    </Modal>
    </>
  );
}
