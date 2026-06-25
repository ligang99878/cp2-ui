/**
 * CreateUserDto 校验测试 — 手机号格式、验证码格式、必填字段
 *
 * 核心场景：
 * 1. 合法 DTO 应通过校验
 * 2. 手机号格式不正确（非 1[3-9] 开头 11 位数字）
 * 3. 验证码格式不正确（非 6 位数字）
 * 4. username / password 必填校验
 * 5. roleIds 必须为非空 UUID 数组
 *
 * Mock 策略：
 *  - 使用 class-validator 的 plainToInstance + validate 进行纯内存校验
 *  - 不依赖 NestJS 运行时
 */
import { describe, it, expect } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateUserDto } from '../src/modules/users/dto/create-user.dto';

/**
 * 辅助函数：将普通对象转为 DTO 实例并执行校验，返回错误属性路径列表。
 */
async function validateDto(
  partial: Record<string, unknown>,
): Promise<string[]> {
  const dto = plainToInstance(CreateUserDto, partial);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: false,
  });
  return errors.map((e) => e.property);
}

/**
 * 辅助函数：返回指定属性的校验错误消息。
 */
async function getPropertyErrorMessage(
  partial: Record<string, unknown>,
  property: string,
): Promise<string | undefined> {
  const dto = plainToInstance(CreateUserDto, partial);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: false,
  });
  const target = errors.find((e) => e.property === property);
  if (!target) return undefined;
  const constraints = target.constraints;
  if (!constraints) return undefined;
  // 返回第一个约束的错误消息
  return Object.values(constraints)[0];
}

describe('CreateUserDto — 合法输入', () => {
  it('完全合法的 DTO 应通过校验', async () => {
    const errors = await validateDto({
      username: 'zhangsan',
      password: 'Secret123',
      phone: '13900000000',
      phoneVerificationCode: '123456',
      roleIds: ['550e8400-e29b-41d4-a716-446655440000'],
    });
    expect(errors).toHaveLength(0);
  });

  it('含可选字段的 DTO 应通过校验', async () => {
    const errors = await validateDto({
      username: 'zhangsan',
      password: 'Secret123',
      realName: '张三',
      phone: '13900000000',
      phoneVerificationCode: '654321',
      email: 'zhangsan@example.com',
      roleIds: ['550e8400-e29b-41d4-a716-446655440000'],
    });
    expect(errors).toHaveLength(0);
  });
});

describe('CreateUserDto — 手机号格式校验', () => {
  it('非手机号格式应校验失败', async () => {
    const errors = await validateDto({
      username: 'zhangsan',
      password: 'Secret123',
      phone: '12345678901', // 非 1[3-9] 开头
      phoneVerificationCode: '123456',
      roleIds: ['550e8400-e29b-41d4-a716-446655440000'],
    });
    expect(errors).toContain('phone');
  });

  it('10 位数字手机号应校验失败', async () => {
    const errors = await validateDto({
      username: 'zhangsan',
      password: 'Secret123',
      phone: '1390000000', // 仅 10 位
      phoneVerificationCode: '123456',
      roleIds: ['550e8400-e29b-41d4-a716-446655440000'],
    });
    expect(errors).toContain('phone');
  });

  it('手机号为空应校验失败', async () => {
    const errors = await validateDto({
      username: 'zhangsan',
      password: 'Secret123',
      phone: '',
      phoneVerificationCode: '123456',
      roleIds: ['550e8400-e29b-41d4-a716-446655440000'],
    });
    expect(errors).toContain('phone');
  });

  it('手机号校验错误消息应明确', async () => {
    const msg = await getPropertyErrorMessage({
      username: 'zhangsan',
      password: 'Secret123',
      phone: 'abc',
      phoneVerificationCode: '123456',
      roleIds: ['550e8400-e29b-41d4-a716-446655440000'],
    }, 'phone');
    expect(msg).toContain('手机号格式不正确');
  });
});

describe('CreateUserDto — 验证码格式校验', () => {
  it('5 位数字验证码应校验失败', async () => {
    const errors = await validateDto({
      username: 'zhangsan',
      password: 'Secret123',
      phone: '13900000000',
      phoneVerificationCode: '12345', // 仅 5 位
      roleIds: ['550e8400-e29b-41d4-a716-446655440000'],
    });
    expect(errors).toContain('phoneVerificationCode');
  });

  it('包含字母的验证码应校验失败', async () => {
    const errors = await validateDto({
      username: 'zhangsan',
      password: 'Secret123',
      phone: '13900000000',
      phoneVerificationCode: '12ab56', // 含字母
      roleIds: ['550e8400-e29b-41d4-a716-446655440000'],
    });
    expect(errors).toContain('phoneVerificationCode');
  });

  it('验证码为空应校验失败', async () => {
    const errors = await validateDto({
      username: 'zhangsan',
      password: 'Secret123',
      phone: '13900000000',
      phoneVerificationCode: '',
      roleIds: ['550e8400-e29b-41d4-a716-446655440000'],
    });
    expect(errors).toContain('phoneVerificationCode');
  });

  it('验证码校验错误消息应明确', async () => {
    const msg = await getPropertyErrorMessage({
      username: 'zhangsan',
      password: 'Secret123',
      phone: '13900000000',
      phoneVerificationCode: 'abc',
      roleIds: ['550e8400-e29b-41d4-a716-446655440000'],
    }, 'phoneVerificationCode');
    expect(msg).toContain('验证码必须为6位数字');
  });
});

describe('CreateUserDto — 必填字段校验', () => {
  it('username 缺失应校验失败', async () => {
    const errors = await validateDto({
      password: 'Secret123',
      phone: '13900000000',
      phoneVerificationCode: '123456',
      roleIds: ['550e8400-e29b-41d4-a716-446655440000'],
    });
    expect(errors).toContain('username');
  });

  it('password 少于 6 位应校验失败', async () => {
    const errors = await validateDto({
      username: 'zhangsan',
      password: '12345', // 仅 5 位
      phone: '13900000000',
      phoneVerificationCode: '123456',
      roleIds: ['550e8400-e29b-41d4-a716-446655440000'],
    });
    expect(errors).toContain('password');
  });

  it('roleIds 为空数组应校验失败', async () => {
    const errors = await validateDto({
      username: 'zhangsan',
      password: 'Secret123',
      phone: '13900000000',
      phoneVerificationCode: '123456',
      roleIds: [],
    });
    expect(errors).toContain('roleIds');
  });

  it('roleIds 含非 UUID 值应校验失败', async () => {
    const errors = await validateDto({
      username: 'zhangsan',
      password: 'Secret123',
      phone: '13900000000',
      phoneVerificationCode: '123456',
      roleIds: ['not-a-uuid'],
    });
    expect(errors).toContain('roleIds');
  });
});
