import { ConsoleLogger } from '@nestjs/common';

/**
 * NestJS 内部启动日志的 context 名称，这些 context 在每次重启时产生大量噪音行。
 * DevCompactLogger 会将这些消息拦截并汇总为一条摘要。
 */
const COMPACT_CONTEXTS = new Set([
  'RoutesResolver',   // Controller 注册：每行如 "OrderProgressController {/mdm/order-progress}"
  'RouterExplorer',   // 路由映射：每行如 "Mapped {/mdm/order-progress, GET} route"
  'InstanceLoader',   // 模块依赖加载：每行如 "MdmModule dependencies +0ms"
]);

/** 摘要中统计的条目 */
interface CompactSummary {
  controllerCount: number;
  routeCount: number;
  moduleCount: number;
}

/**
 * 开发模式精简日志器。
 *
 * 过滤 NestJS 内部启动噪音（RoutesResolver / RouterExplorer / InstanceLoader），
 * 将数百行逐条输出压缩为一行摘要，例如：
 *
 *   [DevCompact] Mapped 748 routes across 110 controllers (97 modules) in 240ms
 *
 * 所有 error / warn / 业务 log 不受影响。
 *
 * 激活方式：设置环境变量 `NEST_DEV_LOGGER=compact`。
 * 未设置时 NestJS 使用默认 Logger，行为零影响。
 */
export class DevCompactLogger extends ConsoleLogger {
  private summary: CompactSummary = { controllerCount: 0, routeCount: 0, moduleCount: 0 };
  private startTime = Date.now();
  private summaryPrinted = false;

  constructor() {
    super('', { timestamp: true });
  }

  override log(message: unknown, context?: string): void {
    if (typeof context === 'string' && COMPACT_CONTEXTS.has(context)) {
      this.collectSummary(String(message), context);
      return;
    }

    // 在第一条业务日志出现时，如果尚未输出摘要，先输出
    if (!this.summaryPrinted && this.hasCollectedData()) {
      this.printSummary();
    }

    super.log(message, context);
  }

  override error(message: unknown, stack?: string, context?: string): void {
    if (!this.summaryPrinted && this.hasCollectedData()) {
      this.printSummary();
    }
    super.error(message, stack, context);
  }

  override warn(message: unknown, context?: string): void {
    if (!this.summaryPrinted && this.hasCollectedData()) {
      this.printSummary();
    }
    super.warn(message, context);
  }

  /** 应用启动完成后可手动触发摘要输出 */
  flushSummary(): void {
    if (!this.summaryPrinted && this.hasCollectedData()) {
      this.printSummary();
    }
  }

  private collectSummary(message: string, context: string): void {
    if (context === 'RoutesResolver') {
      // 格式：'OrderProgressController {/mdm/order-progress}: +0ms'
      this.summary.controllerCount++;
    } else if (context === 'RouterExplorer') {
      // 格式：'Mapped {/mdm/order-progress, GET} route +0ms'
      this.summary.routeCount++;
    } else if (context === 'InstanceLoader') {
      // 格式：'MdmModule dependencies +0ms' 或 'MdmModule is a module +0ms'
      // 仅在包含 "dependencies" 时计为模块加载
      if (message.includes('dependencies')) {
        this.summary.moduleCount++;
      }
    }
  }

  private hasCollectedData(): boolean {
    return this.summary.controllerCount > 0 || this.summary.routeCount > 0;
  }

  private printSummary(): void {
    this.summaryPrinted = true;
    const elapsed = Date.now() - this.startTime;
    const { controllerCount, routeCount, moduleCount } = this.summary;

    const parts: string[] = [];
    if (routeCount > 0) {
      parts.push(`Mapped ${routeCount} routes`);
    }
    if (controllerCount > 0) {
      parts.push(`across ${controllerCount} controllers`);
    }
    if (moduleCount > 0) {
      parts.push(`${moduleCount} modules loaded`);
    }

    const summary = parts.length > 0
      ? `${parts.join(', ')} in ${elapsed}ms`
      : `Startup completed in ${elapsed}ms`;

    super.log(summary, 'DevCompact');
  }
}
