import { PaginationDto } from '@pane/server-core';
export declare class UserQueryDto extends PaginationDto {
    username?: string;
    realName?: string;
    email?: string;
    status?: string;
    roleIds?: string[];
    /**
     * 按角色 scope 过滤用户：platform / tenant / partner。
     * 通过 memberships -> memberRoles -> role.scope 关联过滤。
     */
    scope?: string;
    sortBy?: string;
}
//# sourceMappingURL=user-query.dto.d.ts.map