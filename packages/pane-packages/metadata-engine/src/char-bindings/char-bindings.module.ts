import { Module } from '@nestjs/common';
import { PrismaModule } from '@pane/server-core';
import { CharBindingsController } from './char-bindings.controller';
import { CharBindingsService } from './char-bindings.service';
import { CharValuesController } from './char-values.controller';
import { CharValuesService } from './char-values.service';
import { CharacteristicResolutionService } from './characteristic-resolution.service';
import { CharBindingsCrud } from './char-bindings-crud.helper';
import { PlatformEavObjectTypesController } from './platform-eav-object-types.controller';
import { PlatformEntityFieldsController } from './platform-entity-fields.controller';

@Module({
  imports: [PrismaModule],
  controllers: [
    CharBindingsController,
    CharValuesController,
    PlatformEavObjectTypesController,
    PlatformEntityFieldsController,
  ],
  providers: [CharBindingsService, CharValuesService, CharacteristicResolutionService, CharBindingsCrud],
  exports: [CharBindingsService, CharValuesService, CharacteristicResolutionService],
})
export class CharBindingsModule {}
