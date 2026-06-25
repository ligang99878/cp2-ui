/**
 * Domain Errors 单元测试
 *
 * 覆盖：
 * - DomainException 基类：code / message / statusCode / details
 * - EntityNotFoundException：404 + ENTITY_NOT_FOUND
 * - DuplicateCodeException：409 + DUPLICATE_CODE
 * - InvalidStateTransitionException：422 + INVALID_STATE_TRANSITION
 * - ReferenceConflictException：409 + REFERENCE_CONFLICT + details
 * - DomainValidationException：422 + 自定义 code + details
 * - ExtensionValidationException：422 + EXTENSION_VALIDATION_FAILED + details
 */
import { describe, it, expect } from 'vitest';
import { HttpStatus } from '@nestjs/common';
import {
  DomainException,
  EntityNotFoundException,
  DuplicateCodeException,
  InvalidStateTransitionException,
  ReferenceConflictException,
  DomainValidationException,
  ExtensionValidationException,
} from '../src/crud/domain-errors';

describe('DomainException — 基类', () => {
  it('应正确设置 code、message、statusCode', () => {
    const err = new DomainException('TEST_ERROR', '测试错误', HttpStatus.BAD_REQUEST);
    expect(err.code).toBe('TEST_ERROR');
    expect(err.message).toBe('测试错误');
    expect(err.getStatus()).toBe(HttpStatus.BAD_REQUEST);
  });

  it('应正确设置 details', () => {
    const details = { field: 'code', value: 'ABC' };
    const err = new DomainException('TEST_ERROR', '测试', HttpStatus.BAD_REQUEST, details);
    expect(err.details).toEqual(details);
  });

  it('无 details 时应为 undefined', () => {
    const err = new DomainException('TEST_ERROR', '测试', HttpStatus.BAD_REQUEST);
    expect(err.details).toBeUndefined();
  });

  it('getResponse() 应返回包含 code/message 的对象', () => {
    const err = new DomainException('TEST_ERROR', '测试', HttpStatus.BAD_REQUEST, { extra: 1 });
    const response = err.getResponse() as Record<string, unknown>;
    expect(response.code).toBe('TEST_ERROR');
    expect(response.message).toBe('测试');
    expect(response.details).toEqual({ extra: 1 });
  });
});

describe('EntityNotFoundException', () => {
  it('HTTP 状态码应为 404', () => {
    const err = new EntityNotFoundException('Material', 'id-123');
    expect(err.getStatus()).toBe(HttpStatus.NOT_FOUND);
  });

  it('错误码应为 ENTITY_NOT_FOUND', () => {
    const err = new EntityNotFoundException('Material', 'id-123');
    expect(err.code).toBe('ENTITY_NOT_FOUND');
  });

  it('消息应包含实体类型和 ID', () => {
    const err = new EntityNotFoundException('Material', 'id-123');
    expect(err.message).toContain('Material');
    expect(err.message).toContain('id-123');
  });
});

describe('DuplicateCodeException', () => {
  it('HTTP 状态码应为 409', () => {
    const err = new DuplicateCodeException('Material', 'CODE-001');
    expect(err.getStatus()).toBe(HttpStatus.CONFLICT);
  });

  it('错误码应为 DUPLICATE_CODE', () => {
    const err = new DuplicateCodeException('Material', 'CODE-001');
    expect(err.code).toBe('DUPLICATE_CODE');
  });

  it('消息应包含实体类型和编码', () => {
    const err = new DuplicateCodeException('Material', 'CODE-001');
    expect(err.message).toContain('Material');
    expect(err.message).toContain('CODE-001');
  });
});

describe('InvalidStateTransitionException', () => {
  it('HTTP 状态码应为 422', () => {
    const err = new InvalidStateTransitionException('Material', 'DRAFT', 'ARCHIVE');
    expect(err.getStatus()).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('错误码应为 INVALID_STATE_TRANSITION', () => {
    const err = new InvalidStateTransitionException('Material', 'DRAFT', 'ARCHIVE');
    expect(err.code).toBe('INVALID_STATE_TRANSITION');
  });

  it('消息应包含实体类型、当前状态和操作', () => {
    const err = new InvalidStateTransitionException('Material', 'DRAFT', 'ARCHIVE');
    expect(err.message).toContain('Material');
    expect(err.message).toContain('DRAFT');
    expect(err.message).toContain('ARCHIVE');
  });
});

describe('ReferenceConflictException', () => {
  it('HTTP 状态码应为 409', () => {
    const err = new ReferenceConflictException('Material', 'BomLine', 5);
    expect(err.getStatus()).toBe(HttpStatus.CONFLICT);
  });

  it('错误码应为 REFERENCE_CONFLICT', () => {
    const err = new ReferenceConflictException('Material', 'BomLine', 5);
    expect(err.code).toBe('REFERENCE_CONFLICT');
  });

  it('details 应包含 referencedBy 和 count', () => {
    const err = new ReferenceConflictException('Material', 'BomLine', 5);
    expect(err.details).toEqual({ referencedBy: 'BomLine', count: 5 });
  });

  it('消息应包含引用数量和引用方', () => {
    const err = new ReferenceConflictException('Material', 'BomLine', 5);
    expect(err.message).toContain('5');
    expect(err.message).toContain('BomLine');
  });
});

describe('DomainValidationException', () => {
  it('HTTP 状态码应为 422', () => {
    const err = new DomainValidationException('BOM_NO_STEPS', 'BOM 必须包含工序');
    expect(err.getStatus()).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('应支持自定义 code', () => {
    const err = new DomainValidationException('BOM_NO_STEPS', 'BOM 必须包含工序');
    expect(err.code).toBe('BOM_NO_STEPS');
  });

  it('应支持 details', () => {
    const err = new DomainValidationException('BOM_NO_STEPS', 'BOM 必须包含工序', { stepCount: 0 });
    expect(err.details).toEqual({ stepCount: 0 });
  });
});

describe('ExtensionValidationException', () => {
  it('HTTP 状态码应为 422', () => {
    const err = new ExtensionValidationException([
      { field: 'thickness', message: '厚度不能为负' },
    ]);
    expect(err.getStatus()).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('错误码应为 EXTENSION_VALIDATION_FAILED', () => {
    const err = new ExtensionValidationException([
      { field: 'thickness', message: '厚度不能为负' },
    ]);
    expect(err.code).toBe('EXTENSION_VALIDATION_FAILED');
  });

  it('details 应包含校验错误列表', () => {
    const errors = [
      { field: 'thickness', message: '厚度不能为负' },
      { field: 'width', message: '宽度超出范围' },
    ];
    const err = new ExtensionValidationException(errors);
    expect(err.details).toEqual(errors);
  });

  it('消息应包含所有校验错误信息', () => {
    const err = new ExtensionValidationException([
      { field: 'thickness', message: '厚度不能为负' },
      { field: 'width', message: '宽度超出范围' },
    ]);
    expect(err.message).toContain('厚度不能为负');
    expect(err.message).toContain('宽度超出范围');
  });
});
