"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateCode = generateCode;
const common_1 = require("@nestjs/common");
const library_1 = require("@prisma/client/runtime/library");
/**
 * 允许的物理表名白名单（防 SQL 注入）。
 * 新增物理表域时在此追加表名。
 */
const ALLOWED_TABLES = new Set([
    'items',
    'item_categories',
    'characteristics',
    'characteristic_options',
    'operation_types',
    'operations',
    'work_centers',
    'equipments',
    'boms',
    'bom_steps',
    'bom_lines',
    'units_of_measure',
    'unit_conversions',
    'warehouse_types',
    'industries',
    'item_skus',
    'sales_orders',
    'work_orders',
    'form_definitions',
    'business_partners',
    'customers',
    'tenants',
    'platform_partners',
    'subcontractors',
]);
/**
 * 没有 deleted_at 列的表（不使用软删除的表）。
 */
const TABLES_WITHOUT_SOFT_DELETE = new Set([
    'tenants',
]);
/** 校验表名和列名的合法性 */
function validateIdentifiers(tableName, codeColumn) {
    if (!ALLOWED_TABLES.has(tableName)) {
        throw new Error(`generateCode: 不允许的表名 "${tableName}"，请添加到 ALLOWED_TABLES`);
    }
    if (!/^[a-z_][a-z0-9_]*$/.test(codeColumn)) {
        throw new Error(`generateCode: 非法的列名 "${codeColumn}"`);
    }
}
/** 构建 UPDATE code_sequences 查询 */
function buildUpdateSql(tableName, codeColumn, prefixLen, prefixPattern, digitPattern, key) {
    const col = (0, library_1.raw)(`"${codeColumn}"`);
    const tbl = (0, library_1.raw)(`"${tableName}"`);
    const softDeleteClause = TABLES_WITHOUT_SOFT_DELETE.has(tableName)
        ? (0, library_1.raw)('')
        : (0, library_1.raw)('deleted_at IS NULL AND');
    return (0, library_1.sqltag) `
    UPDATE code_sequences
    SET current_value = GREATEST(
          current_value,
          COALESCE((
            SELECT MAX(NULLIF(SUBSTRING(${col} FROM ${prefixLen}::int), '')::bigint)
            FROM ${tbl}
            WHERE ${softDeleteClause} ${col} LIKE ${prefixPattern}
            AND ${col} ~ ${digitPattern}
          ), 0)
        ) + step,
        updated_at = NOW()
    WHERE key = ${key}
    RETURNING current_value
  `;
}
/** 构建 INSERT/UPSERT code_sequences 查询 */
function buildInsertSql(tableName, codeColumn, key, prefix, prefixLen, prefixPattern, digitPattern) {
    const col = (0, library_1.raw)(`"${codeColumn}"`);
    const tbl = (0, library_1.raw)(`"${tableName}"`);
    const softDeleteClause = TABLES_WITHOUT_SOFT_DELETE.has(tableName)
        ? (0, library_1.raw)('')
        : (0, library_1.raw)('deleted_at IS NULL AND');
    return (0, library_1.sqltag) `
    INSERT INTO code_sequences (id, key, prefix, current_value, step, created_at, updated_at)
    VALUES (
      gen_random_uuid(), ${key}, ${prefix},
      COALESCE((
        SELECT MAX(NULLIF(SUBSTRING(${col} FROM ${prefixLen}::int), '')::bigint)
        FROM ${tbl}
        WHERE ${softDeleteClause} ${col} LIKE ${prefixPattern}
        AND ${col} ~ ${digitPattern}
      ), 0) + 1,
      1, NOW(), NOW()
    )
    ON CONFLICT (key)
    DO UPDATE SET
      current_value = GREATEST(
        code_sequences.current_value,
        COALESCE((
          SELECT MAX(NULLIF(SUBSTRING(${col} FROM ${prefixLen}::int), '')::bigint)
          FROM ${tbl}
          WHERE ${softDeleteClause} ${col} LIKE ${prefixPattern}
          AND ${col} ~ ${digitPattern}
        ), 0)
      ) + code_sequences.step,
      updated_at = NOW()
    RETURNING current_value
  `;
}
/**
 * 基于 PostgreSQL 原子递增生成业务编号。
 * 格式：{prefix}{zero-padded sequence}，如 ITM000042
 */
async function generateCode(prisma, key, prefix, padLength = 6, tableName, codeColumn = 'code') {
    validateIdentifiers(tableName, codeColumn);
    const prefixPattern = `${prefix}%`;
    const prefixLen = prefix.length + 1; // SQL SUBSTRING is 1-based
    const digitPattern = '^' + prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[0-9]+$';
    const updateSql = buildUpdateSql(tableName, codeColumn, prefixLen, prefixPattern, digitPattern, key);
    const result = await prisma.$queryRaw(updateSql);
    if (result.length === 0) {
        const insertSql = buildInsertSql(tableName, codeColumn, key, prefix, prefixLen, prefixPattern, digitPattern);
        const inserted = await prisma.$queryRaw(insertSql);
        const seq = inserted[0].current_value.toString().padStart(padLength, '0');
        return `${prefix}${seq}`;
    }
    const row = result[0];
    if (!row) {
        throw new common_1.BadRequestException('Failed to generate code sequence');
    }
    const seq = row.current_value.toString().padStart(padLength, '0');
    return `${prefix}${seq}`;
}
//# sourceMappingURL=generate-code.js.map