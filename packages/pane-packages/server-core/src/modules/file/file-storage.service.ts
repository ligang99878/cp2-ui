import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as path from 'path';
import { StorageStrategy, type FileUploadOptions, type FileUploadResult } from './strategies/storage-strategy.interface';
import { OssStrategy } from './strategies/oss.strategy';

/**
 * 统一文件存储服务
 * 封装存储策略，提供租户隔离、文件命名等业务逻辑
 */
@Injectable()
export class FileStorageService {
  private readonly logger = new Logger(FileStorageService.name);
  private readonly strategy: StorageStrategy;

  constructor() {
    // 默认使用 OSS 策略（根据宪法要求：仅 OSS）
    this.strategy = new OssStrategy();
    this.logger.log('文件存储服务已初始化，使用 OSS 存储策略');
  }

  /**
   * 上传文件
   * @param buffer 文件内容
   * @param options 上传选项（租户、文件名、分类等）
   * @returns 上传结果（key 和 URL）
   */
  async upload(buffer: Buffer, options: FileUploadOptions): Promise<FileUploadResult> {
    const { tenantId, fileName, mimeType, category } = options;

    // 生成 OSS key：{tenantId}/{category?}/{YYYY-MM}/{UUID}.{ext}
    const key = this.generateKey(tenantId, fileName, category);

    this.logger.log(
      `开始上传文件: tenantId=${tenantId}, fileName=${fileName}, size=${buffer.length} bytes, key=${key}`,
    );

    const result = await this.strategy.upload(buffer, key, mimeType);

    this.logger.log(`文件上传成功: key=${key}, url=${result.url}`);

    return result;
  }

  /**
   * 下载文件
   * @param key 存储 key
   * @returns 文件内容 Buffer
   */
  async download(key: string): Promise<Buffer> {
    this.logger.log(`开始下载文件: key=${key}`);
    return this.strategy.download(key);
  }

  /**
   * 删除文件
   * @param key 存储 key
   */
  async delete(key: string): Promise<void> {
    this.logger.log(`开始删除文件: key=${key}`);
    await this.strategy.delete(key);
  }

  /**
   * 获取临时访问 URL（预签名）
   * @param key 存储 key
   * @param expiresIn 过期时间（秒），默认 3600 秒
   * @returns 预签名 URL
   */
  async getSignedUrl(key: string, expiresIn = 3600): Promise<string> {
    return this.strategy.getSignedUrl(key, expiresIn);
  }

  /**
   * 生成 OSS 存储 key
   * 格式：{tenantId}/{category?}/{YYYY-MM}/{UUID}.{ext}
   * @param tenantId 租户 ID
   * @param fileName 原始文件名
   * @param category 文件分类（可选）
   * @returns OSS key
   */
  private generateKey(tenantId: string, fileName: string, category?: string): string {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const ext = path.extname(fileName) || '.bin';
    const uniqueName = `${randomUUID()}${ext}`;

    // 构建路径：tenantId/[category/]YYYY-MM/UUID.ext
    const parts = [tenantId];
    if (category) {
      parts.push(category);
    }
    parts.push(yearMonth, uniqueName);

    return parts.join('/');
  }
}
