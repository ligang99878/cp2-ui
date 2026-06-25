import type {
  UserPermissionMap,
  SystemPermissionConfig,
  MenuConfig,
} from '@pane/shared';

/**
 * Resolves API resource identifiers from a user's menu permissions.
 *
 * For each menu the user has access to, this function:
 * 1. Looks up the MenuConfig in systemConfigs
 * 2. Adds all entries from MenuConfig.requires[] (if defined)
 * 3. Adds implicit resources for each granted operation: `{systemCode}:{menuCode}.{opCode}`
 *
 * This bridges Layer 1 (menu operations for frontend UI) to Layer 2 (resource identifiers for backend API guards).
 */
export function resolveApiResources(
  menuPerms: UserPermissionMap,
  systemConfigs: SystemPermissionConfig[],
): Set<string> {
  const resources = new Set<string>();

  // Build a lookup map: systemCode -> menuCode -> MenuConfig
  const menuConfigMap = new Map<string, Map<string, MenuConfig>>();
  for (const config of systemConfigs) {
    const systemMap = new Map<string, MenuConfig>();
    for (const menu of config.menus) {
      systemMap.set(menu.code, menu);
    }
    menuConfigMap.set(config.code, systemMap);
  }

  // Iterate each menu permission grant
  for (const [menuKey, grant] of Object.entries(menuPerms)) {
    // Parse "systemCode:menuCode"
    const colonIndex = menuKey.indexOf(':');
    if (colonIndex === -1) continue;

    const systemCode = menuKey.substring(0, colonIndex);
    const menuCode = menuKey.substring(colonIndex + 1);

    // Look up the menu config
    const systemMenus = menuConfigMap.get(systemCode);
    if (!systemMenus) continue;

    const menuConfig = systemMenus.get(menuCode);
    if (!menuConfig) continue;

    // Add explicit requires[] resources
    if (menuConfig.requires) {
      for (const resource of menuConfig.requires) {
        resources.add(resource);
      }
    }

    // Add implicit resources for each granted operation
    for (const opCode of grant.ops) {
      // Skip field-type operations (they are for column access, not API resources)
      const opConfig = menuConfig.operations.find((op) => op.code === opCode);
      if (opConfig?.type === 'field') continue;

      // Add operation-level requires[] if defined
      if (opConfig?.requires) {
        for (const resource of opConfig.requires) {
          resources.add(resource);
        }
      }

      // Add implicit resource: systemCode:menuCode.opCode
      resources.add(`${systemCode}:${menuCode}.${opCode}`);
    }
  }

  return resources;
}
