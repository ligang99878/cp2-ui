/**
 * generateCode — 基于 PostgreSQL 原子递增的业务编号生成器（平台基础设施）。
 *
 * 设计要点：
 * - 使用 `code_sequences` 物理表存储每个 key 的当前序号（业务表自行管理迁移）。
 * - 通过 UPDATE ... RETURNING 在单条 SQL 内完成"读旧值 + 校正 + 自增"的原子序列推进。
 * - 表名/列名走 regex 严格白名单（`^[a-z_][a-z0-9_]*$`），从根本上杜绝 SQL 注入。
 * - 软删除支持通过 `hasSoftDelete` 选项显式声明，server-core 不假设任何业务表的存在。
 */
import { BadRequestException } from '@nestjs/common';
import { raw, sqltag } from '@prisma/client/runtime/library';

/**
 * generateCode 函数所需的最小 Prisma 兼容接口。
 *
 * 自行声明 $queryRaw 泛型签名，完全解耦 @prisma/client 的 schema 生成产物，
 * 避免 CI 中因未执行 prisma generate 导致 TS2347 (Untyped function calls) 错误。
 * 实际运行时由 PrismaService (extends PrismaClient) 满足此接口。
 */
export interface CodeSequencePrismaClient {
  $queryRaw<T = unknown>(query: TemplateStringsArray | object, ...values: unknown[]): Promise<T>;
}

/** SQL 标识符严格白名单：仅允许小写字母/数字/下划线，且不以数字开头 */
const SAFE_IDENTIFIER_REGEX = /^[a-z_][a-z0-9_]*$/;

/** 校验表名和列名的合法性（regex 白名单） */
function validateIdentifiers(tableName: string, codeColumn: string): void {
  if (!SAFE_IDENTIFIER_REGEX.test(tableName)) {
    throw new Error(`generateCode: 非法的表名 "${tableName}"`);
  }
  if (!SAFE_IDENTIFIER_REGEX.test(codeColumn)) {
    throw new Error(`generateCode: 非法的列名 "${codeColumn}"`);
  }
}

/** 构建 UPDATE code_sequences 查询 */
function buildUpdateSql(
  tableName: string,
  codeColumn: string,
  prefixLen: number,
  prefixPattern: string,
  digitPattern: string,
  key: string,
  hasSoftDelete: boolean,
) {
  const col = raw(`"${codeColumn}"`);
  const tbl = raw(`"${tableName}"`);
  const softDeleteClause = hasSoftDelete ? raw('deleted_at IS NULL AND') : raw('');

  return sqltag`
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
function buildInsertSql(
  tableName: string,
  codeColumn: string,
  key: string,
  prefix: string,
  prefixLen: number,
  prefixPattern: string,
  digitPattern: string,
  hasSoftDelete: boolean,
) {
  const col = raw(`"${codeColumn}"`);
  const tbl = raw(`"${tableName}"`);
  const softDeleteClause = hasSoftDelete ? raw('deleted_at IS NULL AND') : raw('');

  return sqltag`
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
 *
 * 签名兼容历史调用：`generateCode(prisma, key, prefix, padLength, tableName, codeColumn?)`。
 *
 * @param prisma      Prisma 客户端实例（或事务客户端）
 * @param key         code_sequences 的 key，如 'Item'
 * @param prefix      编码前缀，如 'ITM'
 * @param padLength   序号位数（默认 6）
 * @param tableName   目标物理表名（如 'items'、'boms'）
 * @param codeColumn  目标表中编码列名（默认 'code'；如 SKU 表为 'sku_code'）
 * @param hasSoftDelete 物理表是否使用软删除（具备 deleted_at 列）。默认 true
 */
export async function generateCode(
  prisma: CodeSequencePrismaClient,
  key: string,
  prefix: string,
  padLength: number,
  tableName: string,
  codeColumn = 'code',
  hasSoftDelete = true,
): Promise<string> {
  validateIdentifiers(tableName, codeColumn);

  const prefixPattern = `${prefix}%`;
  const prefixLen = prefix.length + 1; // SQL SUBSTRING is 1-based
  const digitPattern = '^' + prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[0-9]+$';

  const updateSql = buildUpdateSql(
    tableName,
    codeColumn,
    prefixLen,
    prefixPattern,
    digitPattern,
    key,
    hasSoftDelete,
  );
  const result = await prisma.$queryRaw<{ current_value: bigint }[]>(updateSql);

  if (result.length === 0) {
    const insertSql = buildInsertSql(
      tableName,
      codeColumn,
      key,
      prefix,
      prefixLen,
      prefixPattern,
      digitPattern,
      hasSoftDelete,
    );
    const inserted = await prisma.$queryRaw<[{ current_value: bigint }]>(insertSql);
    const seq = inserted[0].current_value.toString().padStart(padLength, '0');
    return `${prefix}${seq}`;
  }

  const row = result[0];
  if (!row) {
    throw new BadRequestException('Failed to generate code sequence');
  }
  const seq = row.current_value.toString().padStart(padLength, '0');
  return `${prefix}${seq}`;
}
