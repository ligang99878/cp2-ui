/**
 * 存储策略接口
 * 定义文件存储操作的统一契约，支持不同存储后端（本地/OSS）的切换
 */
export interface FileUploadResult {
  /** 存储 key（OSS 中的 object key 或本地路径） */
  key: string;
  /** 访问 URL */
  url: string;
}

export interface FileUploadOptions {
  /** 租户 ID */
  tenantId: string;
  /** 原始文件名 */
  fileName: string;
  /** MIME 类型 */
  mimeType: string;
  /** 文件分类（order/sample/invoice 等） */
  category?: string;
}

export interface StorageStrategy {
  /**
   * 上传文件
   * @param buffer 文件内容
   * @param key 存储 key
   * @param mimeType MIME 类型
   * @returns 上传结果（key 和 URL）
   */
  upload(buffer: Buffer, key: string, mimeType: string): Promise<FileUploadResult>;

  /**
   * 下载文件
   * @param key 存储 key
   * @returns 文件内容 Buffer
   */
  download(key: string): Promise<Buffer>;

  /**
   * 删除文件
   * @param key 存储 key
   */
  delete(key: string): Promise<void>;

  /**
   * 获取临时访问 URL（预签名 URL）
   * @param key 存储 key
   * @param expiresIn 过期时间（秒），默认 3600 秒（1 小时）
   * @returns 预签名 URL
   */
  getSignedUrl(key: string, expiresIn?: number): Promise<string>;
}
