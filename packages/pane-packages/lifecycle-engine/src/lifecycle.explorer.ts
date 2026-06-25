/**
 * LifecycleExplorer（生命周期扫描器）。
 *
 * 利用 NestJS 自带的 DiscoveryService（provider 发现服务）+ Reflector（元数据反射）
 * 在 OnModuleInit（模块初始化）阶段扫描所有被 @LifecycleDefinition 装饰的 provider，
 * 调用其 getLifecycleDefinitions() 拿到生命周期定义集合，统一写入 LifecycleRegistry，
 * 消除"各域手写 *LifecycleRegistrar + 在 onModuleInit 各自调 register() + 在 providers 中
 * 显式登记"的分散模式。
 *
 * 与现有机制的关系：
 * - 与 LifecycleModule.forFeature([...]) 并存（forFeature 内部生成的匿名 Registrar
 *   走自己的 OnModuleInit 钩子，不依赖本 Explorer）；
 * - 与手写 *LifecycleRegistrar（如 FinanceLifecycleRegistrar 旧实现）并存
 *   （手写类的 OnModuleInit 自行调 register()，不依赖本 Explorer）；
 * - 三种机制最终都写入同一个 LifecycleRegistry，重复 register() 同 entityType
 *   会被 Map.set 覆盖（后写入者胜出，业务上不应出现重复定义）。
 *
 * 设计要点：
 * - 通过 Reflector 反射类（metatype）上的 metadata，避免误扫到非 provider 实例；
 * - 通过运行时类型守卫确认 instance 实现了 getLifecycleDefinitions() 方法，
 *   避免装饰器误用导致的运行时崩溃；
 * - 装饰器 metadata 中的 entityType（如有）与实际定义的 entityType 不一致时
 *   仅 warn 提示，不阻断启动（让定义本身作为唯一真源）。
 */
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { DiscoveryService, Reflector } from '@nestjs/core';
import {
  LIFECYCLE_DEFINITION_METADATA,
  type LifecycleDefinitionMetadata,
  type LifecycleDefinitionProvider,
} from './lifecycle-definition.decorator';
import { LifecycleRegistry } from './lifecycle-registry';

@Injectable()
export class LifecycleExplorer implements OnModuleInit {
  private readonly logger = new Logger(LifecycleExplorer.name);

  constructor(
    private readonly discovery: DiscoveryService,
    private readonly reflector: Reflector,
    private readonly registry: LifecycleRegistry,
  ) {}

  /**
   * NestJS 在所有 module 实例化完成后调用本钩子；
   * 此时所有被 @LifecycleDefinition 装饰且加入到某个 module providers 的类都已实例化。
   */
  onModuleInit(): void {
    const wrappers = this.discovery.getProviders();
    let totalRegistered = 0;

    for (const wrapper of wrappers) {
      const { instance, metatype } = wrapper;
      // 排除空实例与无 metatype 的 provider（如 useValue / useFactory 字面量）。
      if (!instance || typeof instance !== 'object' || !metatype) {
        continue;
      }

      const meta = this.reflector.get<LifecycleDefinitionMetadata>(
        LIFECYCLE_DEFINITION_METADATA,
        metatype,
      );
      // Reflector.get 在 metadata 不存在时运行时返回 undefined（类型签名为正向类型）；
      // 此处做 truthy 检查过滤未被 @LifecycleDefinition 装饰的 provider。
      if (!meta) {
        continue;
      }

      const className = this.getMetatypeName(metatype);
      // 运行时类型守卫：确认 instance 实现了 getLifecycleDefinitions()。
      if (!this.isDefinitionProvider(instance)) {
        this.logger.warn(
          `[LifecycleExplorer] ${className} 标注了 @LifecycleDefinition `
            + `但未实现 getLifecycleDefinitions() 方法，已跳过。`,
        );
        continue;
      }

      const definitions = instance.getLifecycleDefinitions();
      for (const definition of definitions) {
        // entityType 一致性校验（声明 vs 实际）：仅 warn，不阻断启动。
        if (meta.entityType && meta.entityType !== definition.entityType) {
          this.logger.warn(
            `[LifecycleExplorer] ${className} 装饰器声明 entityType="${meta.entityType}"，`
              + `但实际定义为 "${definition.entityType}"，以实际定义为准。`,
          );
        }
        this.registry.register(definition);
        totalRegistered++;
      }
    }

    this.logger.log(
      `[LifecycleExplorer] 自动发现并注册生命周期定义共 ${totalRegistered} 个`,
    );
  }

  /**
   * 运行时类型守卫：判定对象是否实现 LifecycleDefinitionProvider 契约。
   * 避免 as any / @ts-ignore，符合工程红线（CONSTITUTION §一 F1）。
   */
  private isDefinitionProvider(value: object): value is LifecycleDefinitionProvider {
    const candidate = value as { getLifecycleDefinitions?: unknown };
    return typeof candidate.getLifecycleDefinitions === 'function';
  }

  /**
   * 安全获取 provider 类名（DI wrapper.metatype 类型为 Function | Type<unknown>）。
   * 仅用于日志输出，遵循「禁止 as any / @ts-ignore」红线。
   */
  private getMetatypeName(metatype: object): string {
    // metatype 来自 NestJS wrapper.metatype（原型为 Function | Type<unknown>），
    // 为避开 @typescript-eslint/no-unsafe-function-type 红线，以 object 接收后在运行时窄化。
    return 'name' in metatype && typeof metatype.name === 'string' && metatype.name
      ? metatype.name
      : '<anonymous>';
  }
}
