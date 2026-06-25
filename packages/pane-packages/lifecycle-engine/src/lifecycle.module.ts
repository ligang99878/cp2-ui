/**
 * LifecycleModule — 平台级生命周期 SDK 模块（Lifecycle SDK platform module）。
 *
 * 注册所有 Gate（闸口）执行器、Registry（注册中心）、Service、Listener、Controller，
 * 对外导出 LifecycleService 与 LifecycleRegistry 供业务域注入使用。
 */
import { Module } from '@nestjs/common';
import { ApprovalModule } from './approval/approval.module';
import { LifecycleController } from './lifecycle.controller';
import { LifecycleRegistry } from './lifecycle-registry';
import { LifecycleService } from './lifecycle.service';
import { LifecycleWorkflowListener } from './lifecycle-workflow.listener';
import {
  ApprovalGateExecutor,
  AutoGateExecutor,
  ConditionGateExecutor,
  GateExecutorBundle,
  OperatorGateExecutor,
  SystemGateExecutor,
  TimeoutGateExecutor,
} from './gates';

@Module({
  imports: [ApprovalModule],
  controllers: [LifecycleController],
  providers: [
    LifecycleRegistry,
    LifecycleService,
    LifecycleWorkflowListener,
    GateExecutorBundle,
    OperatorGateExecutor,
    ApprovalGateExecutor,
    AutoGateExecutor,
    SystemGateExecutor,
    TimeoutGateExecutor,
    ConditionGateExecutor,
  ],
  exports: [LifecycleService, LifecycleRegistry, ApprovalModule],
})
export class LifecycleModule {}
