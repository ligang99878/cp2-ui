/**
 * LifecycleFeatureRegistrar 工厂（lifecycle feature registrar factory）。
 *
 * 为各业务域提供"声明式生命周期注册"能力：每次调用 createLifecycleFeatureRegistrar
 * 都会返回一个独立的 @Injectable() 类，由 NestJS 在所属模块初始化阶段实例化，
 * 并在 OnModuleInit 钩子中将传入的 LifecycleDefinition 数组注入全局 LifecycleRegistry。
 *
 * 使用方式：通过 LifecycleModule.forFeature([...]) 在域模块的 imports 中声明，
 * 各域无需再手写 *LifecycleRegistrar 类，也无需在 module.providers 中显式登记。
 *
 * 设计要点：
 * - 每次调用生成"全新匿名类"，作为独立的 DI（Dependency Injection，依赖注入）token，
 *   避免多域同时使用时的 provider 冲突；
 * - 仅写入 LifecycleRegistry，不持有定义副本，遵循"单一数据源"原则；
 * - 与现有 LifecycleRegistry.register() API 完全兼容，旧的 *LifecycleRegistrar
 *   实现（手写 OnModuleInit 调用 register）可以继续工作（向后兼容）。
 */
import { Injectable, type OnModuleInit, type Type } from '@nestjs/common';
import type { LifecycleDefinition } from '@pane-mdg/shared';
import { LifecycleRegistry } from './lifecycle-registry';

/** 自动注册器 token：返回类型——便于类型推导但不强制外部使用 */
export type LifecycleFeatureRegistrar = OnModuleInit;

/**
 * 为给定的 LifecycleDefinition 数组生成一个独立的 @Injectable() 注册器类。
 *
 * @param definitions 当前域的生命周期定义集合（保持引用透传，禁止内部拷贝）
 * @returns 一个全新的 NestJS provider 类（每次调用返回不同的类，作为独立 DI token）
 */
export function createLifecycleFeatureRegistrar(
  definitions: readonly LifecycleDefinition[],
): Type<LifecycleFeatureRegistrar> {
  // 注意：内联 @Injectable() 类利用 emitDecoratorMetadata（装饰器元数据发射）
  // 让 NestJS 反射构造函数参数类型，实现 LifecycleRegistry 的自动注入。
  @Injectable()
  class LifecycleFeatureRegistrarImpl implements OnModuleInit {
    constructor(private readonly registry: LifecycleRegistry) {}

    onModuleInit(): void {
      for (const definition of definitions) {
        this.registry.register(definition);
      }
    }
  }

  return LifecycleFeatureRegistrarImpl;
}
