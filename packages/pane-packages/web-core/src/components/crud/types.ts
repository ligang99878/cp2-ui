/**
 * CRUD 通用类型定义
 *
 * 从 crud-pro/ProCrudPage.tsx 迁移而来，
 * 消除对 @ant-design/pro-components 的类型依赖。
 */

import type { ReactNode } from 'react';

type AnyRecord = Record<string, unknown>;

export interface CrudAction {
  key: string;
  label: string;
  danger?: boolean;
  scope?: 'both' | 'row' | 'toolbar';
  confirm?: string | ((records: AnyRecord[]) => string);
  hidden?: (record: AnyRecord) => boolean;
  onClick?: (records: AnyRecord[]) => void | Promise<void>;
  type?: 'create' | 'edit' | 'delete';
  buttonType?: 'primary' | 'default' | 'dashed' | 'text' | 'link';
  singleOnly?: boolean;
  /** When true, toolbar button is disabled unless ALL selected rows pass the hidden check */
  requireAllSelected?: boolean;
  icon?: ReactNode;
}

/** Column renderer function signature — shared by table columns and detail renderers */
export type ColumnRendererFn = (value: unknown, record: AnyRecord) => ReactNode;

/** Column renderers map — keyed by field name */
export type ColumnRenderers = Record<string, ColumnRendererFn>;

/** Backward-compat alias for CrudAction (old ProCrudListPage naming) */
export type ProCrudAction = CrudAction;
