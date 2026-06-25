/**
 * Domain Errors — 统一错误分类体系。
 *
 * 所有域服务抛出的业务异常使用此体系，
 * 框架层 ExceptionFilter 统一捕获并转换为标准 HTTP 响应。
 *
 * 错误码格式：{DOMAIN}_{REASON}（大写蛇形）
 */

import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * 域业务异常基类。
 *
 * 统一格式：
 * - code: 机器可读错误码（如 BOM_NO_STEPS）
 * - message: 人类可读描述
 * - details: 可选的附加信息
 */
export class DomainException extends HttpException {
  constructor(
    public readonly code: string,
    message: string,
    statusCode: HttpStatus = HttpStatus.BAD_REQUEST,
    public readonly details?: unknown,
  ) {
    super({ code, message, details }, statusCode);
  }
}

/** 实体不存在 */
export class EntityNotFoundException extends DomainException {
  constructor(entityType: string, id: string) {
    super(
      'ENTITY_NOT_FOUND',
      `${entityType}（ID: ${id}）不存在或已被删除`,
      HttpStatus.NOT_FOUND,
    );
  }
}

/** 编码重复 */
export class DuplicateCodeException extends DomainException {
  constructor(entityType: string, code: string) {
    super(
      'DUPLICATE_CODE',
      `${entityType} 编码「${code}」已存在`,
      HttpStatus.CONFLICT,
    );
  }
}

/** 状态转换非法 */
export class InvalidStateTransitionException extends DomainException {
  constructor(entityType: string, fromStatus: string, action: string) {
    super(
      'INVALID_STATE_TRANSITION',
      `${entityType} 当前状态为「${fromStatus}」，不可执行「${action}」操作`,
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
}

/** 引用完整性冲突（删除时被引用） */
export class ReferenceConflictException extends DomainException {
  constructor(entityType: string, referencedBy: string, count: number) {
    super(
      'REFERENCE_CONFLICT',
      `${entityType} 被 ${count} 条 ${referencedBy} 引用，不可删除`,
      HttpStatus.CONFLICT,
      { referencedBy, count },
    );
  }
}

/** 域校验失败（Hook 抛出） */
export class DomainValidationException extends DomainException {
  constructor(code: string, message: string, details?: unknown) {
    super(code, message, HttpStatus.UNPROCESSABLE_ENTITY, details);
  }
}

/** 扩展字段校验失败 */
export class ExtensionValidationException extends DomainException {
  constructor(errors: { field: string; message: string }[]) {
    super(
      'EXTENSION_VALIDATION_FAILED',
      `扩展字段校验失败：${errors.map((e) => e.message).join('；')}`,
      HttpStatus.UNPROCESSABLE_ENTITY,
      errors,
    );
  }
}
