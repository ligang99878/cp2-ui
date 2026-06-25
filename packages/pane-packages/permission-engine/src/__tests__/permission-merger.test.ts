import type { UserPermissionMap } from '@pane/shared';
import { mergePermissions } from '../utils/permission-merger';

describe('mergePermissions', () => {
  it('should return empty map when no role maps provided', () => {
    expect(mergePermissions([])).toEqual({});
  });

  it('should return the single role map when only one is provided', () => {
    const roleMap: UserPermissionMap = {
      'iam:users': { ops: ['view', 'create'], df: [], cols: '*' },
    };
    const result = mergePermissions([roleMap]);
    expect(result).toEqual({
      'iam:users': { ops: ['view', 'create'], df: [], cols: '*' },
    });
  });

  it('should union operations from multiple roles', () => {
    const role1: UserPermissionMap = {
      'iam:users': { ops: ['view'], df: [], cols: [] },
    };
    const role2: UserPermissionMap = {
      'iam:users': { ops: ['view', 'create'], df: [], cols: [] },
    };
    const result = mergePermissions([role1, role2]);
    expect(result['iam:users']!.ops).toEqual(
      expect.arrayContaining(['view', 'create']),
    );
    expect(result['iam:users']!.ops).toHaveLength(2);
  });

  it('should keep "*" if any role has all columns', () => {
    const role1: UserPermissionMap = {
      'iam:users': { ops: [], df: [], cols: ['name', 'email'] },
    };
    const role2: UserPermissionMap = {
      'iam:users': { ops: [], df: [], cols: '*' },
    };
    const result = mergePermissions([role1, role2]);
    expect(result['iam:users']!.cols).toBe('*');
  });

  it('should union column arrays when neither role has "*"', () => {
    const role1: UserPermissionMap = {
      'iam:users': { ops: [], df: [], cols: ['name', 'email'] },
    };
    const role2: UserPermissionMap = {
      'iam:users': { ops: [], df: [], cols: ['email', 'phone'] },
    };
    const result = mergePermissions([role1, role2]);
    expect(result['iam:users']!.cols).toEqual(
      expect.arrayContaining(['name', 'email', 'phone']),
    );
    expect((result['iam:users']!.cols as string[]).length).toBe(3);
  });

  it('should merge disjoint menus from different roles', () => {
    const role1: UserPermissionMap = {
      'iam:users': { ops: ['view'], df: [], cols: '*' },
    };
    const role2: UserPermissionMap = {
      'iam:roles': { ops: ['view', 'create'], df: [], cols: '*' },
    };
    const result = mergePermissions([role1, role2]);
    expect(Object.keys(result)).toEqual(
      expect.arrayContaining(['iam:users', 'iam:roles']),
    );
  });

  it('should intersect denied data filters (only keep filters denied by BOTH)', () => {
    const role1: UserPermissionMap = {
      'iam:users': { ops: ['view'], df: ['other_users_data'], cols: '*' },
    };
    const role2: UserPermissionMap = {
      'iam:users': { ops: ['view'], df: ['other_users_data'], cols: '*' },
    };
    const result = mergePermissions([role1, role2]);
    // Both deny other_users_data → intersection keeps it
    expect(result['iam:users']!.df).toEqual(['other_users_data']);
  });

  it('should remove denied filter when one role allows it (intersection)', () => {
    const role1: UserPermissionMap = {
      'iam:users': { ops: ['view'], df: ['other_users_data'], cols: '*' },
    };
    const role2: UserPermissionMap = {
      'iam:users': { ops: ['view'], df: [], cols: '*' },
    };
    const result = mergePermissions([role1, role2]);
    // role2 does NOT deny other_users_data → intersection is empty
    expect(result['iam:users']!.df).toEqual([]);
  });

  it('should handle empty df arrays from both roles', () => {
    const role1: UserPermissionMap = {
      'iam:users': { ops: ['view'], df: [], cols: '*' },
    };
    const role2: UserPermissionMap = {
      'iam:users': { ops: ['create'], df: [], cols: '*' },
    };
    const result = mergePermissions([role1, role2]);
    expect(result['iam:users']!.df).toEqual([]);
    expect(result['iam:users']!.ops).toEqual(
      expect.arrayContaining(['view', 'create']),
    );
  });

  it('should handle multiple denied filters with intersection', () => {
    const role1: UserPermissionMap = {
      'iam:users': { ops: ['view'], df: ['filter_a', 'filter_b'], cols: '*' },
    };
    const role2: UserPermissionMap = {
      'iam:users': { ops: ['view'], df: ['filter_b', 'filter_c'], cols: '*' },
    };
    const result = mergePermissions([role1, role2]);
    // Intersection: only filter_b is denied by both
    expect(result['iam:users']!.df).toEqual(['filter_b']);
  });

  it('should handle three-way merge correctly', () => {
    const role1: UserPermissionMap = {
      'iam:users': { ops: ['view'], df: ['filter_a'], cols: ['name'] },
    };
    const role2: UserPermissionMap = {
      'iam:users': { ops: ['create'], df: ['filter_a'], cols: ['email'] },
    };
    const role3: UserPermissionMap = {
      'iam:users': { ops: ['update'], df: [], cols: ['phone'] },
    };
    const result = mergePermissions([role1, role2, role3]);
    // ops: union of all three
    expect(result['iam:users']!.ops).toEqual(
      expect.arrayContaining(['view', 'create', 'update']),
    );
    // df: after merging role1 + role2 → ['filter_a'], then intersect with role3 → []
    expect(result['iam:users']!.df).toEqual([]);
    // cols: union of all three
    expect(result['iam:users']!.cols).toEqual(
      expect.arrayContaining(['name', 'email', 'phone']),
    );
  });
});
