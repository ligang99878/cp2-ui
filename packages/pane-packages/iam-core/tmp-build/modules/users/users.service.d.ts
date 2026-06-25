import type Redis from 'ioredis';
import { PrismaService, BaseCrudService } from '@pane/server-core';
import type { EntityMeta } from '@pane/shared';
import type { SystemPermissionConfig } from '@pane/shared';
import { SmsProvider } from '../../contracts';
import { type CreateUserDto } from './dto/create-user.dto';
import { type UpdateUserDto } from './dto/update-user.dto';
import type { UserQueryDto } from './dto/user-query.dto';
import { UserMenuPermissionsService } from './user-menu-permissions.service';
export declare class UsersService extends BaseCrudService {
    private systemConfigs;
    private readonly smsProvider;
    private readonly userMenuPermissions;
    private readonly redis;
    private readonly usersCrud;
    constructor(prisma: PrismaService, systemConfigs: SystemPermissionConfig[], smsProvider: SmsProvider, userMenuPermissions: UserMenuPermissionsService, redis: Redis);
    getMeta(): EntityMeta;
    getModel(): {
        findMany(args?: unknown): Promise<unknown[]>;
        findUnique(args: unknown): Promise<unknown>;
        count(args?: unknown): Promise<number>;
        delete(args: unknown): Promise<unknown>;
        deleteMany(args?: unknown): Promise<{
            count: number;
        }>;
    };
    getInclude(): {
        memberships: {
            where: {
                isDeleted: boolean;
            };
        };
    };
    findAll(query: UserQueryDto, additionalWhere?: Record<string, unknown>): Promise<import("@pane/server-core").PaginatedResponse<unknown>>;
    transformItem(user: Record<string, unknown>): {
        memberships: {
            id: unknown;
            tenantId: unknown;
            sourceType: unknown;
            displayName: unknown;
            status: unknown;
        }[] | undefined;
    };
    /**
     * 发送用户创建验证码
     */
    sendCreationCode(phone: string): Promise<{
        message: string;
    }>;
    create(dto: CreateUserDto): Promise<{
        memberships: {
            id: unknown;
            tenantId: unknown;
            sourceType: unknown;
            displayName: unknown;
            status: unknown;
        }[] | undefined;
    }>;
    update(id: string, dto: UpdateUserDto): Promise<{
        memberships: {
            id: unknown;
            tenantId: unknown;
            sourceType: unknown;
            displayName: unknown;
            status: unknown;
        }[] | undefined;
    }>;
    /**
     * Resolve all API permission strings for a user.
     * 基于 IamUserMenuPermission 查询，替代原来通过角色关联表的实现。
     */
    private readonly logger;
    getUserPermissions(userId: string): Promise<string[]>;
}
//# sourceMappingURL=users.service.d.ts.map