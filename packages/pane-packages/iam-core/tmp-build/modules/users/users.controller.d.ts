import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserQueryDto } from './dto/user-query.dto';
import { SendCreationCodeDto } from './dto/send-creation-code.dto';
import { BatchDeleteDto } from '@pane/server-core';
export declare class UsersController {
    private usersService;
    constructor(usersService: UsersService);
    findAll(query: UserQueryDto): Promise<import("@pane/server-core").PaginatedResponse<unknown>>;
    sendCreationCode(dto: SendCreationCodeDto): Promise<{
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
    removeBatch(dto: BatchDeleteDto): Promise<{
        deleted: number;
    }>;
    /**
     * Internal endpoint for sub-system PermissionsGuards.
     * Returns all API permission strings for a user.
     * // TODO: In monolith, internal service auth may be simplified
     */
    getUserPermissions(id: string): Promise<{
        data: string[];
    }>;
    findOne(id: string): Promise<unknown>;
    update(id: string, dto: UpdateUserDto): Promise<{
        memberships: {
            id: unknown;
            tenantId: unknown;
            sourceType: unknown;
            displayName: unknown;
            status: unknown;
        }[] | undefined;
    }>;
    remove(id: string): Promise<{
        deleted: boolean;
    }>;
}
//# sourceMappingURL=users.controller.d.ts.map