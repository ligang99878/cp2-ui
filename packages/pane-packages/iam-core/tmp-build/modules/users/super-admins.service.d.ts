import { PrismaService } from '@pane/server-core';
import type { PaginatedResponse } from '@pane/server-core';
import { type CreateSuperAdminDto } from './dto/create-super-admin.dto';
import { type UpdateSuperAdminDto } from './dto/update-super-admin.dto';
import { type CreateMemberDto } from './dto/create-member.dto';
import { AuthTokenService } from '../auth/auth-token.service';
import { IamUsersCrud } from './iam-users-crud.helper';
/**
 * 超级管理员管理服务
 *
 * 管理平台/租户/合作伙伴级超级管理员账户的 CRUD 操作。
 * 遵循 User-First 模型：IamUser.userNature 字段区分管理员类型，
 * 权限通过 IamUserMenuPermission 直接绑定 membership。
 */
export declare class SuperAdminsService {
    private readonly prisma;
    private readonly tokenService;
    private readonly usersCrud;
    constructor(prisma: PrismaService, tokenService: AuthTokenService, usersCrud: IamUsersCrud);
    findAll(query?: {
        page?: number;
        pageSize?: number;
        scope?: string;
    }): Promise<PaginatedResponse>;
    findOne(id: string): Promise<{
        id: string;
        createdAt: Date;
        username: string;
        phone: string | null;
        realName: string | null;
        email: string | null;
        status: string;
        lastLoginAt: Date | null;
        userNature: string;
    }>;
    /**
     * 判定指定用户是否为平台超管（userNature = 'platform_admin'）。
     * 平台超管为系统预置，禁止通过 API 修改角色或禁用。
     */
    private isPlatformSuperAdmin;
    create(dto: CreateSuperAdminDto): Promise<{
        id: string;
        username: string;
        realName: string | null;
        status: string;
        userNature: string;
    }>;
    update(id: string, dto: UpdateSuperAdminDto): Promise<{
        id: string;
        createdBy: string | null;
        updatedBy: string | null;
        createdAt: Date;
        updatedAt: Date;
        isDeleted: boolean;
        username: string;
        phone: string | null;
        passwordHash: string;
        realName: string | null;
        email: string | null;
        avatarUrl: string | null;
        status: string;
        lastLoginAt: Date | null;
        userNature: string;
        createdByUserId: string | null;
    }>;
    disable(id: string): Promise<{
        id: string;
        createdBy: string | null;
        updatedBy: string | null;
        createdAt: Date;
        updatedAt: Date;
        isDeleted: boolean;
        username: string;
        phone: string | null;
        passwordHash: string;
        realName: string | null;
        email: string | null;
        avatarUrl: string | null;
        status: string;
        lastLoginAt: Date | null;
        userNature: string;
        createdByUserId: string | null;
    }>;
    findMembers(superAdminId: string): Promise<({
        memberships: {
            id: string;
            tenantId: string;
            status: string;
            displayName: string | null;
        }[];
    } & {
        id: string;
        createdBy: string | null;
        updatedBy: string | null;
        createdAt: Date;
        updatedAt: Date;
        isDeleted: boolean;
        username: string;
        phone: string | null;
        passwordHash: string;
        realName: string | null;
        email: string | null;
        avatarUrl: string | null;
        status: string;
        lastLoginAt: Date | null;
        userNature: string;
        createdByUserId: string | null;
    })[]>;
    createMember(superAdminId: string, dto: CreateMemberDto): Promise<{
        id: string;
        createdBy: string | null;
        updatedBy: string | null;
        createdAt: Date;
        updatedAt: Date;
        isDeleted: boolean;
        username: string;
        phone: string | null;
        passwordHash: string;
        realName: string | null;
        email: string | null;
        avatarUrl: string | null;
        status: string;
        lastLoginAt: Date | null;
        userNature: string;
        createdByUserId: string | null;
    }>;
}
//# sourceMappingURL=super-admins.service.d.ts.map