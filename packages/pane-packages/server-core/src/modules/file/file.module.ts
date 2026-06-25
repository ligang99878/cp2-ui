import { Module, Global } from '@nestjs/common';
import { FileStorageService } from './file-storage.service';
import { OssStrategy } from './strategies/oss.strategy';

/**
 * 文件存储模块
 * 提供统一的文件存储服务（基于 OSS）
 * 标记为 @Global()，所有模块可直接注入 FileStorageService
 */
@Global()
@Module({
  providers: [FileStorageService, OssStrategy],
  exports: [FileStorageService, OssStrategy],
})
export class FileStorageModule {}
