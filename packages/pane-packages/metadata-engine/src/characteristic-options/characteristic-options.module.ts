import { Module } from '@nestjs/common';
import { PrismaModule } from '@pane/server-core';
import { CharacteristicOptionsController } from './characteristic-options.controller';
import { CharacteristicOptionsService } from './characteristic-options.service';

@Module({
  imports: [PrismaModule],
  controllers: [CharacteristicOptionsController],
  providers: [CharacteristicOptionsService],
  exports: [CharacteristicOptionsService],
})
export class CharacteristicOptionsModule {}
