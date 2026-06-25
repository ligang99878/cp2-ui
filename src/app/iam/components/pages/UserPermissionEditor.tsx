// 用户级菜单权限编辑器（User-level Menu Permission Editor）
// 直接绑定到 membership（用户在租户内的成员关系），替代旧的 role 绑定模型
// Directly binds to membership (user-tenant relationship), replacing the legacy role-based model

import type { SystemPermissionConfig, MenuConfig, MenuAuthMode, ItemAuthMode } from '@pane/shared';
import { Space, Spin, Tag, useSiteConfig, PaneCard } from '@pane/web-core';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, App, Collapse, Segmented, Checkbox } from 'antd';
import { useState, useCallback, useMemo } from 'react';

import styles from './UserPermissionEditor.module.css';
import { designTokens } from '@pane/web-core';



// ── 模式显示标签（mode display labels） ─────────────────────────────

const MENU_MODE_OPTIONS = [
  { label: '全部拒绝', value: 'deny_all' },
  { label: '按需开放', value: 'grant_selected' },
  { label: '按需限制', value: 'revoke_selected' },
  { label: '全部允许', value: 'allow_all' },
];

function getMenuModeLabel(mode: string): string {
  const opt = MENU_MODE_OPTIONS.find(o => o.value === mode);
  return opt?.label ?? mode;
}

// ── 状态类型（state types） ─────────────────────────────────────────

interface MenuPermState {
  mode: MenuAuthMode;
  operations: Record<string, ItemAuthMode>;
  dataFilters: Record<string, ItemAuthMode>;
  columns: Record<string, ItemAuthMode>;
}

type PermState = Record<string, MenuPermState>;

// 用户菜单权限项（user menu permission item，后端 GET 返回项）
interface UserMenuPermissionItem {
  id?: string;
  systemCode: string;
  menuCode: string;
  mode: string;
  operations: Record<string, string>;
  dataFilters: Record<string, string>;
  columns: Record<string, string>;
}

// 保存请求载荷（save request payload）
interface SaveUserMenuPermissionItem {
  systemCode: string;
  menuCode: string;
  mode?: string;
  operations?: Record<string, string>;
  dataFilters?: Record<string, string>;
  columns?: Record<string, string>;
}

function buildStateKey(systemCode: string, menuCode: string) {
  return `${systemCode}:${menuCode}`;
}

function resolveMode(mode: string | undefined, defaultMode: string | undefined): MenuAuthMode {
  if (!mode || mode === 'inherit') {
    return (defaultMode ?? 'grant_selected') as MenuAuthMode;
  }
  return mode as MenuAuthMode;
}

function stripInheritValues(map: Record<string, string>): Record<string, ItemAuthMode> {
  const result: Record<string, ItemAuthMode> = {};
  for (const [code, val] of Object.entries(map)) {
    if (val !== 'inherit') {
      result[code] = val as ItemAuthMode;
    }
  }
  return result;
}

function initState(
  configs: SystemPermissionConfig[],
  existing: UserMenuPermissionItem[],
): PermState {
  const state: PermState = {};
  const menuConfigLookup = new Map<string, MenuConfig>();
  for (const sys of configs) {
    for (const menu of sys.menus) {
      menuConfigLookup.set(buildStateKey(sys.code, menu.code), menu);
    }
  }
  for (const sys of configs) {
    for (const menu of sys.menus) {
      const key = buildStateKey(sys.code, menu.code);
      state[key] = {
        mode: (menu.defaultMode ?? 'grant_selected') as MenuAuthMode,
        operations: {},
        dataFilters: {},
        columns: {},
      };
    }
  }
  for (const item of existing) {
    const key = buildStateKey(item.systemCode, item.menuCode);
    if (state[key]) {
      const menuConfig = menuConfigLookup.get(key);
      state[key] = {
        mode: resolveMode(item.mode, menuConfig?.defaultMode),
        operations: stripInheritValues(item.operations || {}),
        dataFilters: stripInheritValues(item.dataFilters || {}),
        columns: stripInheritValues(item.columns || {}),
      };
    }
  }
  return state;
}

// ── 主组件（main component） ─────────────────────────────────────────

interface UserPermissionEditorProps {
  // 用户在租户内的 membership ID（user's membership ID within tenant）
  membershipId: string;
  // 用户级权限模式（user permission mode，可选；默认 custom）
  userPermissionMode?: string;
  // 用户菜单可见范围（audience scope，platform/tenant/partner，默认 tenant）
  userScope?: string;
}

const AUDIENCE_VISIBILITY: Record<string, string[]> = {
  platform: ['platform', 'tenant', 'partner'],
  tenant: ['tenant', 'partner'],
  partner: ['partner'],
};

const AUDIENCE_LABELS: Record<string, string> = {
  platform: '平台菜单',
  tenant: '租户菜单',
  partner: '合作伙伴菜单',
};

const AUDIENCE_ORDER = ['platform', 'tenant', 'partner'];

export default function UserPermissionEditor({
  membershipId,
  userPermissionMode = 'custom',
  userScope = 'tenant',
}: UserPermissionEditorProps) {
  const { apiClient } = useSiteConfig();
  const { message } = App.useApp();
  const queryClient = useQueryClient();

  // 获取权限配置目录（fetch system permission catalog，GET /api/system-configs）
  const { data: systemConfigs, isLoading: configsLoading } = useQuery<SystemPermissionConfig[]>({
    queryKey: ['user-menu-permissions', 'system-configs'],
    queryFn: async () => {
      const res = await apiClient.get('/system-configs');
      return res.data;
    },
    staleTime: 5 * 60 * 1000,
  });

  // 获取该用户的菜单权限（fetch user's menu permissions，GET /api/users/:membershipId/menu-permissions）
  const { data: existingPerms, isLoading: permsLoading } = useQuery<UserMenuPermissionItem[]>({
    queryKey: ['user-menu-permissions', 'memberships', membershipId],
    queryFn: async () => {
      const res = await apiClient.get(`/users/${membershipId}/menu-permissions`);
      return res.data;
    },
    enabled: !!membershipId,
  });

  // 保存用户菜单权限（save user menu permissions，POST /api/users/:membershipId/menu-permissions）
  const saveMutation = useMutation({
    mutationFn: async (permissions: SaveUserMenuPermissionItem[]) => {
      const res = await apiClient.post(`/users/${membershipId}/menu-permissions`, {
        permissions,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['user-menu-permissions', 'memberships', membershipId],
      });
    },
  });

  const initialPermState = useMemo(
    () => (systemConfigs && existingPerms ? initState(systemConfigs, existingPerms) : {}),
    [systemConfigs, existingPerms],
  );
  const [localEdits, setLocalEdits] = useState<PermState | null>(null);
  const [prevInitial, setPrevInitial] = useState(initialPermState);
  if (initialPermState !== prevInitial) {
    setPrevInitial(initialPermState);
    setLocalEdits(null);
  }
  const permState = localEdits ?? initialPermState;

  const updateMenu = useCallback(
    (key: string, updates: Partial<MenuPermState>) => {
      setLocalEdits((prev) => {
        const base = prev ?? initialPermState;
        return {
          ...base,
          [key]: { ...base[key]!, ...updates },
        };
      });
    },
    [initialPermState],
  );

  const handleSave = async () => {
    if (!systemConfigs) return;
    const defaultModes = new Map<string, string>();
    for (const sys of systemConfigs) {
      for (const menu of sys.menus) {
        defaultModes.set(buildStateKey(sys.code, menu.code), menu.defaultMode ?? 'grant_selected');
      }
    }
    const permissions = Object.entries(permState)
      .filter(([key, val]) => {
        const defaultMode = defaultModes.get(key);
        if (val.mode === defaultMode &&
            Object.keys(val.operations).length === 0 &&
            Object.keys(val.dataFilters).length === 0 &&
            Object.keys(val.columns).length === 0) {
          return false;
        }
        return true;
      })
      .map(([key, val]) => {
        const [systemCode, menuCode] = key.split(':') as [string, string];
        return { systemCode, menuCode, mode: val.mode, operations: val.operations, dataFilters: val.dataFilters, columns: val.columns };
      });
    try {
      await saveMutation.mutateAsync(permissions);
      message.success('菜单权限已保存');
    } catch {
      message.error('保存失败');
    }
  };

  if (configsLoading || permsLoading) {
    return <div className={styles.loadingContainer}><Spin /></div>;
  }
  if (!systemConfigs || systemConfigs.length === 0) {
    return <div>暂无系统配置</div>;
  }

  const isUserOverride = userPermissionMode === 'deny_all' || userPermissionMode === 'allow_all';
  const visibleAudiences = AUDIENCE_VISIBILITY[userScope] || AUDIENCE_VISIBILITY.tenant;
  const menusByAudience: Record<string, { sys: typeof systemConfigs[number]; menu: MenuConfig }[]> = {};
  for (const audience of AUDIENCE_ORDER) { menusByAudience[audience] = []; }
  for (const sys of systemConfigs) {
    for (const menu of sys.menus) {
      const audience = menu.audience || 'tenant';
      if (!menusByAudience[audience]) { menusByAudience[audience] = []; }
      menusByAudience[audience].push({ sys, menu });
    }
  }

  return (
    <PaneCard
      title="菜单权限配置"
      extra={<Button type="primary" onClick={handleSave} loading={saveMutation.isPending}>保存</Button>}
      className={styles.card}
    >
      <style>{`
        .perm-revoke-mode .ant-checkbox-checked .ant-checkbox-inner { background-color: designTokens.supportError !important; border-color: designTokens.supportError !important; }
        .perm-revoke-mode .ant-checkbox-checked:hover .ant-checkbox-inner { background-color: designTokens.supportError !important; border-color: designTokens.supportError !important; }
        .perm-revoke-mode .ant-checkbox-checked .ant-checkbox-inner::after { border: none !important; width: 16px !important; height: 16px !important; top: 0 !important; inset-inline-start: 0 !important; transform: none !important; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5' stroke='white' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E") !important; background-size: 10px 10px !important; background-position: center !important; background-repeat: no-repeat !important; }
      `}</style>
      {isUserOverride && (
        <div className={styles.warningBanner}>
          当前用户为<strong>{userPermissionMode === 'deny_all' ? '全部拒绝' : '全部允许'}</strong>模式，以下菜单配置将被忽略。
        </div>
      )}
      <div className={isUserOverride ? styles.disabled : undefined}>
        {AUDIENCE_ORDER.filter((aud) => visibleAudiences!.includes(aud)).map((audience) => {
          const items = menusByAudience[audience] || [];
          if (items.length === 0) return null;
          return (
            <div key={audience} className={styles.audienceSection}>
              <div className={styles.audienceLabel}>
                {AUDIENCE_LABELS[audience] || audience}
              </div>
              <Collapse
                collapsible={isUserOverride ? 'disabled' : undefined}
                items={items.map(({ sys, menu }) => {
                  const key = buildStateKey(sys.code, menu.code);
                  const menuState = permState[key];
                  if (!menuState) return null;
                  const needsDetail = menuState.mode === 'grant_selected' || menuState.mode === 'revoke_selected';
                  return {
                    key: `${sys.code}:${menu.code}`,
                    label: (
                      <MenuCollapseLabel menu={menu} menuState={menuState} systemName={sys.name} disabled={isUserOverride}
                        onModeChange={(mode) => { updateMenu(key, { mode, operations: {}, dataFilters: {}, columns: {} }); }}
                      />
                    ),
                    children: needsDetail ? (
                      <MenuPermissionPanel menu={menu} state={menuState} onChange={(updates) => updateMenu(key, updates)} />
                    ) : (
                      <div className={styles.placeholder}>
                        {menuState.mode === 'deny_all' && '此菜单已设为全部拒绝'}
                        {menuState.mode === 'allow_all' && '此菜单已设为全部允许'}
                      </div>
                    ),
                  };
                }).filter((item): item is NonNullable<typeof item> => item !== null)}
              />
            </div>
          );
        })}
      </div>
    </PaneCard>
  );
}

function MenuCollapseLabel({ menu, menuState, systemName, disabled, onModeChange }: {
  menu: MenuConfig; menuState: MenuPermState; systemName?: string; disabled?: boolean;
  onModeChange: (mode: MenuAuthMode) => void;
}) {
  return (
    <div className={styles.menuLabelRow}>
      <span className={styles.menuName}>{menu.name}</span>
      <Tag color="blue" className={styles.tagSm}>{menu.code}</Tag>
      {systemName && <Tag className={styles.tagXs}>{systemName}</Tag>}
      {menu.defaultMode && <Tag className={styles.tagXsLight}>默认: {getMenuModeLabel(menu.defaultMode)}</Tag>}
      <div className={styles.segmentedSlot} onClick={(e) => e.stopPropagation()}>
        <Segmented size="small" disabled={disabled} value={menuState.mode}
          onChange={(val) => onModeChange(val as MenuAuthMode)} options={MENU_MODE_OPTIONS}
        />
      </div>
    </div>
  );
}

function MenuPermissionPanel({ menu, state, onChange }: {
  menu: MenuConfig; state: MenuPermState; onChange: (updates: Partial<MenuPermState>) => void;
}) {
  const isGrantMode = state.mode === 'grant_selected';
  const baseLabel = isGrantMode ? '勾选=允许，未勾选=拒绝' : '勾选=拒绝，未勾选=允许';
  const resolveChecked = (value: ItemAuthMode | undefined, configDefault?: 'allow' | 'deny') => {
    const effective = value ?? configDefault ?? 'deny';
    return isGrantMode ? effective === 'allow' : effective === 'deny';
  };
  const toggleValue = (checked: boolean): ItemAuthMode => {
    return isGrantMode ? (checked ? 'allow' : 'deny') : (checked ? 'deny' : 'allow');
  };
  const handleToggle = (category: 'operations' | 'dataFilters' | 'columns', code: string, checked: boolean, configDefault?: 'allow' | 'deny') => {
    const next = { ...state[category] };
    const newVal = toggleValue(checked);
    const defaultVal = configDefault ?? 'deny';
    if (newVal === defaultVal) { delete next[code]; } else { next[code] = newVal; }
    onChange({ [category]: next });
  };

  return (
    <Space orientation="vertical" size="middle" className={`${styles.permissionSpace} ${isGrantMode ? '' : 'perm-revoke-mode'}`}>
      <Tag color={isGrantMode ? 'blue' : 'orange'}>{baseLabel}</Tag>
      <div>
        <div className={styles.sectionTitle}>操作权限</div>
        <div className={styles.checkboxRow}>
          {menu.operations.map((op) => (
            <Checkbox key={op.code} checked={resolveChecked(state.operations[op.code], op.default)}
              onChange={(e) => handleToggle('operations', op.code, e.target.checked, op.default)}
            >{op.name}</Checkbox>
          ))}
        </div>
      </div>
      {(menu.dataFilters?.length ?? 0) > 0 && (
        <div>
          <div className={styles.sectionTitle}>数据过滤器</div>
          <div className={styles.checkboxRow}>
            {menu.dataFilters!.map((df) => (
              <Checkbox key={df.code} checked={resolveChecked(state.dataFilters[df.code], df.default)}
                onChange={(e) => handleToggle('dataFilters', df.code, e.target.checked, df.default)}
              >{df.name}</Checkbox>
            ))}
          </div>
        </div>
      )}
      {(menu.columns?.length ?? 0) > 0 && (
        <div>
          <div className={styles.sectionTitle}>列权限</div>
          <div className={styles.checkboxRow}>
            {menu.columns!.map((col) => (
              <Checkbox key={col.code} checked={resolveChecked(state.columns[col.code], col.default)}
                onChange={(e) => handleToggle('columns', col.code, e.target.checked, col.default)}
              >
                {col.name}
                {col.sensitive && <Tag color="red" className={styles.sensitiveTag}>敏感</Tag>}
              </Checkbox>
            ))}
          </div>
        </div>
      )}
    </Space>
  );
}
