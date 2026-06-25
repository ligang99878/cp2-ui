/**
 * FormulaSandbox — 独立公式测试沙箱
 *
 * 无需 BOM 上下文，直接输入公式 + 变量值 → 即时验证语法 + 求值。
 */

import { PlayCircleOutlined, PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import {
  validateFormulaSyntax,
  evaluateFormula,
  formulaToDisplay,
  extractDependencies,
} from '@pane/shared';
import { Space, StackList, Tag, designTokens } from '@pane/web-core';
import { Button, Input, Typography, Alert } from 'antd';
import React, { useState, useMemo } from 'react';

import styles from './formula-sandbox.module.css';

const { Text } = Typography;
const { TextArea } = Input;

interface Variable {
  key: string;
  name: string;
  value: string;
}

export default function FormulaSandbox() {
  const [formula, setFormula] = useState('');
  const [variables, setVariables] = useState<Variable[]>([]);
  const [evalResult, setEvalResult] = useState<{
    success: boolean;
    value?: number | string;
    error?: string;
  } | null>(null);

  // 实时语法验证
  const syntaxResult = useMemo(() => {
    if (!formula.trim()) return null;
    return validateFormulaSyntax(formula);
  }, [formula]);

  // 提取公式中引用的变量名
  const referencedVars = useMemo(() => {
    if (!formula.trim()) return [];
    return extractDependencies(formula);
  }, [formula]);

  // 公式展示（中文名替换）
  const displayFormula = useMemo(() => {
    if (!formula.trim()) return '';
    const map: Record<string, string> = {};
    for (const v of variables) {
      if (v.name && v.key) map[v.name] = v.key || v.name;
    }
    return formulaToDisplay(formula, map);
  }, [formula, variables]);

  // 从公式中自动填充缺失变量
  const handleAutoFillVars = () => {
    const existing = new Set(variables.map((v) => v.name));
    const missing = referencedVars.filter((v) => !existing.has(v));
    if (missing.length > 0) {
      setVariables((prev) => [
        ...prev,
        ...missing.map((name) => ({
          key: crypto.randomUUID().slice(0, 8),
          name,
          value: '0',
        })),
      ]);
    }
  };

  const handleAddVar = () => {
    setVariables((prev) => [
      ...prev,
      { key: crypto.randomUUID().slice(0, 8), name: '', value: '0' },
    ]);
  };

  const handleRemoveVar = (key: string) => {
    setVariables((prev) => prev.filter((v) => v.key !== key));
  };

  const handleVarChange = (key: string, field: 'name' | 'value', val: string) => {
    setVariables((prev) =>
      prev.map((v) => (v.key === key ? { ...v, [field]: val } : v)),
    );
  };

  const handleEvaluate = () => {
    if (!formula.trim()) return;
    const vars: Record<string, number | string | null> = {};
    for (const v of variables) {
      if (!v.name) continue;
      const num = Number(v.value);
      vars[v.name] = isNaN(num) ? v.value : num;
    }
    const result = evaluateFormula(formula, vars);
    setEvalResult(result);
  };

  return (
    <div className={styles.flexCol}>
      {/* 公式输入 */}
      <div style={{ marginBottom: designTokens.spacing04 }}>
        <Text strong style={{ fontSize: designTokens.fontSizeBody, display: 'block', marginBottom: designTokens.spacing03 }}>
          公式表达式
        </Text>
        <TextArea
          value={formula}
          onChange={(e) => { setFormula(e.target.value); setEvalResult(null); }}
          placeholder='输入公式，如 (${width_mm} * ${height_mm}) / 1000000'
          autoSize={{ minRows: 2, maxRows: 6 }}
          style={{ fontFamily: 'monospace', fontSize: designTokens.fontSizeBody }}
        />
        {/* 语法验证状态 */}
        {syntaxResult && (
          <div style={{ marginTop: designTokens.spacing02 }}>
            {syntaxResult.valid ? (
              <Tag color="green" style={{ fontSize: designTokens.fontSizeCaption }}>语法正确</Tag>
            ) : (
              <Tag color="red" style={{ fontSize: designTokens.fontSizeCaption }}>语法错误: {syntaxResult.error}</Tag>
            )}
          </div>
        )}
        {/* 公式展示 */}
        {displayFormula && (
          <div style={{
            marginTop: designTokens.spacing03,
            fontSize: designTokens.fontSizeCaption,
            color: designTokens.textSecondary,
            background: designTokens.layer01,
            padding: '4px 8px',
            borderRadius: 0,
          }}>
            展示形式: {displayFormula}
          </div>
        )}
      </div>

      {/* 变量定义 */}
      <div style={{ marginBottom: designTokens.spacing04 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03, marginBottom: designTokens.spacing03 }}>
          <Text strong style={{ fontSize: designTokens.fontSizeBody }}>变量</Text>
          <Button size="small" icon={<PlusOutlined style={{ fontSize: designTokens.fontSizeCaption }} />} onClick={handleAddVar}>
            添加
          </Button>
          {referencedVars.length > 0 && (
            <Button size="small" type="dashed" onClick={handleAutoFillVars}>
              从公式提取 ({referencedVars.length})
            </Button>
          )}
        </div>
        {variables.length === 0 ? (
          <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption }}>
            {referencedVars.length > 0
              ? `公式引用了 ${referencedVars.length} 个变量，点击"从公式提取"自动添加`
              : '暂无变量，点击"添加"或在公式中使用 ${变量名} 引用'}
          </Text>
        ) : (
          <StackList>
            {variables.map((v) => (
              <Space key={v.key} size={8} align="center">
                <Input
                  size="small"
                  placeholder="变量名"
                  value={v.name}
                  onChange={(e) => handleVarChange(v.key, 'name', e.target.value)}
                  className={styles.styled}
                  status={v.name && referencedVars.includes(v.name) ? undefined : v.name ? 'warning' : undefined}
                />
                <Text type="secondary">=</Text>
                <Input
                  size="small"
                  placeholder="值"
                  value={v.value}
                  onChange={(e) => handleVarChange(v.key, 'value', e.target.value)}
                  className={styles.styled2}
                />
                <Button
                  size="small"
                  type="text"
                  danger
                  icon={<DeleteOutlined style={{ fontSize: designTokens.fontSizeCaption }} />}
                  onClick={() => handleRemoveVar(v.key)}
                />
              </Space>
            ))}
          </StackList>
        )}
      </div>

      {/* 执行按钮 */}
      <div style={{ marginBottom: designTokens.spacing05 }}>
        <Button
          type="primary"
          icon={<PlayCircleOutlined style={{ fontSize: designTokens.fontSizeBody }} />}
          disabled={!formula.trim() || !syntaxResult?.valid}
          onClick={handleEvaluate}
        >
          执行求值
        </Button>
      </div>

      {/* 结果展示 */}
      {evalResult && (
        <div>
          <Text strong style={{ fontSize: designTokens.fontSizeBody, display: 'block', marginBottom: designTokens.spacing03 }}>
            求值结果
          </Text>
          {evalResult.success ? (
            <Alert
              type="success"
              showIcon
              title={
                <span style={{ fontFamily: 'monospace', fontSize: designTokens.fontSizeBodyLg, fontWeight: designTokens.fontWeightSemibold }}>
                  {String(evalResult.value)}
                </span>
              }
              description={`类型: ${typeof evalResult.value}`}
            />
          ) : (
            <Alert
              type="error"
              showIcon
              title="求值失败"
              description={evalResult.error}
            />
          )}
        </div>
      )}
    </div>
  );
}
