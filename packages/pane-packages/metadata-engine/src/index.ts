/**
 * @pane/metadata-engine — EAV 元数据引擎公共 API（public API）
 *
 * 平台核心层包（platform core package）。
 * EAV 不属于任何业务域，是全系统所有业务对象的扩展属性平台级能力。
 * 支持 HIERARCHICAL（分类继承）和 FLAT（实体类型级直接绑定）双策略。
 *
 * 包含：特征定义、特征选项、特征绑定、特征值与 schema 解析（live-inheritance）。
 *
 * 历史注意：INDUSTRY_FILTER_PROVIDER 最初为「行业数据包过滤」设计，
 * 行业模型已移除，当前仅保留 assertPlatformWriter 平台写权限断言功能。
 */

// ─── 根模块（root module） ─────────────────────────────────────
export { MetadataEngineModule } from './metadata-engine.module';

// ─── 平台写权限契约（platform writer assertion contract） ──
export {
  PLATFORM_WRITER_PROVIDER,
  type IPlatformWriterProvider,
  type PlatformWriterUser,
} from './platform-auth/platform-writer.provider';

// ─── 内部 hook 工厂（internal hook factories，给业务域复用） ──
export {
  createAutoCodeBeforeCreate,
  createRefCheckBeforeDelete,
  requireDomainConfig,
  type AutoCodeConfig,
  type DeleteCheck,
} from './internal/hooks';

// ─── Characteristics（特征定义） ────────────────────────────────
export { CharacteristicsModule } from './characteristics/characteristics.module';
export { CharacteristicsService } from './characteristics/characteristics.service';
export { CharacteristicsController } from './characteristics/characteristics.controller';
export { PlatformCharacteristicsController } from './characteristics/platform-characteristics.controller';
export {
  CharacteristicCreateInput,
  CharacteristicUpdateInput,
  PlatformSimpleCharacteristicDto,
  SimpleOptionInput,
} from './characteristics/dto/characteristic.dto';

// ─── CharacteristicOptions（特征选项） ──────────────────────────
export { CharacteristicOptionsModule } from './characteristic-options/characteristic-options.module';
export { CharacteristicOptionsService } from './characteristic-options/characteristic-options.service';
export { CharacteristicOptionsController } from './characteristic-options/characteristic-options.controller';
export {
  CharacteristicOptionCreateInput,
  CharacteristicOptionUpdateInput,
} from './characteristic-options/dto/characteristic-option.dto';

// ─── CharBindings（特征绑定 + 特征值 + Schema 解析） ───────────
export { CharBindingsModule } from './char-bindings/char-bindings.module';
export { CharBindingsService } from './char-bindings/char-bindings.service';
export { CharBindingsController } from './char-bindings/char-bindings.controller';
export { CharValuesService } from './char-bindings/char-values.service';
export { CharValuesController } from './char-bindings/char-values.controller';
export { CharacteristicResolutionService } from './char-bindings/characteristic-resolution.service';
export type {
  ResolvedCharacteristic,
  ResolvedSchemaItem,
} from './char-bindings/characteristic-resolution.service';
export { CharBindingsCrud } from './char-bindings/char-bindings-crud.helper';
export {
  PlatformEavObjectTypesController,
  type PlatformEavObjectTypeItem,
  type CategoryStrategy,
} from './char-bindings/platform-eav-object-types.controller';
export {
  PlatformEntityFieldsController,
  type EntityFieldMeta,
} from './char-bindings/platform-entity-fields.controller';
export {
  CharBindingCreateInput,
  CharBindingUpdateInput,
  BatchMultiCharBindingInput,
  ImportFromCategoryInput,
} from './char-bindings/dto/char-binding.dto';
export {
  CharValueItemInput,
  BatchSetCharValuesInput,
  ClearCharValueInput,
} from './char-bindings/dto/char-value.dto';
