import {
  Injectable,
  Inject,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { ulid } from 'ulid';
import { randomUUID } from 'crypto';
import { PrismaService, asPrismaJson } from '@pane/server-core';
import type { Prisma } from '@prisma/client';
import type { PaginatedResponse } from '@pane/server-core';
import { TenantStatus } from '@pane-mdg/shared';
import { generateCode } from '../../utils/generate-code';
import { SMS_PROVIDER, MDM_TENANT_SEEDER, BILLING_PROVIDER, SmsProvider, MdmTenantSeederProvider, BillingProvider } from '../../contracts';
import type { CreateTenantDto } from './dto/create-tenant.dto';
import { TenantsCrud } from './tenants-crud.helper';

@Injectable()
export class TenantsService {
  private readonly logger = new Logger(TenantsService.name);

  @Inject(TenantsCrud)
  private readonly tenantsCrud!: TenantsCrud;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(SMS_PROVIDER) private readonly smsProvider: SmsProvider,
    @Inject(MDM_TENANT_SEEDER) private readonly tenantSeeder: MdmTenantSeederProvider,
    @Inject(BILLING_PROVIDER) private readonly billingProvider: BillingProvider,
  ) {}

  private get model() { return this.prisma.tenant; }

  /** 租户查询默认 include（owner 信息） */
  private getInclude() {
    return {
      owner: {
        select: { id: true, username: true, realName: true, phone: true, email: true },
      },
    };
  }

  /** 敏感字段排除（永不返回密码） */
  private getOmit() {
    // adminPassword 列已从 Schema 移除（P0 安全修复），凭据真源唯一为 IamUser.passwordHash
    return {} as const;
  }

  // ── 查询 ──────────────────────────────────────────────────

  /** 分页查询租户列表（含 owner 信息） */
  async findAll(query: {
    page?: number;
    pageSize?: number;
    status?: string;
    search?: string;
  }): Promise<PaginatedResponse> {
    const page = Number(query.page) || 1;
    const pageSize = Number(query.pageSize) || 20;
    const skip = (page - 1) * pageSize;

    const where: Record<string, unknown> = {};
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { code: { contains: query.search, mode: 'insensitive' } },
        { name: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.model.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: this.getInclude(),
        omit: this.getOmit(),
      }),
      this.model.count({ where }),
    ]);

    return {
      data: items,
      meta: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  /** 查询单个租户详情（含关联统计 + owner） */
  async findOne(id: string) {
    const item = await this.model.findUnique({
      where: { id },
      include: {
        ...this.getInclude(),
        _count: {
          select: {
            settings: true,
          },
        },
      },
      omit: this.getOmit(),
    });
    if (!item) throw new NotFoundException(`租户 ${id} 不存在`);
    return item;
  }

  /** 根据租户编码查询（大小写不敏感，用于子域名解析） */
  async findByCode(code: string) {
    return this.model.findFirst({
      where: { code: { equals: code, mode: 'insensitive' } },
      omit: this.getOmit(),
    });
  }

  // ── 创建 ──────────────────────────────────────────────────

  /**
   * User-First 统一创建租户
   *
   * 流程：验证码校验 → 查找/创建 User(by phone) → 创建 Tenant → 创建 Membership → 赋予 tenant_admin 角色 → 自动初始化
   */
  async create(dto: CreateTenantDto) {
    // Step 0: 验证手机验证码
    await this.smsProvider.verify(dto.adminPhone, dto.verificationCode);

    // 确认租户编码唯一性
    const code = dto.code || await generateCode(this.prisma, 'Tenant', 'TNT', 6, 'tenants');
    const existing = await this.model.findUnique({ where: { code } });
    if (existing) throw new ConflictException('租户编码已存在');

    return this.prisma.$transaction(async (tx) => {
      // Step 1: 创建 User（用户）— 手机号必须全局唯一，不允许复用已有用户
      const existingUser = await tx.iamUser.findUnique({ where: { phone: dto.adminPhone } });
      if (existingUser) {
        throw new ConflictException('该手机号已被其他用户注册，请使用其他手机号创建租户');
      }

      // 同时校验用户名唯一性
      const existingByUsername = await tx.iamUser.findUnique({ where: { username: dto.adminUsername || dto.adminPhone } });
      if (existingByUsername) {
        throw new ConflictException('该用户名已存在，请使用其他用户名');
      }

      const passwordHash = await bcrypt.hash(dto.adminPassword, 10);
      const userId = randomUUID();
      const user = await this.tenantsCrud.createUser({
        data: {
          id: userId,
          username: dto.adminUsername || dto.adminPhone,
          passwordHash,
          realName: dto.adminRealName,
          phone: dto.adminPhone,
          status: 'active',
          userNature: 'tenant_admin',
          createdBy: userId, // 自注册场景：用户创建自己（纵深防御，避免 createdBy 为 NULL 导致数据过滤异常）
        },
      }, tx);

      // Step 2: 创建 Tenant
      //  ※ Tenant.adminPassword 列已不再写入（明文密码双源治理 P0-1）；
      //    凭据真源唯一为 IamUser.passwordHash。adminUsername 仅作展示冗余保留。
      const tenant = await this.tenantsCrud.createTenant({
        data: {
          id: ulid(),
          code,
          name: dto.name,
          ownerId: user.id,
          status: TenantStatus.ACTIVE,
          adminUsername: user.username,
        },
      }, tx);

      // Step 3: 创建 Membership（User ∈ Tenant）
      const membership = await this.tenantsCrud.createMembership({
        data: {
          tenantId: tenant.id,
          userId: user.id,
          sourceType: 'employee',
          displayName: dto.adminRealName,
          status: 'active',
        },
      }, tx);

      // Step 4: 写入 IamUserMenuPermission —— tenant_admin 全权限标记
      // 超管拥有 { systemCode: '*', menuCode: '*', mode: 'allow_all' } 语义。
      await this.tenantsCrud.createMenuPermission({
        data: {
          tenantId: tenant.id,
          membershipId: membership.id,
          systemCode: '*',
          menuCode: '*',
          mode: 'allow_all',
        },
      }, tx);

      // Step 5: 自动初始化（种子 MDM 数据 + 创建订阅/设置）
      await this.autoInitialize(tenant, { tx });

      this.logger.log('Tenant created (User-First): ( ), ownerId:', { code: tenant.code, name: tenant.name, id: user.id });
      return tenant;
    });
  }


  // ── 更新 ──────────────────────────────────────────────────

  /**
   * 更新租户基本信息
   *
   * 【安全策略】ownerId 不可修改 — Owner 是租户创建时唯一绑定的超级管理员，
   * 整个生命周期内保持不变（对标 Auth0 Organization Owner / Azure AD Global Admin）。
   */
  async update(id: string, dto: {
    name?: string;
    contactName?: string;
    contactPhone?: string;
    contactEmail?: string;
    updatedBy?: string;
  }) {
    // 显式防护：禁止通过任何途径修改 ownerId
    if ('ownerId' in (dto as Record<string, unknown>)) {
      throw new BadRequestException('Owner 不可修改，租户 Owner 在创建时唯一确定');
    }

    await this.findOne(id);

    const data: Record<string, unknown> = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.contactName !== undefined) data.contactName = dto.contactName;
    if (dto.contactPhone !== undefined) data.contactPhone = dto.contactPhone;
    if (dto.contactEmail !== undefined) data.contactEmail = dto.contactEmail;
    if (dto.updatedBy !== undefined) data.updatedBy = dto.updatedBy;

    return this.model.update({ where: { id }, data });
  }

  /**
   * 重置租户管理员密码
   *
   * 通过 owner 关系找到 IamUser，直接更新 passwordHash。
   */
  async resetPassword(id: string, newPassword: string) {
    const tenant = await this.findOne(id);

    const passwordHash = await bcrypt.hash(newPassword, 10);
     
    await this.tenantsCrud.updateUser({
      where: { id: tenant.ownerId },
      data: { passwordHash },
    });

    this.logger.log('Tenant owner password reset by admin', { code: tenant.code });
    return { success: true };
  }

  // ── 审批流 ──────────────────────────────────────────────

  /**
   * 审批通过 —— PENDING_APPROVAL → ACTIVE
   *
   * User-First 模型下，Owner 已在创建时关联，审批仅变更状态 + 自动初始化。
   */
  async approve(id: string, dto?: { updatedBy?: string }) {
    const tenant = await this.findOne(id);

    if (tenant.status !== TenantStatus.PENDING_APPROVAL) {
      throw new BadRequestException(
        `仅待审批状态的租户可审批，当前状态: ${tenant.status}`,
      );
    }

    const updated = await this.model.update({
      where: { id },
      data: {
        status: TenantStatus.ACTIVE,
        updatedBy: dto?.updatedBy ?? null,
      },
    });

    // 审批通过 → 自动初始化
    await this.autoInitialize(updated);

    this.logger.log('Tenant approved: , ownerId:', { code: updated.code, ownerId: tenant.ownerId });
    return updated;
  }

  /**
   * 驳回 —— PENDING_APPROVAL → REJECTED
   */
  async reject(id: string, dto: { rejectReason: string; updatedBy?: string }) {
    const tenant = await this.findOne(id);

    if (tenant.status !== TenantStatus.PENDING_APPROVAL) {
      throw new BadRequestException(
        `仅待审批状态的租户可驳回，当前状态: ${tenant.status}`,
      );
    }

    const updated = await this.model.update({
      where: { id },
      data: {
        status: TenantStatus.REJECTED,
        rejectReason: dto.rejectReason,
        updatedBy: dto.updatedBy ?? null,
      },
    });

    this.logger.log('Tenant rejected: , reason:', { code: updated.code, rejectReason: dto.rejectReason });
    return updated;
  }

  /**
   * 停用 —— ACTIVE → SUSPENDED
   */
  async suspend(id: string, updatedBy?: string) {
    const tenant = await this.findOne(id);

    if (tenant.status !== TenantStatus.ACTIVE) {
      throw new BadRequestException(
        `仅已激活状态的租户可停用，当前状态: ${tenant.status}`,
      );
    }

    return this.model.update({
      where: { id },
      data: { status: TenantStatus.SUSPENDED, updatedBy: updatedBy ?? null },
    });
  }

  // ── 自动初始化 ──────────────────────────────────────────

  /**
   * 自动初始化租户默认配置
   *
   * 1. 种子 MDM 主数据（通过 IndustryPack JSON 物理复制到租户空间）
   * 2. 创建默认订阅记录（TenantSubscription）
   * 3. 创建默认设置项（TenantSetting）
   *
   * @param options.trialHours - 试用时长（小时）；不传则默认 1 年（管理员创建）；自助注册传 24
   */
  private async autoInitialize(
    tenant: { id: string; code: string },
    options?: { trialHours?: number; tx?: Prisma.TransactionClient },
  ) {
    const tenantCode = tenant.code;
    this.logger.log('Auto-initializing tenant:', { tenantCode });
    // 使用事务客户端（如有），否则使用默认 PrismaService
    const db = options?.tx ?? this.prisma;

    // 1: 种子 MDM 主数据 — 使用默认行业包
    const industryCode = 'DEFAULT';

    const seedResult = await this.tenantSeeder.seedTenant(tenant.id, industryCode);
    this.logger.log('MDM seed completed:', { stringify: JSON.stringify(seedResult.counts) });

    // 2: 启动 Billing 域订阅（幂等：已有订阅则跳过）
    //    传入 tx 保证与租户创建在同一事务内（生产 A 级：杜绝孤儿订阅）
    await this.billingProvider.provisionTenantSubscription({
      tenantId: tenant.id,
      actor: 'system',
      tx: options?.tx,
    });

    // 3: 创建默认设置项
    const defaultSettings = [
      { category: 'FACTORY_INFO', key: 'factory_name', value: '', description: '工厂名称' },
      { category: 'BUSINESS_PARAMS', key: 'default_currency', value: 'CNY', description: '默认币种' },
      { category: 'FEATURE_CONFIG', key: 'enable_approval', value: true, description: '启用审批流' },
    ];

    await db.tenantSetting.createMany({
      data: defaultSettings.map((s) => ({
        id: ulid(),
        tenantId: tenant.id,
        category: s.category,
        key: s.key,
        // Prisma Json 字段接受异构类型（string | boolean），通过 asPrismaJson 转为 InputJsonValue
        value: asPrismaJson(s.value),
        description: s.description,
      })),
      skipDuplicates: true,
    });

    this.logger.log(
      'Tenant initialized: MDM seeded ( ), 1 billing subscription ( ), settings', { tenantCode, industryCode, length: defaultSettings.length },
    );
  }
}
