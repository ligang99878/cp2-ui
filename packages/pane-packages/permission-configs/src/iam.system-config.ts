import { defineSystemConfig } from '@pane/permission-engine';

/**
 * IAM 系统权限配置
 *
 * IAM 系统使用隐式资源标识（systemCode:menuCode.opCode），
 * 不需要显式 requires[]，因为 IAM 自身的 API 直接使用隐式格式。
 */
export const iamSystemConfig = defineSystemConfig({
  code: 'iam',
  name: '身份访问管理',
  version: '1.0.0',
  menus: [
    {
      code: 'users',
      name: '用户管理',
      path: '/users',
      icon: 'UserOutlined',
      sortOrder: 2,
      audience: 'platform',
      defaultMode: 'grant_selected',
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny' },
        { code: 'update', name: '编辑', default: 'deny' },
        { code: 'delete', name: '删除', default: 'deny' },
        { code: 'assign_role', name: '分配角色', default: 'deny' },
        { code: 'assign_permission', name: '分配权限', default: 'deny' },
        { code: 'reset_password', name: '重置密码', default: 'deny' },
      ],
      dataFilters: [
        { code: 'other_users_data', name: '可见他人数据', default: 'allow' },
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
      columns: [
        { code: 'username', name: '用户名', default: 'allow' },
        { code: 'realName', name: '姓名', default: 'allow' },
        { code: 'phone', name: '手机号', sensitive: true, default: 'deny' },
        { code: 'email', name: '邮箱', sensitive: true, default: 'deny' },
        { code: 'status', name: '状态', default: 'allow' },
        { code: 'lastLoginAt', name: '最后登录时间', default: 'allow' },
        { code: 'roles', name: '角色', default: 'allow' },
      ],
    },
    // 已废弃：角色管理菜单已移除，权限直接绑定用户（参见用户管理 -> assign_permission 操作）
    // {
    //   code: 'roles',
    //   name: '角色管理',
    //   path: '/roles',
    //   icon: 'TeamOutlined',
    //   sortOrder: 3,
    //   audience: 'platform',
    //   defaultMode: 'grant_selected',
    //   operations: [
    //     { code: 'view', name: '查看', default: 'allow' },
    //     { code: 'create', name: '新建', default: 'deny' },
    //     { code: 'update', name: '编辑', default: 'deny' },
    //     { code: 'delete', name: '删除', default: 'deny' },
    //     { code: 'assign_permission', name: '配置权限', default: 'deny' },
    //   ],
    //   columns: [
    //     { code: 'code', name: '角色编码', default: 'allow' },
    //     { code: 'name', name: '角色名称', default: 'allow' },
    //     { code: 'scope', name: '适用范围', default: 'allow' },
    //     { code: 'description', name: '描述', default: 'allow' },
    //     { code: 'isSystem', name: '系统角色', default: 'allow' },
    //     { code: 'userCount', name: '用户数', default: 'allow' },
    //   ],
    // },
    {
      code: 'memberships',
      name: '成员身份',
      path: '/memberships',
      icon: 'IdcardOutlined',
      sortOrder: 5,
      audience: 'tenant',
      defaultMode: 'grant_selected',
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
        { code: 'create', name: '新建', default: 'deny' },
        { code: 'update', name: '编辑', default: 'deny' },
        { code: 'delete', name: '删除', default: 'deny' },
        { code: 'manage-permissions', name: '管理权限', default: 'deny' },
      ],
      dataFilters: [
        { code: 'other_users_data', name: '可见他人数据', default: 'allow' },
        { code: 'organization_data', name: '组织数据过滤', default: 'allow' },
      ],
      columns: [
        { code: 'displayName', name: '显示名称', default: 'allow' },
        { code: 'sourceType', name: '来源类型', default: 'allow' },
        { code: 'status', name: '状态', default: 'allow' },
        { code: 'joinedAt', name: '加入时间', default: 'allow' },
        { code: 'roles', name: '角色', default: 'allow' },
      ],
    },
    {
      code: 'operation-logs',
      name: '操作日志',
      path: '/operation-logs',
      icon: 'FileTextOutlined',
      sortOrder: 6,
      audience: 'platform',
      defaultMode: 'grant_selected',
      operations: [
        { code: 'view', name: '查看', default: 'allow' },
      ],
      dataFilters: [
        { code: 'other_users_data', name: '可见他人操作', default: 'allow' },
      ],
      columns: [
        { code: 'action', name: '操作类型', default: 'allow' },
        { code: 'module', name: '模块', default: 'allow' },
        { code: 'targetType', name: '目标类型', default: 'allow' },
        { code: 'targetId', name: '目标 ID', default: 'allow' },
        { code: 'userId', name: '操作人', default: 'allow' },
        { code: 'ipAddress', name: 'IP 地址', default: 'allow' },
        { code: 'createdAt', name: '操作时间', default: 'allow' },
      ],
    },
  ],
});
