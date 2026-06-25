/**
 * metadata-engine 内部 Hook 工具（internal hook utilities）
 *
 * 自动编码（auto-code）与引用完整性检查（reference integrity check）属于通用 EAV
 * 治理能力，迁移到本包内供特征/特征选项使用，避免对外部业务域的 import 依赖。
 *
 * 事务边界：钩子接收 PrismaTransactionClient（事务客户端），所有 DB 调用走该客户端，
 * 与主写入操作处于同一事务。
 */
import { BadRequestException } from '@nestjs/common';
import {
  generateCode,
  ReferenceConflictException,
  DOMAIN_REGISTRY,
  type DomainConfig,
  type PrismaTransactionClient,
} from '@pane/server-core';

/**
 * 强制取出已注册的域配置（domain config required-getter）。
 *
 * server-core 的 `DOMAIN_REGISTRY` 在 noUncheckedIndexedAccess 下
 * 返回 `DomainConfig | undefined`，本函数在缺失时立即抛错以让
 * 类型层得到非空 `DomainConfig`，便于 Service 内引用。
 */
export function requireDomainConfig(key: string): DomainConfig {
  const c = DOMAIN_REGISTRY[key];
  if (!c) {
    throw new Error(`域配置 '${key}' 未注册（domain config not registered）`);
  }
  return c;
}

/** 自动编码配置 */
export interface AutoCodeConfig {
  /** code_sequences 表的 key（如 'Characteristic'） */
  entityType: string;
  /** 编码前缀（如 'CHR'） */
  prefix: string;
  /** 序号位数（通常为 6） */
  digits: number;
  /** 目标物理表名（如 'characteristics'） */
  tableName: string;
}

/**
 * 创建 beforeCreate 自动编码钩子。
 * 当 data.code 为空时调用 generateCode 生成序列编码。
 */
export function createAutoCodeBeforeCreate(
  config: AutoCodeConfig,
): (
  data: Record<string, unknown>,
  tx: PrismaTransactionClient,
) => Promise<void> {
  return async (data, tx) => {
    if (!data.code) {
      data.code = await generateCode(
        tx,
        config.entityType,
        config.prefix,
        config.digits,
        config.tableName,
      );
    }
  };
}

/** 单条删除前检查配置（delete-time reference check） */
export interface DeleteCheck {
  /** Prisma 模型名（camelCase，如 'characteristicAssignment'） */
  model: string;
  /** WHERE 条件中使用的外键字段名（如 'characteristicId'） */
  field: string;
  /** 引用实体显示名（用于异常消息，如 '特征分配'） */
  entityName: string;
  /**
   * 异常类型：
   * - 'reference'（默认）：ReferenceConflictException
   * - 'children'：BadRequestException（树形子节点场景）
   */
  errorType?: 'reference' | 'children';
  /** 'children' 类型时的自定义错误消息模板，{count} 占位符会被替换为实际数量 */
  childrenMessage?: string;
}

/**
 * 创建 beforeDelete 引用完整性检查钩子（reference-integrity check hook）。
 *
 * @param ownerEntityName 被删除的实体类型名（如 'Characteristic'）
 * @param checks          检查配置数组（按顺序执行，首个失败即抛异常）
 * @param baseWhere       附加到所有检查 where 的基础条件（如 { tenantId }）
 */
export function createRefCheckBeforeDelete(
  ownerEntityName: string,
  checks: DeleteCheck[],
  baseWhere: Record<string, unknown> = {},
): (id: string, tx: PrismaTransactionClient) => Promise<void> {
  return async (id, tx) => {
    for (const check of checks) {
      const model = (
        tx as unknown as Record<
          string,
          { count(args: unknown): Promise<number> }
        >
      )[check.model];
      if (!model) {
        throw new BadRequestException(`Model ${check.model} not available`);
      }
      const count = await model.count({
        where: { [check.field]: id, deletedAt: null, ...baseWhere },
      });
      if (count > 0) {
        if (check.errorType === 'children') {
          const message = check.childrenMessage
            ? check.childrenMessage.replace('{count}', String(count))
            : `该${ownerEntityName}下有 ${count} 个子节点，请先删除子节点`;
          throw new BadRequestException(message);
        } else {
          throw new ReferenceConflictException(
            ownerEntityName,
            check.entityName,
            count,
          );
        }
      }
    }
  };
}
