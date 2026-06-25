import type { SystemPermissionConfig } from '@pane/shared';
import {
  buildUserPermissionMap,
  type RoleMenuPermissionRecord,
  type RoleMode,
} from '../utils/jwt-permission-builder';

/** Shared test fixtures — new model: JSON-based records, boundary-based data filters */
const systemConfigs: SystemPermissionConfig[] = [
  {
    code: 'iam',
    name: 'IAM',
    version: '1.0.0',
    menus: [
      {
        code: 'users',
        name: 'Users',
        defaultMode: 'grant_selected',
        operations: [
          { code: 'view', name: 'View', default: 'deny' },
          { code: 'create', name: 'Create', default: 'deny' },
          { code: 'update', name: 'Update', default: 'deny' },
          { code: 'delete', name: 'Delete', default: 'deny' },
        ],
        dataFilters: [
          { code: 'other_users_data', name: 'Other Users Data', default: 'allow' },
        ],
        columns: [
          { code: 'name', name: 'Name', default: 'allow' },
          { code: 'email', name: 'Email', default: 'allow' },
          { code: 'phone', name: 'Phone', sensitive: true, default: 'deny' },
        ],
      },
      {
        code: 'roles',
        name: 'Roles',
        defaultMode: 'grant_selected',
        operations: [
          { code: 'view', name: 'View', default: 'deny' },
          { code: 'create', name: 'Create', default: 'deny' },
        ],
        dataFilters: [],
        columns: [
          { code: 'name', name: 'Name', default: 'allow' },
          { code: 'code', name: 'Code', default: 'allow' },
        ],
      },
    ],
  },
];

describe('buildUserPermissionMap', () => {
  it('should return empty map when no records and no roleModeLookup', () => {
    const result = buildUserPermissionMap([], systemConfigs);
    expect(result).toEqual({});
  });

  it('should build map for a single role with grant_selected menu', () => {
    const records: RoleMenuPermissionRecord[] = [
      {
        roleId: 'role-1',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'grant_selected',
        operations: { view: 'allow', create: 'allow' },
        dataFilters: {},
        columns: {},
      },
    ];
    const roleModeLookup: Record<string, RoleMode> = { 'role-1': 'custom' };

    const result = buildUserPermissionMap(records, systemConfigs, roleModeLookup);

    expect(result['iam:users']).toBeDefined();
    expect(result['iam:users']!.ops).toEqual(
      expect.arrayContaining(['view', 'create']),
    );
    // grant_selected base=deny: unmentioned data filters are denied
    expect(result['iam:users']!.df).toEqual(['other_users_data']);
    // grant_selected base=deny: unmentioned columns are denied → empty cols
    expect(result['iam:users']!.cols).toEqual([]);
  });

  it('should build map with explicit column and data filter overrides', () => {
    const records: RoleMenuPermissionRecord[] = [
      {
        roleId: 'role-1',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'grant_selected',
        operations: { view: 'allow' },
        dataFilters: { other_users_data: 'deny' },
        columns: { name: 'allow', email: 'allow', phone: 'allow' },
      },
    ];
    const roleModeLookup: Record<string, RoleMode> = { 'role-1': 'custom' };

    const result = buildUserPermissionMap(records, systemConfigs, roleModeLookup);

    expect(result['iam:users']!.ops).toEqual(['view']);
    // other_users_data denied → appears in df
    expect(result['iam:users']!.df).toEqual(['other_users_data']);
    // all columns explicitly allowed
    expect(result['iam:users']!.cols).toBe('*');
  });

  it('should handle revoke_selected mode (base is allow)', () => {
    const records: RoleMenuPermissionRecord[] = [
      {
        roleId: 'role-1',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'revoke_selected',
        operations: { delete: 'deny' },
        dataFilters: {},
        columns: { phone: 'deny' },
      },
    ];
    const roleModeLookup: Record<string, RoleMode> = { 'role-1': 'custom' };

    const result = buildUserPermissionMap(records, systemConfigs, roleModeLookup);

    // revoke_selected: base is allow, only 'delete' is denied
    expect(result['iam:users']!.ops).toEqual(
      expect.arrayContaining(['view', 'create', 'update']),
    );
    expect(result['iam:users']!.ops).not.toContain('delete');
    // data filters: unmentioned → base allow → allowed → not in df
    expect(result['iam:users']!.df).toEqual([]);
    // columns: phone denied, rest allowed by base
    expect(result['iam:users']!.cols).toEqual(
      expect.arrayContaining(['name', 'email']),
    );
    expect(result['iam:users']!.cols).not.toContain('phone');
  });

  it('should handle inherit mode resolving to config defaultMode', () => {
    const records: RoleMenuPermissionRecord[] = [
      {
        roleId: 'role-1',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'inherit',
        operations: { view: 'allow', create: 'allow' },
        dataFilters: {},
        columns: { name: 'allow', email: 'allow' },
      },
    ];
    const roleModeLookup: Record<string, RoleMode> = { 'role-1': 'custom' };

    const result = buildUserPermissionMap(records, systemConfigs, roleModeLookup);

    // inherit → config defaultMode = grant_selected
    expect(result['iam:users']).toBeDefined();
    expect(result['iam:users']!.ops).toEqual(
      expect.arrayContaining(['view', 'create']),
    );
  });

  it('should handle deny_all menu mode', () => {
    const records: RoleMenuPermissionRecord[] = [
      {
        roleId: 'role-1',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'deny_all',
        operations: {},
        dataFilters: {},
        columns: {},
      },
    ];
    const roleModeLookup: Record<string, RoleMode> = { 'role-1': 'custom' };

    const result = buildUserPermissionMap(records, systemConfigs, roleModeLookup);

    // deny_all menu → not in map
    expect(result['iam:users']).toBeUndefined();
  });

  it('should handle allow_all menu mode', () => {
    const records: RoleMenuPermissionRecord[] = [
      {
        roleId: 'role-1',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'allow_all',
        operations: {},
        dataFilters: {},
        columns: {},
      },
    ];
    const roleModeLookup: Record<string, RoleMode> = { 'role-1': 'custom' };

    const result = buildUserPermissionMap(records, systemConfigs, roleModeLookup);

    // allow_all → full access
    expect(result['iam:users']!.ops).toEqual(
      expect.arrayContaining(['view', 'create', 'update', 'delete']),
    );
    expect(result['iam:users']!.df).toEqual([]);
    expect(result['iam:users']!.cols).toBe('*');
  });

  it('should handle role-level deny_all mode (all menus denied)', () => {
    const records: RoleMenuPermissionRecord[] = [
      {
        roleId: 'role-1',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'grant_selected',
        operations: { view: 'allow' },
        dataFilters: {},
        columns: { name: 'allow' },
      },
    ];
    const roleModeLookup: Record<string, RoleMode> = { 'role-1': 'deny_all' };

    const result = buildUserPermissionMap(records, systemConfigs, roleModeLookup);

    // Role-level deny_all → empty map regardless of records
    expect(result).toEqual({});
  });

  it('should handle role-level allow_all mode (all menus fully accessible)', () => {
    const roleModeLookup: Record<string, RoleMode> = { 'role-1': 'allow_all' };

    const result = buildUserPermissionMap([], systemConfigs, roleModeLookup);

    // Role-level allow_all → all menus from systemConfigs get full access
    expect(result['iam:users']).toBeDefined();
    expect(result['iam:users']!.ops).toEqual(
      expect.arrayContaining(['view', 'create', 'update', 'delete']),
    );
    expect(result['iam:users']!.df).toEqual([]);
    expect(result['iam:users']!.cols).toBe('*');

    expect(result['iam:roles']).toBeDefined();
    expect(result['iam:roles']!.ops).toEqual(
      expect.arrayContaining(['view', 'create']),
    );
  });

  it('should handle role-level custom (unassigned menus follow config defaults)', () => {
    // Only assign 'users' menu with deny_all; 'roles' is unassigned.
    // With custom mode, unassigned menus resolve to config defaultMode (grant_selected),
    // and since there are no item overrides, all ops are denied → menu not in map.
    const records: RoleMenuPermissionRecord[] = [
      {
        roleId: 'role-1',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'deny_all',
        operations: {},
        dataFilters: {},
        columns: {},
      },
    ];
    const roleModeLookup: Record<string, RoleMode> = { 'role-1': 'custom' };

    const result = buildUserPermissionMap(records, systemConfigs, roleModeLookup);

    // users is deny_all → not in map
    expect(result['iam:users']).toBeUndefined();
    // roles is unassigned → config default grant_selected, no items → denied
    expect(result['iam:roles']).toBeUndefined();
  });

  it('should handle role-level custom (assigned menus use their record mode)', () => {
    // Only assign 'users' menu with allow_all; 'roles' is unassigned.
    const records: RoleMenuPermissionRecord[] = [
      {
        roleId: 'role-1',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'allow_all',
        operations: {},
        dataFilters: {},
        columns: {},
      },
    ];
    const roleModeLookup: Record<string, RoleMode> = { 'role-1': 'custom' };

    const result = buildUserPermissionMap(records, systemConfigs, roleModeLookup);

    // users is allow_all → full access
    expect(result['iam:users']).toBeDefined();
    // roles is unassigned → config default grant_selected, no items → denied
    expect(result['iam:roles']).toBeUndefined();
  });

  it('should merge permissions across multiple roles (union ops, intersection df)', () => {
    const records: RoleMenuPermissionRecord[] = [
      {
        roleId: 'role-1',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'grant_selected',
        operations: { view: 'allow' },
        dataFilters: { other_users_data: 'deny' },
        columns: { name: 'allow' },
      },
      {
        roleId: 'role-2',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'grant_selected',
        operations: { view: 'allow', create: 'allow', update: 'allow' },
        dataFilters: { other_users_data: 'allow' },
        columns: { name: 'allow', email: 'allow', phone: 'allow' },
      },
    ];
    const roleModeLookup: Record<string, RoleMode> = {
      'role-1': 'custom',
      'role-2': 'custom',
    };

    const result = buildUserPermissionMap(records, systemConfigs, roleModeLookup);

    // Ops: union → view, create, update
    expect(result['iam:users']!.ops).toEqual(
      expect.arrayContaining(['view', 'create', 'update']),
    );
    // df: role-1 denies other_users_data, role-2 explicitly allows it
    // Intersection of denied = only filters denied by BOTH → empty
    expect(result['iam:users']!.df).toEqual([]);
    // Cols: union
    expect(result['iam:users']!.cols).toBe('*');
  });

  it('should intersect denied data filters (both roles must deny)', () => {
    const records: RoleMenuPermissionRecord[] = [
      {
        roleId: 'role-1',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'grant_selected',
        operations: { view: 'allow' },
        dataFilters: { other_users_data: 'deny' },
        columns: { name: 'allow' },
      },
      {
        roleId: 'role-2',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'grant_selected',
        operations: { view: 'allow' },
        dataFilters: { other_users_data: 'deny' },
        columns: { name: 'allow' },
      },
    ];
    const roleModeLookup: Record<string, RoleMode> = {
      'role-1': 'custom',
      'role-2': 'custom',
    };

    const result = buildUserPermissionMap(records, systemConfigs, roleModeLookup);

    // Both roles deny other_users_data → intersection keeps it
    expect(result['iam:users']!.df).toEqual(['other_users_data']);
  });

  it('should return null grant when no operations are allowed', () => {
    const records: RoleMenuPermissionRecord[] = [
      {
        roleId: 'role-1',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'grant_selected',
        operations: {},
        dataFilters: {},
        columns: {},
      },
    ];
    const roleModeLookup: Record<string, RoleMode> = { 'role-1': 'custom' };

    const result = buildUserPermissionMap(records, systemConfigs, roleModeLookup);

    // grant_selected with no operations allowed → menu not in map
    expect(result['iam:users']).toBeUndefined();
  });

  it('should handle disjoint menus across roles', () => {
    const records: RoleMenuPermissionRecord[] = [
      {
        roleId: 'role-1',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'grant_selected',
        operations: { view: 'allow' },
        dataFilters: {},
        columns: { name: 'allow' },
      },
      {
        roleId: 'role-2',
        systemCode: 'iam',
        menuCode: 'roles',
        mode: 'grant_selected',
        operations: { view: 'allow', create: 'allow' },
        dataFilters: {},
        columns: {},
      },
    ];
    const roleModeLookup: Record<string, RoleMode> = {
      'role-1': 'custom',
      'role-2': 'custom',
    };

    const result = buildUserPermissionMap(records, systemConfigs, roleModeLookup);

    expect(Object.keys(result)).toEqual(
      expect.arrayContaining(['iam:users', 'iam:roles']),
    );
    expect(result['iam:users']!.ops).toEqual(['view']);
    expect(result['iam:roles']!.ops).toEqual(
      expect.arrayContaining(['view', 'create']),
    );
  });

  it('should resolve "inherit" item mode to config default', () => {
    const records: RoleMenuPermissionRecord[] = [
      {
        roleId: 'role-1',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'grant_selected',
        operations: { view: 'allow', create: 'inherit' },
        dataFilters: { other_users_data: 'inherit' },
        columns: { name: 'inherit', phone: 'inherit' },
      },
    ];
    const roleModeLookup: Record<string, RoleMode> = { 'role-1': 'custom' };

    const result = buildUserPermissionMap(records, systemConfigs, roleModeLookup);

    // view=allow → in ops; create=inherit, config default=deny → denied
    expect(result['iam:users']!.ops).toEqual(['view']);
    // other_users_data=inherit, config default=allow → allowed → NOT in df
    expect(result['iam:users']!.df).toEqual([]);
    // name=inherit, config default=allow → allowed
    // phone=inherit, config default=deny → denied
    expect(result['iam:users']!.cols).toEqual(['name']);
  });

  it('should handle "*" columns when all columns are allowed', () => {
    const records: RoleMenuPermissionRecord[] = [
      {
        roleId: 'role-1',
        systemCode: 'iam',
        menuCode: 'roles',
        mode: 'grant_selected',
        operations: { view: 'allow' },
        dataFilters: {},
        columns: { name: 'allow', code: 'allow' },
      },
    ];
    const roleModeLookup: Record<string, RoleMode> = { 'role-1': 'custom' };

    const result = buildUserPermissionMap(records, systemConfigs, roleModeLookup);

    // All columns (name, code) explicitly allowed → '*'
    expect(result['iam:roles']!.cols).toBe('*');
  });

  it('should default roleMode to custom when not in lookup', () => {
    const records: RoleMenuPermissionRecord[] = [
      {
        roleId: 'role-1',
        systemCode: 'iam',
        menuCode: 'users',
        mode: 'allow_all',
        operations: {},
        dataFilters: {},
        columns: {},
      },
    ];
    // No roleModeLookup provided — should default to custom
    const result = buildUserPermissionMap(records, systemConfigs);

    // custom role + allow_all menu → full access
    expect(result['iam:users']).toBeDefined();
    expect(result['iam:users']!.ops).toEqual(
      expect.arrayContaining(['view', 'create', 'update', 'delete']),
    );
    // roles menu not assigned → config default (grant_selected, no items) → denied
    expect(result['iam:roles']).toBeUndefined();
  });
});
