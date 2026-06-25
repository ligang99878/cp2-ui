import { Module } from '@nestjs/common';
import { PrismaModule } from '@pane/server-core';
import { HistoriesController } from './histories.controller';
import { HistoriesService } from './histories.service';

/**
 * Histories Module — 审批历史子模块（只读）
 */
@Module({
  imports: [PrismaModule],
  controllers: [HistoriesController],
  providers: [HistoriesService],
  exports: [HistoriesService],
})
export class HistoriesModule {}
