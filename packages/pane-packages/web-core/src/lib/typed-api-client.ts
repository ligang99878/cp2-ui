import { type AxiosInstance } from 'axios';
import { ZodError } from 'zod';
import { ApiValidationError } from './api-errors';

// 兼容 Zod v3 和 v4 的 Schema 类型
// 只要对象有 parse 方法，就可以作为 schema 使用
type ZodCompatibleSchema<T> = {
  parse: (data: unknown) => T;
};

export class TypedApiClient {
  constructor(private client: AxiosInstance) {}

  async get<T>(
    url: string,
    schema: ZodCompatibleSchema<T>,
    options?: { params?: Record<string, unknown> },
  ): Promise<T> {
    const response = await this.client.get(url, options);
    return this.validate(response.data, schema);
  }

  async post<T>(
    url: string,
    schema: ZodCompatibleSchema<T>,
    data?: unknown,
    options?: { params?: Record<string, unknown> },
  ): Promise<T> {
    const response = await this.client.post(url, data, options);
    return this.validate(response.data, schema);
  }

  async patch<T>(
    url: string,
    schema: ZodCompatibleSchema<T>,
    data?: unknown,
    options?: { params?: Record<string, unknown> },
  ): Promise<T> {
    const response = await this.client.patch(url, data, options);
    return this.validate(response.data, schema);
  }

  async delete<T>(
    url: string,
    schema: ZodCompatibleSchema<T>,
    options?: { params?: Record<string, unknown> },
  ): Promise<T> {
    const response = await this.client.delete(url, options);
    return this.validate(response.data, schema);
  }

  /** 无 schema 验证的原始 AxiosInstance（用于 mutation 等不需要验证返回值的场景） */
  get raw(): AxiosInstance {
    return this.client;
  }

  private validate<T>(data: unknown, schema: ZodCompatibleSchema<T>): T {
    try {
      return schema.parse(data);
    } catch (err) {
      if (err instanceof ZodError) {
        console.warn('[TypedApiClient] Response validation failed:', err.issues);
        throw new ApiValidationError(
          `API response validation failed: ${err.issues.map((e) => e.message).join(', ')}`,
          err.issues,
        );
      }
      throw err;
    }
  }
}
