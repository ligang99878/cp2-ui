import { Injectable, Inject } from '@nestjs/common';
import type Redis from 'ioredis';
import { REDIS_CLIENT } from '../redis';
import { BaseSmsProvider } from './base-sms.provider';

/**
 * 控制台 SMS Provider —— 开发态用：把验证码打到日志，不调外部短信通道
 *
 * 关键设计：
 *   验证码全流程仍走 Redis（频率限制、TTL、5 次错误锁定与生产完全一致）
 *   因此本地开发依然需要 Redis；切换 Provider 时业务代码无需改动。
 *
 * 启用方式：
 *   .env 设置 SMS_PROVIDER=console（默认）
 *
 * 严禁在生产环境启用：
 *   ConfigModule Joi schema 不会拦截 Provider 选择，
 *   生产部署必须显式设置 SMS_PROVIDER=aliyun。
 */
@Injectable()
export class ConsoleSmsProvider extends BaseSmsProvider {
  constructor(@Inject(REDIS_CLIENT) redis: Redis) {
    super(redis);
  }

  protected async dispatch(phone: string, code: string): Promise<void> {
    // 显眼的视觉标记，方便开发者从日志中扫到
    this.logger.warn(
      '======================================== [DEV-SMS] phone= [DEV-SMS] code = [DEV-SMS] valid for s ========================================', { maskPhone: this.maskPhone(phone), code, CODE_TTL: this.CODE_TTL },
    );
    return Promise.resolve();
  }
}
