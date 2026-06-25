import type { EntityMeta, FieldDef, InputType } from '../types/entity-meta.types';

const TYPE_TO_INPUT: Record<string, InputType> = {
  string: 'text',
  number: 'number',
  boolean: 'switch',
  date: 'date',
  enum: 'select',
  relation: 'multiselect',
};

function applyFieldDefaults(field: FieldDef): FieldDef {
  return {
    ...field,
    inputType: field.inputType ?? TYPE_TO_INPUT[field.type] ?? 'text',
    list: { show: false, ...field.list },
    form: { showInCreate: true, showInEdit: true, ...field.form },
    detail: { show: true, ...field.detail },
    search: { searchable: false, ...field.search },
  };
}

/**
 * Define an entity metadata with smart defaults applied.
 * Pure function — no runtime deps.
 */
export function defineEntity(meta: EntityMeta): EntityMeta {
  return {
    defaultSort: { field: 'createdAt', order: 'desc' },
    defaultPageSize: 10,
    features: { detail: true, create: true, edit: true, delete: true },
    ...meta,
    fields: meta.fields.map(applyFieldDefaults),
  };
}

/**
 * Extract sortable field names from an entity metadata definition.
 */
export function getSortableFields(meta: EntityMeta): string[] {
  return meta.fields
    .filter((f) => f.list?.sortable)
    .map((f) => f.name);
}
