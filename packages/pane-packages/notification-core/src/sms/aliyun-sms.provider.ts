import { Injectable, BadRequestException, Inject } from '@nestjs/common';
import type Redis from 'ioredis';
import Dysmsapi20170525, * as $Dysmsapi20170525 from '@alicloud/dysmsapi20170525';
import * as $OpenApi from '@alicloud/openapi-client';
import { REDIS_CLIENT } from '../redis';
import { BaseSmsProvider } from './base-sms.provider';

/**
 * 阿里云 Dysmsapi 短信 Provider（生产实现）
 *
 * 仅负责"如何把验证码发到手机"，频控/缓存/校验全部在 BaseSmsProvider 中。
 *
 * 必需环境变量：
 *   - ALIYUN_ACCESS_KEY_ID
 *   - ALIYUN_ACCESS_KEY_SECRET
 *   - ALIYUN_SMS_SIGN_NAME
 *   - ALIYUN_SMS_TEMPLATE_CODE
 *   - ALIYUN_SMS_REGION（可选，默认 cn-qingdao）
 *
 * 上述变量在 ConfigModule 启动期已通过 Joi schema 校验，运行时不再做兜底判断。
 */
@Injectable()
export class AliyunSmsProvider extends BaseSmsProvider {
  private client: Dysmsapi20170525 | null = null;

  constructor(@Inject(REDIS_CLIENT) redis: Redis) {
    super(redis);
  }

  protected async dispatch(phone: string, code: string): Promise<void> {
    const signName = process.env.ALIYUN_SMS_SIGN_NAME;
    const templateCode = process.env.ALIYUN_SMS_TEMPLATE_CODE;
    if (!signName || !templateCode) {
      throw new BadRequestException('SMS configuration missing');
    }

    const client = this.getClient();
    const request = new $Dysmsapi20170525.SendSmsRequest({
      phoneNumbers: phone,
      signName,
      templateCode,
      templateParam: JSON.stringify({ code }),
    });

    try {
      const response = await client.sendSms(request);
      const body = response.body;
      if (!body) {
        throw new BadRequestException('SMS response body is empty');
      }

      this.logger.log(
        'SendSms response: Code= , Message= , BizId= , RequestId=', { code: body.code, message: body.message, bizId: body.bizId, requestId: body.requestId },
      );

      if (body.code !== 'OK') {
        this.logger.error('SMS send failed: -', { code: body.code, message: body.message });
        throw new BadRequestException(`短信发送失败: ${body.message ?? body.code}`);
      }

      this.logger.log(
        'SMS code sent to , BizId=', { maskPhone: this.maskPhone(phone), bizId: body.bizId },
      );
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      this.logger.error('SMS send error:', { message: (err as Error).message });
      throw new BadRequestException('短信发送失败，请稍后重试');
    }
  }

  /** 获取阿里云客户端（惰性初始化） */
  private getClient(): Dysmsapi20170525 {
    if (this.client) return this.client;

    const accessKeyId = process.env.ALIYUN_ACCESS_KEY_ID;
    const accessKeySecret = process.env.ALIYUN_ACCESS_KEY_SECRET;
    if (!accessKeyId || !accessKeySecret) {
      throw new BadRequestException('Aliyun credentials missing');
    }
    const config = new $OpenApi.Config({
      accessKeyId,
      accessKeySecret,
    });
    config.endpoint = 'dysmsapi.aliyuncs.com';
    config.regionId = process.env.ALIYUN_SMS_REGION || 'cn-qingdao';

    this.client = new Dysmsapi20170525(config);
    this.logger.log('Aliyun SMS client initialized');
    return this.client;
  }
}
