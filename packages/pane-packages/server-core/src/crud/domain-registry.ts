/**
 * Domain Registry — 全平台域配置的注册表（基础设施层）。
 *
 * 设计原则：
 * - server-core 仅提供注册表的基础设施（类型、注册、查询 API），
 *   **不包含**任何业务域的具体配置。
 * - 各业务域模块在 Module 初始化时通过 `registerDomain(key, config)`
 *   将自己注册到平台。
 *
 * 注册时机：建议在域 Module 文件顶部以 side-effect 方式调用，
 * 或在 onModuleInit 中调用，确保框架运行时所有域均已就绪。
 */

import type { DomainConfig } from './domain-config';

/** 内部注册表存储（运行时可变 Map） */
const REGISTRY = new Map<string, DomainConfig>();

/**
 * 注册一个域。
 *
 * 重复注册同一 key 会覆盖旧配置（便于热重载），但会写一条警告日志。
 *
 * @param key 域注册键（kebab/camel 二者皆可，建议与 API 路由 segment 对齐）
 * @param config 域配置
 */
export function registerDomain(key: string, config: DomainConfig): void {
  if (REGISTRY.has(key)) {
    // 仅以 console.warn 提示重复注册，不抛异常，避免影响测试 / hot-reload
    // 业务侧应避免重复注册同一 key
    process.stderr.write(
      `[DomainRegistry] 域 "${key}" 重复注册，旧配置将被覆盖\n`,
    );
  }
  REGISTRY.set(key, config);
}

/** 根据 key 获取域配置 */
export function getDomainConfig(key: string): DomainConfig | undefined {
  return REGISTRY.get(key);
}

/** 获取整个注册表的快照（只读 Record，便于迭代/序列化） */
export function getRegisteredDomains(): Readonly<Record<string, DomainConfig>> {
  return Object.fromEntries(REGISTRY.entries());
}

/** 获取所有支持生命周期的域 */
export function getLifecycleDomains(): DomainConfig[] {
  return Array.from(REGISTRY.values()).filter((d) => d.lifecycle);
}

/** 获取所有支持软删除的 Prisma model 名称 */
export function getSoftDeleteModels(): string[] {
  return Array.from(REGISTRY.values())
    .filter((d) => d.softDelete)
    .map((d) => d.model);
}

/** 获取所有需要租户隔离的 Prisma model 名称 */
export function getTenantIsolatedDomainModels(): string[] {
  return Array.from(REGISTRY.values()).map((d) => d.model);
}

/**
 * 实时视图（getter）— 在每次读取时返回当前注册表快照。
 *
 * 兼容 `Object.entries(DOMAIN_REGISTRY)` / `Object.keys(DOMAIN_REGISTRY)`
 * 等惯用调用。注意：不是固定引用，每次访问都会新生成对象。
 */
export const DOMAIN_REGISTRY: Readonly<Record<string, DomainConfig>> = new Proxy(
  {} as Record<string, DomainConfig>,
  {
    get(_target, prop) {
      if (typeof prop !== 'string') return undefined;
      return REGISTRY.get(prop);
    },
    has(_target, prop) {
      return typeof prop === 'string' && REGISTRY.has(prop);
    },
    ownKeys() {
      return Array.from(REGISTRY.keys());
    },
    getOwnPropertyDescriptor(_target, prop) {
      if (typeof prop !== 'string' || !REGISTRY.has(prop)) return undefined;
      return {
        configurable: true,
        enumerable: true,
        writable: false,
        value: REGISTRY.get(prop),
      };
    },
  },
);

/** 仅供测试使用：清空注册表 */
export function __clearDomainRegistryForTest(): void {
  REGISTRY.clear();
}
