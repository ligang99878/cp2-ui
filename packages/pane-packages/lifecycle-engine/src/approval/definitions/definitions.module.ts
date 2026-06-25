import { Module } from '@nestjs/common';
import { PrismaModule } from '@pane/server-core';
import { DefinitionsCrud } from './definitions-crud.helper';
import { DefinitionsController } from './definitions.controller';
import { DefinitionsService } from './definitions.service';
import { WorkflowConfigGuard } from '../common/guards/workflow-config.guard';
import { FeatureFlagsService } from '../common/feature-flags.service';

/**
 * Definitions Module — 流程定义子模块
 *
 * 该模块负责 FlowDefinition / FlowNode / FlowTransition / FlowApproverConfig /
 * FlowConditionBranch 五张表的 CRUD + 发布 + 克隆能力。
 */
@Module({
  imports: [PrismaModule],
  controllers: [DefinitionsController],
  providers: [DefinitionsService, DefinitionsCrud, FeatureFlagsService, WorkflowConfigGuard],
  exports: [DefinitionsService],
})
export class DefinitionsModule {}
