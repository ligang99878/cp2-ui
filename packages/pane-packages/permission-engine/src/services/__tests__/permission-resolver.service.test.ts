import { PermissionResolverService } from '../permission-resolver.service';

// ── Test suite ──────────────────────────────────────────────────

describe('PermissionResolverService', () => {
  let service: PermissionResolverService;

  beforeEach(() => {
    service = new PermissionResolverService();
  });

  describe('getPermissionMap', () => {
    it('应该返回用户的完整权限映射表', () => {
      const user = {
        sub: 'user-1',
        menuPerms: {
          'iam:users': { ops: ['view', 'create'], df: [], cols: '*' },
          'oa:leave_requests': { ops: ['view'], df: ['other_users_data'], cols: ['applicant', 'status'] },
        },
      };

      const result = service.getPermissionMap(user);

      expect(result).toEqual(user.menuPerms);
    });

    it('用户无 menuPerms 时应该返回空对象', () => {
      const user = { sub: 'user-1' };

      const result = service.getPermissionMap(user);

      expect(result).toEqual({});
    });
  });

  describe('getMenuGrant', () => {
    it('应该返回指定菜单的权限授权信息', () => {
      const user = {
        sub: 'user-1',
        menuPerms: {
          'iam:users': { ops: ['view', 'create'], df: [], cols: '*' },
        },
      };

      const grant = service.getMenuGrant(user, 'iam', 'users');

      expect(grant).toEqual({ ops: ['view', 'create'], df: [], cols: '*' });
    });

    it('用户无该菜单权限时应该返回 undefined', () => {
      const user = {
        sub: 'user-1',
        menuPerms: {
          'iam:users': { ops: ['view'], df: [], cols: '*' },
        },
      };

      const grant = service.getMenuGrant(user, 'oa', 'leave_requests');

      expect(grant).toBeUndefined();
    });
  });

  describe('hasMenuAccess', () => {
    it('用户有菜单权限时应该返回 true', () => {
      const user = {
        sub: 'user-1',
        menuPerms: {
          'iam:users': { ops: ['view'], df: [], cols: '*' },
        },
      };

      expect(service.hasMenuAccess(user, 'iam', 'users')).toBe(true);
    });

    it('用户无菜单权限时应该返回 false', () => {
      const user = {
        sub: 'user-1',
        menuPerms: {},
      };

      expect(service.hasMenuAccess(user, 'iam', 'users')).toBe(false);
    });
  });

  describe('hasOperation', () => {
    it('用户有指定操作权限时应该返回 true', () => {
      const user = {
        sub: 'user-1',
        menuPerms: {
          'iam:users': { ops: ['view', 'create', 'delete'], df: [], cols: '*' },
        },
      };

      expect(service.hasOperation(user, 'iam', 'users', 'create')).toBe(true);
    });

    it('用户无指定操作权限时应该返回 false', () => {
      const user = {
        sub: 'user-1',
        menuPerms: {
          'iam:users': { ops: ['view'], df: [], cols: '*' },
        },
      };

      expect(service.hasOperation(user, 'iam', 'users', 'delete')).toBe(false);
    });

    it('用户无该菜单权限时应该返回 false', () => {
      const user = {
        sub: 'user-1',
        menuPerms: {},
      };

      expect(service.hasOperation(user, 'iam', 'users', 'view')).toBe(false);
    });
  });

  describe('getAllowedColumns', () => {
    it('用户有列限制时应该返回列代码数组', () => {
      const user = {
        sub: 'user-1',
        menuPerms: {
          'oa:leave_requests': { ops: ['view'], df: [], cols: ['applicant', 'status'] },
        },
      };

      expect(service.getAllowedColumns(user, 'oa', 'leave_requests')).toEqual(['applicant', 'status']);
    });

    it('用户有全部列权限时应该返回 "*" ', () => {
      const user = {
        sub: 'user-1',
        menuPerms: {
          'oa:leave_requests': { ops: ['view'], df: [], cols: '*' },
        },
      };

      expect(service.getAllowedColumns(user, 'oa', 'leave_requests')).toBe('*');
    });

    it('用户无该菜单权限时应该返回空数组', () => {
      const user = {
        sub: 'user-1',
        menuPerms: {},
      };

      expect(service.getAllowedColumns(user, 'oa', 'leave_requests')).toEqual([]);
    });
  });

  describe('getDeniedFilters', () => {
    it('df 为数组时应该返回该数组', () => {
      const user = {
        sub: 'user-1',
        menuPerms: {
          'oa:leave_requests': { ops: ['view'], df: ['other_users_data', 'organization_data'], cols: '*' },
        },
      };

      expect(service.getDeniedFilters(user, 'oa', 'leave_requests')).toEqual([
        'other_users_data',
        'organization_data',
      ]);
    });

    it('df 为字符串时应该返回包含该字符串的数组（向后兼容）', () => {
      const user = {
        sub: 'user-1',
        menuPerms: {
          'oa:leave_requests': { ops: ['view'], df: 'other_users_data', cols: '*' },
        },
      };

      expect(service.getDeniedFilters(user, 'oa', 'leave_requests')).toEqual(['other_users_data']);
    });

    it('df 为空字符串时应该返回空数组（向后兼容）', () => {
      const user = {
        sub: 'user-1',
        menuPerms: {
          'oa:leave_requests': { ops: ['view'], df: '', cols: '*' },
        },
      };

      expect(service.getDeniedFilters(user, 'oa', 'leave_requests')).toEqual([]);
    });

    it('df 为空数组时应该返回空数组', () => {
      const user = {
        sub: 'user-1',
        menuPerms: {
          'oa:leave_requests': { ops: ['view'], df: [], cols: '*' },
        },
      };

      expect(service.getDeniedFilters(user, 'oa', 'leave_requests')).toEqual([]);
    });

    it('用户无该菜单权限时应该返回空数组', () => {
      const user = {
        sub: 'user-1',
        menuPerms: {},
      };

      expect(service.getDeniedFilters(user, 'oa', 'leave_requests')).toEqual([]);
    });
  });
});
