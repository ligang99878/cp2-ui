/**
 * LifecycleRegistry — 全局 LifecycleDefinition 注册表。
 *
 * 由各业务域在模块初始化时调用 register() 将定义注入；
 * Service / Controller / Listener 通过 entityType 反查定义。
 */
import { Injectable } from '@nestjs/common';
import type { LifecycleDefinition } from '@pane-mdg/shared';

@Injectable()
export class LifecycleRegistry {
  private readonly definitions = new Map<string, LifecycleDefinition>();

  /** 注册一个生命周期定义 */
  register(def: LifecycleDefinition): void {
    this.definitions.set(def.entityType, def);
  }

  /** 按 entityType 获取定义；不存在返回 undefined */
  get(entityType: string): LifecycleDefinition | undefined {
    return this.definitions.get(entityType);
  }

  /** 返回所有已注册定义（拷贝，避免外部修改内部 Map） */
  getAll(): LifecycleDefinition[] {
    return [...this.definitions.values()];
  }

  /** 判断 entityType 是否已注册 */
  has(entityType: string): boolean {
    return this.definitions.has(entityType);
  }
}
