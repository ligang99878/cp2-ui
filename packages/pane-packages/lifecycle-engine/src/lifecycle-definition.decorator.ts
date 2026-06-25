/**
 * @LifecycleDefinition 装饰器（lifecycle definition decorator）。
 *
 * 用于声明式标记一个 NestJS provider（提供者）为「生命周期定义提供者」，
 * 由 LifecycleExplorer（生命周期扫描器）在 OnModuleInit（模块初始化）阶段
 * 通过 DiscoveryService（NestJS 自带的 provider 发现服务）统一发现并注册到
 * LifecycleRegistry（生命周期注册中心），消除"各域手写 *LifecycleRegistrar
 * + 在 module.ts providers 中显式登记 + 在 onModuleInit 调用 register()"的分散模式。
 *
 * 使用约束：
 * 1. 被装饰的类必须同时使用 @Injectable() 装饰器（确保是合法的 NestJS provider）；
 * 2. 被装饰的类必须实现 LifecycleDefinitionProvider 接口（提供 getLifecycleDefinitions() 方法）；
 * 3. provider 须被加入某个 Module 的 providers 列表（NestJS 才能实例化）；
 * 4. 不影响现有 LifecycleModule.forFeature([...]) 与手写 *LifecycleRegistrar 的工作方式（向后兼容）。
 *
 * 示例：
 *   @LifecycleDefinition('RECEIVABLE_BILL')
 *   @Injectable()
 *   export class ReceivableBillLifecycleProvider implements LifecycleDefinitionProvider {
 *     getLifecycleDefinitions(): readonly LifecycleDefinition[] {
 *       return [receivableBillLifecycle];
 *     }
 *   }
 */
import { SetMetadata } from '@nestjs/common';
import type { LifecycleDefinition as LifecycleDefinitionShape } from '@pane-mdg/shared';

/**
 * 装饰器写入的 metadata key（元数据键）。
 * LifecycleExplorer 通过 Reflector.get() 按此 key 反查被标记的 provider。
 */
export const LIFECYCLE_DEFINITION_METADATA = 'lifecycle:definition-provider';

/**
 * 装饰器元数据载荷（decorator metadata payload）。
 * entityType 为可选的 entityType 字符串，仅用于诊断/日志/调试，
 * 实际注册以 provider.getLifecycleDefinitions() 的返回值为准（避免重复维护）。
 */
export interface LifecycleDefinitionMetadata {
  entityType: string | null;
}

/**
 * 生命周期定义提供者契约（lifecycle definition provider contract）。
 *
 * 被 @LifecycleDefinition 装饰的 provider 类必须实现此接口，
 * 由 LifecycleExplorer 在模块初始化阶段调用 getLifecycleDefinitions() 获取
 * 待注册的生命周期定义列表，统一写入 LifecycleRegistry。
 *
 * 一个 provider 可以承载一个或多个 LifecycleDefinition（例如 Finance 域的
 * RECEIVABLE_BILL + PAYABLE_BILL 可由同一个 provider 一并提供）。
 */
export interface LifecycleDefinitionProvider {
  /**
   * 返回本 provider 持有的所有生命周期定义；
   * 由 LifecycleExplorer 在 onModuleInit 阶段调用并依次注入 LifecycleRegistry。
   */
  getLifecycleDefinitions(): readonly LifecycleDefinitionShape[];
}

/**
 * @LifecycleDefinition(entityType?: string) — 标记一个 NestJS provider 为
 * 生命周期定义提供者；运行时由 LifecycleExplorer 自动发现并注册到 LifecycleRegistry。
 *
 * @param entityType 可选 entityType（例如 'RECEIVABLE_BILL'）；仅作元数据用途，
 *                   便于日志诊断与"装饰器声明 vs 实际定义 entityType"的一致性检查；
 *                   不传则不进行一致性检查。
 */
export const LifecycleDefinition = (entityType?: string): ClassDecorator =>
  SetMetadata<string, LifecycleDefinitionMetadata>(LIFECYCLE_DEFINITION_METADATA, {
    entityType: entityType ?? null,
  });
