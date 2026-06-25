import { Injectable, NotFoundException } from '@nestjs/common';
import { type Prisma } from '@prisma/client';
import { ulid } from 'ulid';
import { PrismaService } from '@pane/server-core';

@Injectable()
export class TenantSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  private get model() { return this.prisma.tenantSetting; }

  /**
   * 把租户编码（业务主键 tenants.code，如 "anneng"）解析为租户 ID（数据库主键 tenants.id, ULID）。
   *
   * 设计动因：Controller 与前端契约层用 tenantCode（人类可读的业务编码），
   * 而 TenantSetting 表 schema 的外键关联到 tenants.id，两者必须在 Service 层桥接。
   * 不存在的租户编码视为 404，避免泄漏存在性判断给前端。
   */
  private async resolveTenantId(tenantCode: string): Promise<string> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { code: tenantCode },
      select: { id: true },
    });
    if (!tenant) throw new NotFoundException(`租户 ${tenantCode} 不存在`);
    return tenant.id;
  }

  async findAll(params: { tenantCode: string; category?: string }) {
    // 通过关联查询直接以 tenant.code 过滤，省一次 round trip（往返）。
    const where: Prisma.TenantSettingWhereInput = {
      tenant: { code: params.tenantCode },
    };
    if (params.category) where.category = params.category;

    const items = await this.model.findMany({
      where,
      orderBy: [{ category: 'asc' }, { key: 'asc' }],
    });
    return { data: items };
  }

  async findOne(id: string) {
    const item = await this.model.findUnique({ where: { id } });
    if (!item) throw new NotFoundException(`设置项 ${id} 不存在`);
    return item;
  }

  async upsert(data: {
    tenantCode: string;
    category: string;
    key: string;
    value: unknown;
    description?: string;
  }) {
    // upsert 必须基于复合 unique 索引 [tenantId, category, key]，
    // 无法用关联查询，须先解析 tenantId。
    const tenantId = await this.resolveTenantId(data.tenantCode);
    return this.model.upsert({
      where: {
        tenantId_category_key: {
          tenantId,
          category: data.category,
          key: data.key,
        },
      },
      create: {
        id: ulid(),
        tenantId,
        category: data.category,
        key: data.key,
        value: data.value as Prisma.InputJsonValue,
        description: data.description ?? null,
      },
      update: {
        value: data.value as Prisma.InputJsonValue,
        description: data.description ?? undefined,
      },
    });
  }

  async batchUpsert(items: Array<{
    tenantCode: string;
    category: string;
    key: string;
    value: unknown;
    description?: string;
  }>) {
    const results = [];
    for (const item of items) {
      const result = await this.upsert(item);
      results.push(result);
    }
    return { count: results.length, data: results };
  }

  async getValue(tenantCode: string, category: string, key: string): Promise<unknown | null> {
    const tenantId = await this.resolveTenantId(tenantCode);
    const setting = await this.model.findUnique({
      where: { tenantId_category_key: { tenantId, category, key } },
      select: { value: true },
    });
    return setting?.value ?? null;
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.model.delete({ where: { id } });
    return { deleted: true };
  }
}
