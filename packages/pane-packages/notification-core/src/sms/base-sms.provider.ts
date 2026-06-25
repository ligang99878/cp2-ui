import { Logger, BadRequestException } from '@nestjs/common';
import type Redis from 'ioredis';
import type { SmsProvider } from './sms-provider.contract';

/**
 * SMS Provider 抽象基类（Template Method 模式）
 *
 * 基类持有完整的"频率限制 + 验证码生成 + Redis 缓存 + 校验"流程，
 * 子类只需实现 dispatch() 决定"如何把验证码送达手机"。
 *
 * 派生实现：
 *   - AliyunSmsProvider：调阿里云 Dysmsapi（生产）
 *   - ConsoleSmsProvider：写到 Logger（开发态）
 *
 * 行为契约（与 Provider 实现无关）：
 *   - 同一手机号 60 秒内只能发送一次（rate key TTL=60s）
 *   - 验证码 5 分钟有效（code key TTL=300s）
 *   - 错误尝试 5 次后锁定，需重新获取
 *   - verify 通过后立即销毁缓存
 */
export abstract class BaseSmsProvider implements SmsProvider {
  protected readonly logger = new Logger(this.constructor.name);

  /** 最大验证尝试次数 */
  private readonly MAX_ATTEMPTS = 5;

  /** 验证码 TTL（秒） */
  protected readonly CODE_TTL = 300;

  /** 频率限制 TTL（秒） */
  protected readonly RATE_TTL = 60;

  protected constructor(protected readonly redis: Redis) {}

  /** 子类实现：把验证码送达手机（不写 Redis、不做频控） */
  protected abstract dispatch(phone: string, code: string): Promise<void>;

  /** 发送验证码：频率限制 → 生成 → 派发 → Redis 缓存 */
  async sendCode(phone: string): Promise<{ message: string }> {
    const rateKey = `sms:rate:${phone}`;
    const codeKey = `sms:code:${phone}`;

    if (await this.redis.exists(rateKey)) {
      const ttl = await this.redis.ttl(rateKey);
      throw new BadRequestException(`请 ${ttl} 秒后再试`);
    }

    const code = this.generateCode();
    await this.dispatch(phone, code);

    await this.redis.set(
      codeKey,
      JSON.stringify({ code, attempts: 0 }),
      'EX',
      this.CODE_TTL,
    );
    await this.redis.set(rateKey, '1', 'EX', this.RATE_TTL);

    return { message: '验证码已发送' };
  }

  /** 校验验证码：错误计数累积、5 次锁定、通过后销毁 */
  async verify(phone: string, code: string): Promise<void> {
    const codeKey = `sms:code:${phone}`;
    const rateKey = `sms:rate:${phone}`;

    const raw = await this.redis.get(codeKey);
    if (!raw) {
      throw new BadRequestException('请先获取验证码');
    }

    let cached: { code: string; attempts: number };
    try {
      cached = JSON.parse(raw) as { code: string; attempts: number };
    } catch {
      await this.redis.del(codeKey);
      throw new BadRequestException('验证码缓存异常，请重新获取');
    }

    if (cached.attempts >= this.MAX_ATTEMPTS) {
      await this.redis.del(codeKey);
      throw new BadRequestException('验证码错误次数过多，请重新获取');
    }

    if (cached.code !== code) {
      cached.attempts++;
      const ttl = await this.redis.ttl(codeKey);
      await this.redis.set(
        codeKey,
        JSON.stringify(cached),
        'EX',
        ttl > 0 ? ttl : this.CODE_TTL,
      );
      throw new BadRequestException('验证码错误');
    }

    await this.redis.del(codeKey);
    await this.redis.del(rateKey);
    this.logger.log('SMS code verified for', { maskPhone: this.maskPhone(phone) });
  }

  /** 脱敏手机号 (138****1234) */
  protected maskPhone(phone: string): string {
    return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
  }

  /** 生成 6 位随机数字验证码 */
  private generateCode(): string {
    return String(Math.floor(100000 + Math.random() * 900000));
  }
}
