import { SuperAdminsService } from './super-admins.service';
import { CreateSuperAdminDto } from './dto/create-super-admin.dto';
import { UpdateSuperAdminDto } from './dto/update-super-admin.dto';
import { CreateMemberDto } from './dto/create-member.dto';
export declare class SuperAdminsController {
    private superAdminsService;
    constructor(superAdminsService: SuperAdminsService);
    findAll(page?: string, pageSize?: string, scope?: string): Promise<import("@pane/server-core").PaginatedResponse<unknown>>;
    create(dto: CreateSuperAdminDto): Promise<{
        id: string;
        username: string;
        realName: string | null;
        status: string;
        userNature: string;
    }>;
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
    disable(id: string, _body: Record<string, unknown>): Promise<{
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
    findMembers(id: string): Promise<({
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
    createMember(id: string, dto: CreateMemberDto): Promise<{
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
//# sourceMappingURL=super-admins.controller.d.ts.map