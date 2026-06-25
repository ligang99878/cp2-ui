import { SaveUserMenuPermissionDto } from './save-user-menu-permission.dto';
export declare class UpdateUserDto {
    username?: string;
    password?: string;
    realName?: string;
    phone?: string;
    email?: string;
    avatarUrl?: string;
    status?: string;
    /**
     * 用户级菜单权限（user-level menu permissions）
     *
     * 传入后由 UsersService.update 调用 UserMenuPermissionsService.batchSave 全量替换。
     * 需要同时走 membership 选择逻辑（默认取该用户唯一有效成员身份）。
     */
    permissions?: SaveUserMenuPermissionDto[];
}
//# sourceMappingURL=update-user.dto.d.ts.map