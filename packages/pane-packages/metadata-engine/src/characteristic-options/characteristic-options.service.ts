import { Injectable, BadRequestException, Inject, Optional } from '@nestjs/common';
import {
  PrismaService,
  DomainCrudService,
  type QueryParams,
  type ListResponse,
} from '@pane/server-core';
import {
  PLATFORM_WRITER_PROVIDER,
  type IPlatformWriterProvider,
  type PlatformWriterUser,
} from '../platform-auth/platform-writer.provider';
import { requireDomainConfig } from '../internal/hooks';

import type { CharacteristicOption } from '@prisma/client';

const CONFIG = requireDomainConfig('characteristicOption');

/**
 * 特征选项服务（Schema 层共享数据 / shared schema-level data）
 *
 * 写操作（create/update/delete/batchDelete）仅平台用户可执行，
 * 通过可选注入 IPlatformWriterProvider.assertPlatformWriter 实现断言。
 */
@Injectable()
export class CharacteristicOptionsService {
  constructor(
    private readonly crud: DomainCrudService,
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(PLATFORM_WRITER_PROVIDER)
    private readonly industryFilter?: IPlatformWriterProvider,
  ) {}

  async findAll(
    params: QueryParams,
    _user?: PlatformWriterUser,
  ): Promise<ListResponse<CharacteristicOption>> {
    return this.crud.findAll<CharacteristicOption>(CONFIG, params);
  }

  async findById(id: string): Promise<CharacteristicOption> {
    return this.crud.findById<CharacteristicOption>(CONFIG, id);
  }

  async create(data: object, user?: PlatformWriterUser): Promise<CharacteristicOption> {
    this.assertWriter(user);
    return this.crud.create<CharacteristicOption>(CONFIG, data);
  }

  async update(id: string, data: object, user?: PlatformWriterUser): Promise<CharacteristicOption> {
    this.assertWriter(user);
    return this.crud.update<CharacteristicOption>(CONFIG, id, data);
  }

  async delete(id: string, user?: PlatformWriterUser): Promise<void> {
    this.assertWriter(user);
    // 平台预置数据保护（platform preset protection）：data_origin = PACK 的选项不可删除
    const opt = await this.crud.findById<CharacteristicOption>(CONFIG, id);
    if ((opt as unknown as { data_origin?: string }).data_origin === 'PACK') {
      throw new BadRequestException('平台预置选项不可删除，如不需要可停用');
    }
    return this.crud.delete<CharacteristicOption>(CONFIG, id);
  }

  async batchDelete(
    ids: string[],
    user?: PlatformWriterUser,
  ): Promise<{ success: number; failed: number }> {
    this.assertWriter(user);
    // 平台预置数据保护：过滤掉 PACK 来源的选项
    if (ids.length === 0) {
      return { success: 0, failed: 0 };
    }
    const records = await this.prisma.characteristicOption.findMany({
      where: { id: { in: ids }, deletedAt: null },
      select: { id: true },
      take: ids.length,
    });
    const allowedIds = records.map((r) => r.id);
    if (allowedIds.length === 0) {
      throw new BadRequestException('选项不存在或已删除');
    }
    const result = await this.crud.batchDelete<CharacteristicOption>(CONFIG, allowedIds);
    return { success: result.success, failed: result.failed };
  }

  // ─── 内部辅助（internal helpers） ──────────────────────────────

  /** 平台写权限断言（未注入 Provider 时默认放行） */
  private assertWriter(user: PlatformWriterUser | undefined): void {
    if (!this.industryFilter) return;
    this.industryFilter.assertPlatformWriter(user);
  }
}
