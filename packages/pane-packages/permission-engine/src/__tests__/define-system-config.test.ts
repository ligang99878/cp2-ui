import type { SystemPermissionConfig } from '@pane/shared';
import { defineSystemConfig } from '../config/define-system-config';

/** Minimal valid config for testing (new model with defaults) */
function makeValidConfig(
  overrides?: Partial<SystemPermissionConfig>,
): SystemPermissionConfig {
  return {
    code: 'test',
    name: 'Test System',
    version: '1.0.0',
    menus: [
      {
        code: 'users',
        name: 'Users',
        defaultMode: 'grant_selected',
        operations: [{ code: 'view', name: 'View', default: 'deny' }],
        dataFilters: [{ code: 'other_users_data', name: 'Other Users Data', default: 'allow' }],
        columns: [{ code: 'name', name: 'Name', default: 'allow' }],
      },
    ],
    ...overrides,
  };
}

describe('defineSystemConfig', () => {
  it('should return the config when valid', () => {
    const config = makeValidConfig();
    const result = defineSystemConfig(config);
    expect(result).toBe(config);
  });

  it('should throw when code is missing', () => {
    expect(() => defineSystemConfig(makeValidConfig({ code: '' }))).toThrow(
      'code is required',
    );
  });

  it('should throw when name is missing', () => {
    expect(() => defineSystemConfig(makeValidConfig({ name: '' }))).toThrow(
      'name is required',
    );
  });

  it('should throw when version is missing', () => {
    expect(() =>
      defineSystemConfig(makeValidConfig({ version: '' })),
    ).toThrow('version is required');
  });

  it('should throw on duplicate menu codes', () => {
    expect(() =>
      defineSystemConfig(
        makeValidConfig({
          menus: [
            {
              code: 'users',
              name: 'Users',
              operations: [],
              dataFilters: [],
              columns: [],
            },
            {
              code: 'users',
              name: 'Users Copy',
              operations: [],
              dataFilters: [],
              columns: [],
            },
          ],
        }),
      ),
    ).toThrow('duplicate menu code "users"');
  });

  it('should throw on duplicate operation codes within a menu', () => {
    expect(() =>
      defineSystemConfig(
        makeValidConfig({
          menus: [
            {
              code: 'users',
              name: 'Users',
              operations: [
                { code: 'view', name: 'View' },
                { code: 'view', name: 'View Again' },
              ],
              dataFilters: [],
              columns: [],
            },
          ],
        }),
      ),
    ).toThrow('duplicate operation code "view"');
  });

  it('should throw on duplicate data filter codes within a menu', () => {
    expect(() =>
      defineSystemConfig(
        makeValidConfig({
          menus: [
            {
              code: 'users',
              name: 'Users',
              operations: [],
              dataFilters: [
                { code: 'other_users_data', name: 'Other', default: 'allow' },
                { code: 'other_users_data', name: 'Other Copy', default: 'deny' },
              ],
              columns: [],
            },
          ],
        }),
      ),
    ).toThrow('duplicate data filter code "other_users_data"');
  });

  it('should throw on duplicate column codes within a menu', () => {
    expect(() =>
      defineSystemConfig(
        makeValidConfig({
          menus: [
            {
              code: 'users',
              name: 'Users',
              operations: [],
              dataFilters: [],
              columns: [
                { code: 'name', name: 'Name' },
                { code: 'name', name: 'Name Copy' },
              ],
            },
          ],
        }),
      ),
    ).toThrow('duplicate column code "name"');
  });

  it('should allow multiple menus with unique codes', () => {
    const config = makeValidConfig({
      menus: [
        {
          code: 'users',
          name: 'Users',
          operations: [],
          dataFilters: [],
          columns: [],
        },
        {
          code: 'roles',
          name: 'Roles',
          operations: [],
          dataFilters: [],
          columns: [],
        },
      ],
    });
    expect(() => defineSystemConfig(config)).not.toThrow();
  });

  it('should throw on invalid defaultMode for a menu', () => {
    expect(() =>
      defineSystemConfig(
        makeValidConfig({
          menus: [
            {
              code: 'users',
              name: 'Users',
              defaultMode: 'invalid_mode' as never,
              operations: [],
              dataFilters: [],
              columns: [],
            },
          ],
        }),
      ),
    ).toThrow('invalid defaultMode');
  });

  it('should throw on invalid default for an operation', () => {
    expect(() =>
      defineSystemConfig(
        makeValidConfig({
          menus: [
            {
              code: 'users',
              name: 'Users',
              operations: [
                { code: 'view', name: 'View', default: 'invalid' as never },
              ],
              dataFilters: [],
              columns: [],
            },
          ],
        }),
      ),
    ).toThrow('invalid default');
  });

  it('should throw on invalid default for a data filter', () => {
    expect(() =>
      defineSystemConfig(
        makeValidConfig({
          menus: [
            {
              code: 'users',
              name: 'Users',
              operations: [],
              dataFilters: [
                { code: 'df1', name: 'Filter', default: 'invalid' as never },
              ],
              columns: [],
            },
          ],
        }),
      ),
    ).toThrow('invalid default');
  });

  it('should throw on invalid default for a column', () => {
    expect(() =>
      defineSystemConfig(
        makeValidConfig({
          menus: [
            {
              code: 'users',
              name: 'Users',
              operations: [],
              dataFilters: [],
              columns: [
                { code: 'name', name: 'Name', default: 'invalid' as never },
              ],
            },
          ],
        }),
      ),
    ).toThrow('invalid default');
  });

  it('should accept config without optional defaults', () => {
    const config = makeValidConfig({
      menus: [
        {
          code: 'users',
          name: 'Users',
          // no defaultMode
          operations: [{ code: 'view', name: 'View' }], // no default
          dataFilters: [{ code: 'df1', name: 'Filter' }], // no default
          columns: [{ code: 'name', name: 'Name' }], // no default
        },
      ],
    });
    expect(() => defineSystemConfig(config)).not.toThrow();
  });
});
