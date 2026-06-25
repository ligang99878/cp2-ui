import type { FieldDef } from '@pane/shared';

export type FilterTagField = Pick<FieldDef, 'name' | 'label'> & Partial<Pick<FieldDef, 'type' | 'list' | 'options'>>;

/** AG Grid filter model entry - shape varies by filter type */
export interface AgGridFilterModelEntry {
  filterType?: string;
  type?: string;
  filter?: string | number | null;
  filterTo?: string | number | null;
  dateFrom?: string;
  dateTo?: string;
  values?: (string | number)[];
  operator?: string;
  conditions?: AgGridFilterModelEntry[];
  condition1?: AgGridFilterModelEntry;
  condition2?: AgGridFilterModelEntry;
}

/**
 * Convert AG Grid filter model to flat query params for server-side filtering.
 *
 * Mapping rules:
 * - Text filter → { fieldName: filterValue } (contains/equals)
 * - Number filter equals → { fieldName: value }
 * - Number filter range → { fieldNameGte: value, fieldNameLte: value }
 * - Date filter range → { fieldNameStart: dateFrom, fieldNameEnd: dateTo }
 * - Enum (custom) → { fieldName: 'val1,val2' } (comma-separated for 'in' strategy)
 */
export function filterModelToParams(
  filterModel: Record<string, AgGridFilterModelEntry>,
  fields: FieldDef[],
): Record<string, unknown> {
  const params: Record<string, unknown> = {};

  if (!filterModel) return params;

  for (const [fieldName, model] of Object.entries(filterModel)) {
    if (!model) continue;

    const _field = fields.find((f) => f.name === fieldName);

    // Custom enum filter (has `values` array)
    if (model.values && Array.isArray(model.values)) {
      if (model.values.length > 0) {
        params[fieldName] = model.values.join(',');
      }
      continue;
    }

    const filterType = model.filterType || model.type;

    switch (filterType) {
      case 'text': {
        // AG Grid text filter model: { filterType: 'text', type: 'contains'|'equals', filter: string }
        if (model.filter != null && model.filter !== '') {
          params[fieldName] = model.filter;
        }
        break;
      }

      case 'number': {
        // AG Grid number filter model
        const numType = model.type as string;
        if (numType === 'equals' && model.filter != null) {
          params[fieldName] = model.filter;
        } else if (numType === 'greaterThan' && model.filter != null) {
          params[`${fieldName}Gte`] = model.filter;
        } else if (numType === 'lessThan' && model.filter != null) {
          params[`${fieldName}Lte`] = model.filter;
        } else if (numType === 'inRange') {
          if (model.filter != null) params[`${fieldName}Gte`] = model.filter;
          if (model.filterTo != null) params[`${fieldName}Lte`] = model.filterTo;
        } else if (numType === 'greaterThanOrEqual' && model.filter != null) {
          params[`${fieldName}Gte`] = model.filter;
        } else if (numType === 'lessThanOrEqual' && model.filter != null) {
          params[`${fieldName}Lte`] = model.filter;
        }
        break;
      }

      case 'date': {
        // AG Grid date filter model: { filterType: 'date', type: ..., dateFrom: string, dateTo: string }
        const dateType = model.type as string;
        if (dateType === 'equals' && model.dateFrom) {
          params[`${fieldName}Start`] = model.dateFrom;
          params[`${fieldName}End`] = model.dateFrom;
        } else if (dateType === 'inRange') {
          if (model.dateFrom) params[`${fieldName}Start`] = model.dateFrom;
          if (model.dateTo) params[`${fieldName}End`] = model.dateTo;
        } else if (dateType === 'greaterThan' && model.dateFrom) {
          params[`${fieldName}Start`] = model.dateFrom;
        } else if (dateType === 'lessThan' && model.dateFrom) {
          params[`${fieldName}End`] = model.dateFrom;
        }
        break;
      }

      default: {
        // Fallback: if model has a `filter` value, pass it directly
        if (model.filter != null && model.filter !== '') {
          params[fieldName] = model.filter;
        }
        break;
      }
    }
  }

  return params;
}

// ── Column filter tags ──────────────────────────────────────────────

export interface ColumnFilterTag {
  id?: string;
  fieldName: string;
  label: string;
  description: string;
  conditionIndex?: number;
  logicalOperator?: 'AND' | 'OR';
}

/** Format a date string (ISO or YYYY-MM-DD ...) to YYYY-MM-DD for display */
function formatDate(raw: string): string {
  if (!raw) return '';
  return raw.slice(0, 10);
}

function formatValue(value: string | number | null | undefined): string {
  return value == null ? '' : String(value);
}

function formatEnumValues(model: AgGridFilterModelEntry, field: FilterTagField | undefined): string | undefined {
  if (!model.values || !Array.isArray(model.values) || model.values.length === 0) return undefined;
  const options = field?.options ?? field?.list?.filterOptions;
  const labels = model.values.map((value) => {
    const option = options?.find((item) => String(item.value) === String(value));
    return option?.label ?? String(value);
  });
  return `等于 ${labels.join('、')}`;
}

function formatTextCondition(model: AgGridFilterModelEntry): string | undefined {
  if (model.filter == null || model.filter === '') return undefined;
  const value = formatValue(model.filter);
  switch (model.type) {
    case 'equals':
      return `等于 ${value}`;
    case 'notEqual':
      return `不等于 ${value}`;
    case 'notContains':
      return `不包含 ${value}`;
    case 'startsWith':
      return `开头是 ${value}`;
    case 'endsWith':
      return `结尾是 ${value}`;
    case 'contains':
    default:
      return `包含 ${value}`;
  }
}

function formatNumberCondition(model: AgGridFilterModelEntry): string | undefined {
  const value = formatValue(model.filter);
  const valueTo = formatValue(model.filterTo);
  switch (model.type) {
    case 'equals':
      return model.filter != null ? `等于 ${value}` : undefined;
    case 'notEqual':
      return model.filter != null ? `不等于 ${value}` : undefined;
    case 'greaterThan':
      return model.filter != null ? `大于 ${value}` : undefined;
    case 'greaterThanOrEqual':
      return model.filter != null ? `大于等于 ${value}` : undefined;
    case 'lessThan':
      return model.filter != null ? `小于 ${value}` : undefined;
    case 'lessThanOrEqual':
      return model.filter != null ? `小于等于 ${value}` : undefined;
    case 'inRange':
      return `介于 ${value} 到 ${valueTo}`;
    default:
      return model.filter != null ? `等于 ${value}` : undefined;
  }
}

function formatDateCondition(model: AgGridFilterModelEntry): string | undefined {
  const value = formatDate(model.dateFrom ?? '');
  const valueTo = formatDate(model.dateTo ?? '');
  switch (model.type) {
    case 'equals':
      return model.dateFrom ? `等于 ${value}` : undefined;
    case 'notEqual':
      return model.dateFrom ? `不等于 ${value}` : undefined;
    case 'greaterThan':
      return model.dateFrom ? `晚于 ${value}` : undefined;
    case 'lessThan':
      return model.dateFrom ? `早于 ${value}` : undefined;
    case 'inRange':
      return `介于 ${value} 到 ${valueTo}`;
    default:
      return model.dateFrom ? `等于 ${value}` : undefined;
  }
}

function formatSingleCondition(
  model: AgGridFilterModelEntry,
  field: FilterTagField | undefined,
  fallbackFilterType: string | undefined,
): string | undefined {
  const enumDescription = formatEnumValues(model, field);
  if (enumDescription) return enumDescription;

  const filterType = model.filterType || fallbackFilterType || model.type;

  switch (filterType) {
    case 'text':
      return formatTextCondition(model);
    case 'number':
      return formatNumberCondition(model);
    case 'date':
      return formatDateCondition(model);
    default:
      if (model.filter == null || model.filter === '') return undefined;
      return `等于 ${formatValue(model.filter)}`;
  }
}

function getCombinedConditions(model: AgGridFilterModelEntry): AgGridFilterModelEntry[] {
  if (model.conditions && Array.isArray(model.conditions)) {
    return model.conditions.filter((condition) => !!condition);
  }

  return [model.condition1, model.condition2].filter((condition): condition is AgGridFilterModelEntry => !!condition);
}

function getLogicalOperator(model: AgGridFilterModelEntry): 'AND' | 'OR' {
  return model.operator === 'OR' ? 'OR' : 'AND';
}

function withInheritedFilterType(
  condition: AgGridFilterModelEntry,
  parent: AgGridFilterModelEntry,
): AgGridFilterModelEntry {
  if (condition.filterType || !parent.filterType) return condition;
  return { ...condition, filterType: parent.filterType };
}

/**
 * Convert AG Grid filter model to an array of human-readable tag descriptors.
 *
 * Each active column filter produces one or more tags showing `{列名}: {条件描述}`.
 * Combined filters add a leading `且` / `或` from the second condition onward.
 */
export function filterModelToTags(
  filterModel: Record<string, AgGridFilterModelEntry>,
  fields: readonly FilterTagField[],
): ColumnFilterTag[] {
  const tags: ColumnFilterTag[] = [];

  if (!filterModel) return tags;

  for (const [fieldName, model] of Object.entries(filterModel)) {
    if (!model) continue;

    const field = fields.find((f) => f.name === fieldName);
    const label = field?.label || (fieldName.startsWith('ext_') ? fieldName.slice(4) : fieldName);
    const combinedConditions = getCombinedConditions(model);

    if (combinedConditions.length > 0) {
      const logicalOperator = getLogicalOperator(model);
      combinedConditions.forEach((condition, conditionIndex) => {
        const completeCondition = withInheritedFilterType(condition, model);
        const singleDescription = formatSingleCondition(completeCondition, field, model.filterType);
        if (!singleDescription) return;
        const prefix = conditionIndex === 0 ? '' : logicalOperator === 'OR' ? '或' : '且';
        const description = `${prefix}${label}: ${singleDescription}`;
        tags.push({
          id: `${fieldName}:${conditionIndex}:${description}`,
          fieldName,
          label,
          description,
          conditionIndex,
          logicalOperator,
        });
      });
      continue;
    }

    const singleDescription = formatSingleCondition(model, field, undefined);
    if (!singleDescription) continue;
    const description = `${label}: ${singleDescription}`;
    tags.push({ id: `${fieldName}:single:${description}`, fieldName, label, description });
  }

  return tags;
}

export function removeFilterTagFromModel(
  filterModel: Record<string, AgGridFilterModelEntry>,
  tag: ColumnFilterTag,
): Record<string, AgGridFilterModelEntry> {
  const nextModel = { ...filterModel };
  const currentModel = nextModel[tag.fieldName];

  if (!currentModel || tag.conditionIndex == null) {
    delete nextModel[tag.fieldName];
    return nextModel;
  }

  const combinedConditions = getCombinedConditions(currentModel).map((condition) => withInheritedFilterType(condition, currentModel));
  if (combinedConditions.length === 0 || tag.conditionIndex < 0 || tag.conditionIndex >= combinedConditions.length) {
    delete nextModel[tag.fieldName];
    return nextModel;
  }

  const remainingConditions = combinedConditions.filter((_, index) => index !== tag.conditionIndex);
  if (remainingConditions.length === 0) {
    delete nextModel[tag.fieldName];
  } else if (remainingConditions.length === 1) {
    nextModel[tag.fieldName] = remainingConditions[0]!;
  } else {
    nextModel[tag.fieldName] = {
      ...currentModel,
      conditions: remainingConditions,
      condition1: undefined,
      condition2: undefined,
    };
  }

  return nextModel;
}
