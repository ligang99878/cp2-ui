import type { EntityMeta, FieldDef } from '@pane/shared';

interface PrismaQueryResult {
  where: Record<string, unknown>;
  skip: number;
  take: number;
  orderBy: Record<string, string>;
}

/**
 * Build a Prisma `findMany` query from entity metadata and incoming request params.
 *
 * Handles: soft-delete base filter, global search, per-field filters,
 * pagination, and sorting — all driven by the metadata definition.
 */
export function buildPrismaQuery(
  meta: EntityMeta,
  params: Record<string, unknown>,
  /** Optional additional WHERE clause (e.g. from data filter for row-level permissions). */
  additionalWhere?: Record<string, unknown>,
): PrismaQueryResult {
  const page = Number(params.page) || 1;
  const pageSize = Number(params.pageSize) || meta.defaultPageSize || 10;
  const search = params.search as string | undefined;
  const sortBy = params.sortBy as string | undefined;
  const sortOrder = (params.sortOrder as string) || meta.defaultSort?.order || 'desc';

  // ── base where ──────────────────────────────────────────────────
  const AND: Record<string, unknown>[] = [];

  // ── global search ───────────────────────────────────────────────
  if (search) {
    const searchableFields = meta.fields.filter((f) => f.search?.searchable);
    if (searchableFields.length > 0) {
      AND.push({
        OR: searchableFields.map((f) => ({
          [f.name]: { contains: search, mode: 'insensitive' },
        })),
      });
    }
  }

  // ── per-field filters ───────────────────────────────────────────
  for (const field of meta.fields) {
    const strategy = field.search?.filterStrategy;
    if (!strategy) continue;

    const value = params[field.name];
    if (value === undefined || value === null || value === '') continue;

    switch (strategy) {
      case 'contains':
        AND.push({ [field.name]: { contains: value, mode: 'insensitive' } });
        break;
      case 'equals': {
        // Query params arrive as strings; Prisma needs the correct type.
        let eqVal: unknown = value;
        if (field.type === 'boolean') {
          // Boolean fields: convert string 'true'/'false' to actual boolean
          eqVal = String(value).toLowerCase() === 'true';
        } else if (
          field.type === 'number' ||
          field.switchConfig != null
        ) {
          // Numeric fields: Int columns / switch config
          eqVal = String(value).match(/^\d+$/) ? Number(value) : value;
        }
        AND.push({ [field.name]: eqVal });
        break;
      }
      case 'in': {
        const arr = Array.isArray(value)
          ? value
          : String(value).split(',').filter(Boolean);
        if (arr.length > 0) {
          AND.push({ [field.name]: { in: arr } });
        }
        break;
      }
      case 'relation': {
        const rel = field.relation;
        if (!rel?.through || !rel.foreignKey) break;
        const arr = Array.isArray(value) ? value : [value];
        if (arr.length > 0) {
          AND.push({
            [rel.through]: {
              some: { [rel.foreignKey]: { in: arr } },
            },
          });
        }
        break;
      }
    }
  }

  // ── date range filters (fieldNameStart / fieldNameEnd) ────────────
  for (const field of meta.fields) {
    if (field.type !== 'date') continue;
    const startVal = params[field.name + 'Start'];
    const endVal = params[field.name + 'End'];
    if (startVal != null && startVal !== '') {
      AND.push({ [field.name]: { gte: new Date(startVal as string) } });
    }
    if (endVal != null && endVal !== '') {
      AND.push({ [field.name]: { lte: new Date(endVal as string) } });
    }
  }

  // ── number range filters (fieldNameGte / fieldNameLte) ────────────
  for (const field of meta.fields) {
    if (field.type !== 'number') continue;
    const gteVal = params[field.name + 'Gte'];
    const lteVal = params[field.name + 'Lte'];
    if (gteVal != null && gteVal !== '') {
      AND.push({ [field.name]: { gte: Number(gteVal) } });
    }
    if (lteVal != null && lteVal !== '') {
      AND.push({ [field.name]: { lte: Number(lteVal) } });
    }
  }

  const where: Record<string, unknown> = {};
  if (AND.length > 0) {
    where.AND = AND;
  }

  // Merge additional WHERE clause from data filters (row-level permissions)
  if (additionalWhere && Object.keys(additionalWhere).length > 0) {
    const existing = (where.AND as Record<string, unknown>[] | undefined) || [];
    where.AND = [...existing, additionalWhere];
  }

  // ── sorting ─────────────────────────────────────────────────────
  const sortableNames = getSortableFieldNames(meta);
  const effectiveSortBy =
    sortBy && sortableNames.includes(sortBy) ? sortBy : meta.defaultSort?.field || 'createdAt';
  const orderBy = { [effectiveSortBy]: sortOrder };

  return {
    where,
    skip: (page - 1) * pageSize,
    take: pageSize,
    orderBy,
  };
}

/**
 * Extract the list of sortable field names from entity metadata.
 * Useful for DTO validation of `sortBy` values.
 */
export function getSortableFieldNames(meta: EntityMeta): string[] {
  return meta.fields.filter((f: FieldDef) => f.list?.sortable).map((f: FieldDef) => f.name);
}
