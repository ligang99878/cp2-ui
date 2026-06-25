import { Injectable, ConflictException, Inject, Logger } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import type Redis from 'ioredis';
import { PrismaService, BaseCrudService } from '@pane/server-core';
import type { EntityMeta } from '@pane/shared';
import {
  buildUserPermissionMap,
  resolveApiResources,
  SYSTEM_CONFIGS_TOKEN,
  type RoleMenuPermissionRecord,
  type RoleMode,
} from '@pane/permission-engine';
import type { SystemPermissionConfig } from '@pane/shared';
import { SMS_PROVIDER, SmsProvider } from '../../contracts';
import { REDIS_CLIENT } from '../../redis';
import { type CreateUserDto } from './dto/create-user.dto';
import { type UpdateUserDto } from './dto/update-user.dto';
import type { UserQueryDto } from './dto/user-query.dto';
import { UserMenuPermissionsService } from './user-menu-permissions.service';
import { IamUsersCrud } from './iam-users-crud.helper';

/** API 权限查询缓存 key 前缀（api permission cache key prefix） */
const API_PERMISSIONS_KEY_PREFIX = 'iam:api-permissions:';
/** API 权限缓存 TTL（seconds，5 分钟） */
const API_PERMISSIONS_TTL_S = 300;

const USER_INCLUDE = {
  memberships: {
    where: { isDeleted: false },
  },
};

@Injectable()
export class UsersService extends BaseCrudService {
  @Inject(IamUsersCrud)
  private readonly usersCrud!: IamUsersCrud;

  constructor(
    prisma: PrismaService,
    @Inject(SYSTEM_CONFIGS_TOKEN)
    private systemConfigs: SystemPermissionConfig[],
    @Inject(SMS_PROVIDER)
    private readonly smsProvider: SmsProvider,
    private readonly userMenuPermissions: UserMenuPermissionsService,
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
  ) {
    super(prisma);
  }

  getMeta(): EntityMeta {
    return {
      name: 'iamUser',
      namePlural: 'iamUsers',
      label: '用户',
      labelPlural: '用户',
      apiEndpoint: '/users',
      queryKey: 'iamUsers',
      prismaModel: 'iamUser',
      permissions: {
        create: 'user:create',
        read: 'user:read',
        update: 'user:update',
        delete: 'user:delete',
      },
      defaultSort: { field: 'createdAt', order: 'desc' },
      defaultPageSize: 20,
      searchPlaceholder: '搜索用户...',
      features: { detail: true, create: true, edit: true, delete: true, batchDelete: true },
      fields: [
        { name: 'username', type: 'string', label: '用户名', list: { show: true, sortable: true }, detail: { show: true }, search: { searchable: true, filterStrategy: 'contains' } },
        { name: 'realName', type: 'string', label: '姓名', list: { show: true, sortable: true }, detail: { show: true }, search: { searchable: true, filterStrategy: 'contains' } },
        { name: 'email', type: 'string', label: '邮箱', list: { show: true }, detail: { show: true }, search: { searchable: true, filterStrategy: 'contains' } },
        { name: 'phone', type: 'string', label: '手机号', list: { show: true }, detail: { show: true } },
        { name: 'status', type: 'string', label: '状态', list: { show: true, sortable: true, filterable: true, filterType: 'enum' }, detail: { show: true }, search: { filterStrategy: 'equals' } },
        { name: 'lastLoginAt', type: 'date', label: '最后登录', list: { show: true, sortable: true }, detail: { show: true } },
      ],
    };
  }

  getModel(): {
    findMany(args?: unknown): Promise<unknown[]>;
    findUnique(args: unknown): Promise<unknown>;
    count(args?: unknown): Promise<number>;
    delete(args: unknown): Promise<unknown>;
    deleteMany(args?: unknown): Promise<{ count: number }>;
  } {
    return this.prisma.iamUser;
  }

  getInclude() {
    return USER_INCLUDE;
  }

  // ── Override: 支持按用户性质（userNature）过滤用户 —— scope 参数保留平运调，不再通过角色关联过滤
  override async findAll(query: UserQueryDto, additionalWhere?: Record<string, unknown>) {
    const { scope: _scope, ...rest } = query;
    // scope 参数不再通过 memberRoles 关联过滤（角色表即将删除），忽略即可
    return super.findAll(rest, additionalWhere ?? {});
  }

  transformItem(user: Record<string, unknown>) {
    const { passwordHash: _, memberships, ...rest } = user as Record<string, unknown> & { passwordHash: string; memberships?: Array<Record<string, unknown>> };
    return {
      ...rest,
      memberships: memberships?.map(
        (m: Record<string, unknown>) => ({
          id: m.id,
          tenantId: m.tenantId,
          sourceType: m.sourceType,
          displayName: m.displayName,
          status: m.status,
        }),
      ),
    };
  }

  /**
   * 发送用户创建验证码
   */
  async sendCreationCode(phone: string) {
    return this.smsProvider.sendCode(phone);
  }

  // ── Custom: create with password hashing + membership assignment ──
  async create(dto: CreateUserDto) {
    const existing = await this.prisma.iamUser.findUnique({
      where: { username: dto.username },
    });
    if (existing) throw new ConflictException('Username already exists');

    // 验证手机验证码
    await this.smsProvider.verify(dto.phone, dto.phoneVerificationCode);

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    // roleIds 已废弃（角色表即将删除），忽略该字段
    const { roleIds: _roleIds, password: _pwd, phoneVerificationCode: _code, ...data } = dto as CreateUserDto & { tenantId?: string };

     
    const user = await this.usersCrud.createUser({
      data: {
        ...data,
        passwordHash: hashedPassword,
      },
      include: USER_INCLUDE,
    });

    return this.transformItem(user);
  }

  // ── Custom: update with optional password hashing + permissions sync ---
  async update(id: string, dto: UpdateUserDto) {
    await this.findOne(id);

    const { permissions, password, ...data } = dto;
    const updateData: Record<string, unknown> = { ...data };

    if (password) {
      updateData.passwordHash = await bcrypt.hash(password, 10);
    }

     
    const user = await this.usersCrud.updateUser({
      where: { id },
      data: updateData,
      include: USER_INCLUDE,
    });

    // ── 新流程：用户级菜单权限（permissions）同步 ──
    // 优先使用 permissions 趋势：仅当 dto.permissions 定义时才走。选择该用户唯一有效成员身份，
    // 多 membership 场景应调用专用端点 POST /users/:membershipId/menu-permissions 明确指定。
    if (permissions !== undefined) {
      const targetMembership = ((user as typeof user & { memberships: { id: string; tenantId: string; isDeleted: boolean; status?: string }[] }).memberships ?? []).find(
        (m: { id: string; tenantId: string; isDeleted: boolean; status?: string }) =>
          m.isDeleted === false,
      );
      if (targetMembership) {
        await this.userMenuPermissions.batchSave(
          targetMembership.id,
          targetMembership.tenantId,
          permissions,
        );
      } else {
        this.logger.warn(
          'update(): permissions provided but user has no active membership; skipped',
          { userId: id },
        );
      }
    }

    return this.transformItem(user);
  }

  /**
   * Resolve all API permission strings for a user.
   * 基于 IamUserMenuPermission 查询，替代原来通过角色关联表的实现。
   */
  private readonly logger = new Logger(UsersService.name);

  async getUserPermissions(userId: string): Promise<string[]> {
    const cacheKey = `${API_PERMISSIONS_KEY_PREFIX}${userId}`;

    // 读缓存：Redis 故障静默降级，不阻断主流程
    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached) as string[];
      }
    } catch (err) {
      this.logger.warn(
        `getUserPermissions(): redis get failed, falling back to DB`,
        { userId, error: (err as Error).message },
      );
    }

    // 查询该用户所有有效成员身份
     
    const memberships = await this.prisma.iamTenantMembership.findMany({
      where: { userId, isDeleted: false, status: 'active' },
    });

    if (memberships.length === 0) {
      this.logger.warn(
        'No active memberships for user — returning empty permissions', { userId },
      );
      return [];
    }

    const membershipIds = memberships.map((m: (typeof memberships)[0]) => m.id);

    // 查询用户级菜单权限表（IamUserMenuPermission）
     
    const records = await this.prisma.iamUserMenuPermission.findMany({
      where: { membershipId: { in: membershipIds }, isDeleted: false },
    });

    // 短路：任一记录为 allow_all 则返回全权限
    const hasAllowAll = records.some((rec: (typeof records)[0]) => rec.mode === 'allow_all');
    if (hasAllowAll) {
      const syntheticLookup: Record<string, RoleMode> = { [membershipIds[0]!]: 'allow_all' };
      const menuPerms = buildUserPermissionMap([], this.systemConfigs, syntheticLookup);
      const resources = resolveApiResources(menuPerms, this.systemConfigs);
      const result = ['*', ...Array.from(resources)];
      try {
        await this.redis.setex(cacheKey, API_PERMISSIONS_TTL_S, JSON.stringify(result));
      } catch (err) {
        this.logger.warn(
          `getUserPermissions(): redis setex failed (allow_all branch)`,
          { userId, error: (err as Error).message },
        );
      }
      return result;
    }

    if (records.length === 0) {
      try {
        await this.redis.setex(cacheKey, API_PERMISSIONS_TTL_S, JSON.stringify([]));
      } catch (err) {
        this.logger.warn(
          `getUserPermissions(): redis setex failed (empty branch)`,
          { userId, error: (err as Error).message },
        );
      }
      return [];
    }

    // 将 IamUserMenuPermission 记录适配为 RoleMenuPermissionRecord 形状
    const permRecords: RoleMenuPermissionRecord[] = records.map((rec: (typeof records)[0]) => ({
      roleId: rec.membershipId, // 用 membershipId 充当合成键
      systemCode: rec.systemCode,
      menuCode: rec.menuCode,
      mode: migrateMenuMode(rec.mode),
      operations: (rec.operations ?? {}) as Record<string, 'allow' | 'deny' | 'inherit'>,
      dataFilters: (rec.dataFilters ?? {}) as Record<string, 'allow' | 'deny' | 'inherit'>,
      columns: (rec.columns ?? {}) as Record<string, 'allow' | 'deny' | 'inherit'>,
    }));

    const roleModeLookup: Record<string, RoleMode> = {};
    for (const mid of membershipIds) {
      roleModeLookup[mid] = 'custom';
    }

    const menuPerms = buildUserPermissionMap(permRecords, this.systemConfigs, roleModeLookup);
    const resources = resolveApiResources(menuPerms, this.systemConfigs);
    const result = Array.from(resources);

    // 回写缓存：Redis 写入失败仅 log warn，不影响返回值
    try {
      await this.redis.setex(cacheKey, API_PERMISSIONS_TTL_S, JSON.stringify(result));
    } catch (err) {
      this.logger.warn(
        `getUserPermissions(): redis setex failed, cache write skipped`,
        { userId, error: (err as Error).message },
      );
    }

    return result;
  }
}

/** Backwards compatibility: map old menu mode values to new ones */
function migrateMenuMode(mode: string | null | undefined): 'deny_all' | 'grant_selected' | 'inherit' | 'revoke_selected' | 'allow_all' {
  if (!mode) return 'inherit';
  if (mode === 'allow') return 'grant_selected';
  if (mode === 'deny') return 'revoke_selected';
  if (mode === 'deny_all' || mode === 'grant_selected' || mode === 'inherit' || mode === 'revoke_selected' || mode === 'allow_all') {
    return mode;
  }
  return 'inherit';
}

