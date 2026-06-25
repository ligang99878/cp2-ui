import { Injectable, Logger } from '@nestjs/common';
import OSS from 'ali-oss';
import { type StorageStrategy, type FileUploadResult } from './storage-strategy.interface';

/**
 * 阿里云 OSS 存储策略实现
 * 使用阿里云 OSS 作为文件存储后端
 */
@Injectable()
export class OssStrategy implements StorageStrategy {
  private readonly logger = new Logger(OssStrategy.name);
  private readonly client: OSS | null;
  private readonly bucket: string;
  private readonly urlBase: string;

  constructor() {
    const region = process.env.OSS_REGION;
    const accessKeyId = process.env.OSS_ACCESS_KEY_ID;
    const accessKeySecret = process.env.OSS_ACCESS_KEY_SECRET;
    const endpoint = process.env.OSS_ENDPOINT;
    this.bucket = process.env.OSS_BUCKET || 'pane-oms-files';
    this.urlBase = process.env.OSS_URL_BASE || `https://${this.bucket}.${region}.aliyuncs.com`;

    if (!region || !accessKeyId || !accessKeySecret || !endpoint) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error(
          'OSS 配置不完整：请设置 OSS_REGION, OSS_ACCESS_KEY_ID, OSS_ACCESS_KEY_SECRET, OSS_ENDPOINT 环境变量',
        );
      }
      this.logger.warn(
        'OSS 配置不完整 — 文件存储功能不可用。如需文件上传/下载请配置 OSS 环境变量',
      );
      this.client = null;
      return;
    }

    this.client = new OSS({
      region,
      accessKeyId,
      accessKeySecret,
      endpoint,
      bucket: this.bucket,
      secure: true,
    });

    this.logger.log(`OSS 策略已初始化: region=${region}, bucket=${this.bucket}`);
  }

  private ensureClient(): OSS {
    if (!this.client) {
      throw new Error(
        'OSS 未配置：文件存储功能不可用。请设置 OSS_REGION, OSS_ACCESS_KEY_ID, OSS_ACCESS_KEY_SECRET, OSS_ENDPOINT 环境变量',
      );
    }
    return this.client;
  }

  /**
   * 上传文件到 OSS
   * @param buffer 文件内容
   * @param key OSS object key（包含租户前缀）
   * @param mimeType MIME 类型
   * @returns 上传结果
   */
  async upload(buffer: Buffer, key: string, mimeType: string): Promise<FileUploadResult> {
    const client = this.ensureClient();
    try {
      await client.put(key, buffer, {
        headers: {
          'Content-Type': mimeType,
          'Cache-Control': 'max-age=31536000', // 1 年缓存
        },
      });

      const url = `${this.urlBase}/${key}`;
      this.logger.log(`文件已上传到 OSS: key=${key}, size=${buffer.length} bytes`);

      return { key, url };
    } catch (error) {
      this.logger.error(`OSS 上传失败: key=${key}`, error);
      throw new Error(`文件上传失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 从 OSS 下载文件
   * @param key OSS object key
   * @returns 文件内容 Buffer
   */
  async download(key: string): Promise<Buffer> {
    const client = this.ensureClient();
    try {
      const result = await client.get(key);
      this.logger.log(`文件已下载: key=${key}`);
      return result.content as Buffer;
    } catch (error) {
      this.logger.error(`OSS 下载失败: key=${key}`, error);
      throw new Error(`文件下载失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 从 OSS 删除文件
   * @param key OSS object key
   */
  async delete(key: string): Promise<void> {
    const client = this.ensureClient();
    try {
      await client.delete(key);
      this.logger.log(`文件已从 OSS 删除: key=${key}`);
    } catch (error) {
      this.logger.error(`OSS 删除失败: key=${key}`, error);
      throw new Error(`文件删除失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 获取预签名临时访问 URL
   * @param key OSS object key
   * @param expiresIn 过期时间（秒），默认 3600 秒（1 小时）
   * @returns 预签名 URL
   */
  async getSignedUrl(key: string, expiresIn = 3600): Promise<string> {
    const client = this.ensureClient();
    try {
      const url = client.signatureUrl(key, {
        expires: expiresIn,
      });
      this.logger.log(`预签名 URL 已生成: key=${key}, expires=${expiresIn}s`);
      return url;
    } catch (error) {
      this.logger.error(`预签名 URL 生成失败: key=${key}`, error);
      throw new Error(`获取下载链接失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }
}

