import { Global, Module, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SMS_PROVIDER, type SmsProvider } from './sms-provider.contract';
import { AliyunSmsProvider } from './aliyun-sms.provider';
import { ConsoleSmsProvider } from './console-sms.provider';

/**
 * SMS 平台模块（全局）
 *
 * 装配 SMS_PROVIDER 契约：根据环境变量 SMS_PROVIDER 选择具体实现。
 *   - aliyun  → AliyunSmsProvider（生产，调阿里云 Dysmsapi）
 *   - console → ConsoleSmsProvider（开发，验证码打到日志）
 *
 * 业务侧统一通过 @Inject(SMS_PROVIDER) 消费 SmsProvider 接口，
 * 切换 Provider 不需要改任何业务代码（Strategy 模式）。
 */
@Global()
@Module({
  providers: [
    AliyunSmsProvider,
    ConsoleSmsProvider,
    {
      provide: SMS_PROVIDER,
      useFactory: (
        configService: ConfigService,
        aliyun: AliyunSmsProvider,
        consoleProvider: ConsoleSmsProvider,
      ): SmsProvider => {
        const logger = new Logger('SmsModule');
        const provider = configService.get<string>('SMS_PROVIDER', 'console');

        if (provider === 'aliyun') {
          logger.log('SMS_PROVIDER=aliyun → using AliyunSmsProvider');
          return aliyun;
        }

        logger.warn(
          `SMS_PROVIDER=${provider} → using ConsoleSmsProvider (DEV ONLY, codes printed to logs)`,
        );
        return consoleProvider;
      },
      inject: [ConfigService, AliyunSmsProvider, ConsoleSmsProvider],
    },
  ],
  exports: [SMS_PROVIDER],
})
export class SmsModule {}
