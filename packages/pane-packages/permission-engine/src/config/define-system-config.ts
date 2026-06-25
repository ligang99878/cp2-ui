import type { SystemPermissionConfig, MenuDefaultMode, ItemDefault } from '@pane/shared';

const VALID_MENU_DEFAULT_MODES: MenuDefaultMode[] = ['deny_all', 'grant_selected', 'revoke_selected', 'allow_all'];
const VALID_ITEM_DEFAULTS: ItemDefault[] = ['allow', 'deny'];

/**
 * Helper to define a system permission config with type safety and validation.
 */
export function defineSystemConfig(config: SystemPermissionConfig): SystemPermissionConfig {
  validateSystemConfig(config);
  return config;
}

function validateSystemConfig(config: SystemPermissionConfig): void {
  if (!config.code) {
    throw new Error('SystemPermissionConfig: code is required');
  }
  if (!config.name) {
    throw new Error('SystemPermissionConfig: name is required');
  }
  if (!config.version) {
    throw new Error('SystemPermissionConfig: version is required');
  }

  const menuCodes = new Set<string>();
  for (const menu of config.menus) {
    if (menuCodes.has(menu.code)) {
      throw new Error(`SystemPermissionConfig: duplicate menu code "${menu.code}" in system "${config.code}"`);
    }
    menuCodes.add(menu.code);

    if (menu.defaultMode && !VALID_MENU_DEFAULT_MODES.includes(menu.defaultMode)) {
      throw new Error(`SystemPermissionConfig: invalid defaultMode "${menu.defaultMode}" in menu "${menu.code}"`);
    }

    const opCodes = new Set<string>();
    for (const op of menu.operations) {
      if (opCodes.has(op.code)) {
        throw new Error(`SystemPermissionConfig: duplicate operation code "${op.code}" in menu "${menu.code}"`);
      }
      opCodes.add(op.code);

      if (op.default && !VALID_ITEM_DEFAULTS.includes(op.default)) {
        throw new Error(`SystemPermissionConfig: invalid default "${op.default}" for operation "${op.code}" in menu "${menu.code}"`);
      }
    }

    const filterCodes = new Set<string>();
    for (const filter of menu.dataFilters || []) {
      if (filterCodes.has(filter.code)) {
        throw new Error(`SystemPermissionConfig: duplicate data filter code "${filter.code}" in menu "${menu.code}"`);
      }
      filterCodes.add(filter.code);

      if (filter.default && !VALID_ITEM_DEFAULTS.includes(filter.default)) {
        throw new Error(`SystemPermissionConfig: invalid default "${filter.default}" for data filter "${filter.code}" in menu "${menu.code}"`);
      }
    }

    const colCodes = new Set<string>();
    for (const col of menu.columns || []) {
      if (colCodes.has(col.code)) {
        throw new Error(`SystemPermissionConfig: duplicate column code "${col.code}" in menu "${menu.code}"`);
      }
      colCodes.add(col.code);

      if (col.default && !VALID_ITEM_DEFAULTS.includes(col.default)) {
        throw new Error(`SystemPermissionConfig: invalid default "${col.default}" for column "${col.code}" in menu "${menu.code}"`);
      }
    }
  }
}
