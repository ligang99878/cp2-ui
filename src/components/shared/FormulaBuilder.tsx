import { validateFormulaSyntax, formulaToDisplay, extractDependencies } from '@pane/shared';
import { Tag, designTokens } from '@pane/web-core';
import { Input, Tooltip, Typography, Button, Select } from 'antd';
import React, { useMemo, useCallback, useState } from 'react';

import { EditorCard, EDITOR_SECTION_STYLE, EDITOR_FOOTER_STYLE, EDITOR_ERROR_FOOTER_STYLE } from './EditorCard';
import styles from './FormulaBuilder.module.css';

const { Text } = Typography;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface FormulaCharacteristic {
  code: string;
  name: string;
  role?: string;
}

/** BOM 物料段位（用于 ${BOM_LINE:segment} 宏引用） */
export interface BomSegmentRef {
  segment: string;
  /** 显示标签，默认使用 segment + "物料" */
  label?: string;
}

export interface FormulaBuilderProps {
  value?: string;
  onChange?: (v: string) => void;
  /** 可用属性列表（点击标签插入变量引用） */
  characteristics?: FormulaCharacteristic[];
  /** 可用 BOM 物料段位（点击标签插入 ${BOM_LINE:segment} 宏） */
  bomSegments?: BomSegmentRef[];
  placeholder?: string;
  /** TextArea 行数，默认 2 */
  rows?: number;
  /** 显示变量+运算工具栏，默认 true */
  showToolbar?: boolean;
  /** 显示运算符/函数行，默认 true */
  showOperatorRow?: boolean;
  /** 显示预览+校验底栏，默认 true */
  showPreview?: boolean;
  disabled?: boolean;
  /** React 19 ref 作为普通 prop 传递，用于外部在光标处插入变量 */
  ref?: React.Ref<FormulaBuilderRef>;
}

/** 通过 ref 暴露的 imperative API */
export interface FormulaBuilderRef {
  /** 在公式输入框当前光标位置插入文本 */
  insertAtCursor: (text: string) => void;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const OPERATORS = [
  { label: '+', insert: ' + ' },
  { label: '-', insert: ' - ' },
  { label: '\u00d7', insert: ' * ' },
  { label: '\u00f7', insert: ' / ' },
  { label: '^', insert: ' ^ ' },
  { label: '(', insert: '(' },
  { label: ')', insert: ')' },
  { label: ',', insert: ', ' },
];

const FUNCTIONS = [
  { label: 'ROUND(x, n)', value: 'ROUND', desc: '四舍五入' },
  { label: 'ABS(x)', value: 'ABS', desc: '绝对值' },
  { label: 'MAX(a, b)', value: 'MAX', desc: '最大值' },
  { label: 'MIN(a, b)', value: 'MIN', desc: '最小值' },
  { label: 'IF(条件, 是, 否)', value: 'IF', desc: '条件判断' },
  { label: 'CONVERT_UNIT(x)', value: 'CONVERT_UNIT', desc: '单位换算' },
  { label: 'CONCAT(a, b, ...)', value: 'CONCAT', desc: '文本拼接' },
  { label: 'JOIN(分隔符, a, b, ...)', value: 'JOIN', desc: '文本连接' },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function FormulaBuilder({
  value = '',
  onChange,
  characteristics = [],
  bomSegments = [],
  placeholder,
  rows = 2,
  showToolbar = true,
  showOperatorRow = true,
  showPreview = true,
  disabled = false,
  ref,
}: FormulaBuilderProps) {
  const [lastCursorPos, setLastCursorPos] = useState<number>(0);

  // ── Insert at cursor ──
  const insertAtCursor = useCallback((text: string) => {
    const pos = lastCursorPos;
    const before = value.slice(0, pos);
    const after = value.slice(pos);
    const newValue = before + text + after;
    onChange?.(newValue);
    setLastCursorPos(pos + text.length);
  }, [value, onChange, lastCursorPos]);

  React.useImperativeHandle(ref, () => ({ insertAtCursor }), [insertAtCursor]);

  const handleCursorChange = useCallback((e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    setLastCursorPos((e.target as HTMLTextAreaElement).selectionStart);
  }, []);

  // ── Used variables (for highlight) ──
  const usedVars = useMemo(() => (value ? extractDependencies(value) : []), [value]);

  // ── Used BOM segments (for highlight) ──
  const usedSegments = useMemo(() => {
    if (!value) return new Set<string>();
    const segs = new Set<string>();
    const re = /\$\{BOM_LINE:([^}]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(value)) !== null) segs.add(m[1]!.trim());
    return segs;
  }, [value]);

  // ── Validation ──
  const validation = useMemo(() => {
    if (!value) return null;
    return validateFormulaSyntax(value);
  }, [value]);

  // ── Preview: code → name ──
  const preview = useMemo(() => {
    if (!value) return '';
    const nameMap: Record<string, string> = {};
    for (const c of characteristics) nameMap[c.code] = c.name;
    for (const s of bomSegments) nameMap[`BOM_LINE:${s.segment}`] = s.label ?? `${s.segment}物料`;
    return formulaToDisplay(value, nameMap);
  }, [value, characteristics, bomSegments]);

  const hasChars = characteristics.length > 0;
  const hasSegments = bomSegments.length > 0;
  const defaultPlaceholder = hasChars || hasSegments
    ? '点击上方属性标签插入变量，或直接输入公式'
    : '输入公式，如: ${width_mm} * ${height_mm} / 1000000';

  return (
    <EditorCard>
      {/* Toolbar row 1: Characteristics */}
      {showToolbar && hasChars && (
        <div style={{
          ...EDITOR_SECTION_STYLE,
          display: 'flex', alignItems: 'center', gap: designTokens.spacing02, flexWrap: 'wrap',
        }}>
          <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption, flexShrink: 0 }}>属性:</Text>
          {characteristics.map((c) => (
            <Tooltip key={c.code} title={`${c.code}${c.role ? ` [${c.role}]` : ''}`}>
              <Tag
                color={usedVars.includes(c.code) ? 'blue' : 'default'}
                style={{ cursor: disabled ? 'default' : 'pointer', borderRadius: designTokens.borderRadius, margin: 0, fontSize: designTokens.fontSizeCaption, lineHeight: designTokens.lineHeightBody }}
                onClick={disabled ? undefined : () => insertAtCursor(`\${${c.code}}`)}
              >
                {c.name}
              </Tag>
            </Tooltip>
          ))}
        </div>
      )}

      {/* Toolbar row 1b: BOM Segments */}
      {showToolbar && hasSegments && (
        <div style={{
          ...EDITOR_SECTION_STYLE,
          display: 'flex', alignItems: 'center', gap: designTokens.spacing02, flexWrap: 'wrap',
        }}>
          <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption, flexShrink: 0 }}>物料:</Text>
          {bomSegments.map((s) => (
            <Tooltip key={s.segment} title={`\${BOM_LINE:${s.segment}} — 引用该段位选配物料名`}>
              <Tag
                color={usedSegments.has(s.segment) ? 'green' : 'default'}
                style={{ cursor: disabled ? 'default' : 'pointer', borderRadius: designTokens.borderRadius, margin: 0, fontSize: designTokens.fontSizeCaption, lineHeight: designTokens.lineHeightBody }}
                onClick={disabled ? undefined : () => insertAtCursor(`\${BOM_LINE:${s.segment}}`)}
              >
                {s.label ?? `${s.segment}物料`}
              </Tag>
            </Tooltip>
          ))}
        </div>
      )}

      {/* Toolbar row 2: Operators + Functions */}
      {showToolbar && showOperatorRow && (
        <div style={{
          ...EDITOR_SECTION_STYLE,
          display: 'flex', alignItems: 'center', gap: designTokens.spacing02, flexWrap: 'wrap',
        }}>
          <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption, flexShrink: 0 }}>运算:</Text>
          {OPERATORS.map((op) => (
            <Button
              key={op.label}
              type="text"
              size="small"
              disabled={disabled}
              style={{ minWidth: 26, padding: '0 4px', fontFamily: designTokens.fontFamilyMono, fontWeight: designTokens.fontWeightSemibold, fontSize: designTokens.fontSizeCaption }}
              onClick={() => insertAtCursor(op.insert)}
            >
              {op.label}
            </Button>
          ))}
          <div style={{ width: 1, height: 16, background: designTokens.borderSubtle, margin: '0 2px', flexShrink: 0 }} />
          <Select
            size="small"
            placeholder="函数"
            className={styles.styled}
            value={undefined}
            disabled={disabled}
            onSelect={(fn) => { if (fn) insertAtCursor(`${fn}(`); }}
            options={FUNCTIONS.map((f) => ({ label: `${f.value}() ${f.desc}`, value: f.value }))}
          />
        </div>
      )}

      {/* TextArea */}
      <Input.TextArea
        value={value}
        onChange={(e) => {
          onChange?.(e.target.value);
          setLastCursorPos(e.target.selectionStart ?? (e.target.value?.length ?? 0));
        }}
        onSelect={handleCursorChange}
        onClick={handleCursorChange}
        onKeyUp={handleCursorChange}
        rows={rows}
        disabled={disabled}
        placeholder={placeholder ?? defaultPlaceholder}
        style={{ fontFamily: designTokens.fontFamilyMono, border: 'none', borderRadius: 0, resize: 'none', boxShadow: designTokens.shadowNone }}
      />

      {/* Preview + Validation */}
      {showPreview && value && (
        <div style={{
          ...(validation?.valid === false ? EDITOR_ERROR_FOOTER_STYLE : EDITOR_FOOTER_STYLE),
          borderTop: `1px solid ${designTokens.borderSubtle}`,
          display: 'flex', alignItems: 'center', gap: designTokens.spacing03,
        }}>
          {validation?.valid === false ? (
            <Text type="danger" style={{ fontSize: designTokens.fontSizeCaption }}>{validation.error}</Text>
          ) : (
            <Text type="secondary" style={{ fontSize: designTokens.fontSizeCaption }}>预览: {preview}</Text>
          )}
        </div>
      )}
    </EditorCard>
  );
}
