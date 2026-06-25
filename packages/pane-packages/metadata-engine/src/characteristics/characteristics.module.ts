import { Module } from '@nestjs/common';
import { PrismaModule } from '@pane/server-core';
import { CharacteristicsController } from './characteristics.controller';
import { PlatformCharacteristicsController } from './platform-characteristics.controller';
import { CharacteristicsService } from './characteristics.service';

@Module({
  imports: [PrismaModule],
  controllers: [CharacteristicsController, PlatformCharacteristicsController],
  providers: [CharacteristicsService],
  exports: [CharacteristicsService],
})
export class CharacteristicsModule {}
