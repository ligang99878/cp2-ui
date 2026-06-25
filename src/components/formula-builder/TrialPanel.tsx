import { PlayCircleOutlined } from '@ant-design/icons';
import { Space, StackList, designTokens } from '@pane/web-core';
import { Button, InputNumber, Alert, Typography } from 'antd';
import React, { useState, useMemo } from 'react';

import styles from './TrialPanel.module.css';
import { serializeTokens } from './formula-serializer';
import type { FormulaToken } from './types';

import { useFormulaTrialMutation } from '@/hooks/useFormulaBuilderQueries';


const { Text } = Typography;

interface Props {
  tokens: FormulaToken[];
  disabled?: boolean;
}

export function TrialPanel({ tokens, disabled }: Props) {
  // 从 tokens 中提取所有字段变量
  const fieldVars = useMemo(() => {
    const seen = new Set<string>();
    const vars: { code: string; label: string; unit?: string }[] = [];
    for (const t of tokens) {
      if (t.kind === 'field' && !seen.has(t.code)) {
        seen.add(t.code);
        vars.push({ code: t.code, label: t.label, unit: t.unit });
      }
    }
    return vars;
  }, [tokens]);

  const [varValues, setVarValues] = useState<Record<string, number>>({});
  const [result, setResult] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const trialMutation = useFormulaTrialMutation();

  const handleCalc = () => {
    if (tokens.length === 0) {
      setError('公式为空');
      return;
    }

    setError(null);
    setResult(null);

    const formula = serializeTokens(tokens);
    const variables: Record<string, number> = {};
    for (const v of fieldVars) {
      variables[v.code] = varValues[v.code] ?? 0;
    }

    trialMutation.mutate(
      { formula, variables },
      {
        onSuccess: (data) => {
          if (data.error) {
            setError(data.error);
          } else {
            setResult(data.result);
          }
        },
        onError: (err) => {
          setError(err instanceof Error ? err.message : '试算请求失败');
        },
      },
    );
  };

  if (fieldVars.length === 0 && tokens.length === 0) {
    return (
      <div style={{ padding: '8px 0', color: designTokens.textHelper, fontSize: designTokens.fontSizeCaption }}>
        构建公式后可进行试算验证
      </div>
    );
  }

  return (
    <StackList>
      <div style={{ display: 'flex', alignItems: 'center', gap: designTokens.spacing03, flexWrap: 'wrap' }}>
        <Text strong style={{ fontSize: designTokens.fontSizeCaption, flexShrink: 0 }}>试算：</Text>
        {fieldVars.map((v) => (
          <Space key={v.code} size={2} style={{ marginRight: designTokens.spacing03 }}>
            <Text style={{ fontSize: designTokens.fontSizeCaption, whiteSpace: 'nowrap' }}>
              {v.label}{v.unit ? `(${v.unit})` : ''}=
            </Text>
            <InputNumber
              size="small"
              className={styles.w80}
              placeholder="0"
              value={varValues[v.code] ?? undefined}
              onChange={(val) => setVarValues((prev) => ({ ...prev, [v.code]: val ?? 0 }))}
              disabled={disabled}
            />
          </Space>
        ))}

        <Button
          type="primary"
          size="small"
          icon={<PlayCircleOutlined />}
          onClick={handleCalc}
          loading={trialMutation.isPending}
          disabled={disabled || tokens.length === 0}
        >
          计算
        </Button>

        {result !== null && (
          <Text strong style={{ fontSize: designTokens.fontSizeBody, color: designTokens.supportSuccess, marginLeft: designTokens.spacing03 }}>
            = {result}
          </Text>
        )}
      </div>

      {error && (
        <Alert type="error" title={error} showIcon className={styles.p4px12px} />
      )}
    </StackList>
  );
}
