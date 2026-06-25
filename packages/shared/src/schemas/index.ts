// Base schemas
export { apiResponseSchema, apiErrorSchema, type ApiError, paginatedSchema } from './api.schemas';

// Business domain schemas
export { itemCategorySchema, type ItemCategory } from './item-category.schema';
export { itemSchema, type Item } from './item.schema';
export { unitOfMeasureSchema, type UnitOfMeasure } from './unit-of-measure.schema';
export { bomSchema, type Bom } from './bom.schema';
export { bomLineSchema, type BomLine } from './bom-line.schema';
export { bomTemplateSchema, type BomTemplate } from './bom-template.schema';
export { bomInstanceSchema, type BomInstance } from './bom-instance.schema';
export { formulaVariablesSchema, rpnTokenSchema, type FormulaVariables } from './formula-variable.schema';
export {
  operationSchema,
  createOperationSchema,
  updateOperationSchema,
  type Operation,
  type CreateOperation,
  type UpdateOperation,
} from './operation.schema';
export {
  bomStepSchema,
  createBomStepSchema,
  updateBomStepSchema,
  type BomStep,
  type CreateBomStep,
  type UpdateBomStep,
} from './bom-step.schema';
export {
  workCenterSchema,
  createWorkCenterSchema,
  updateWorkCenterSchema,
  type WorkCenter,
  type CreateWorkCenter,
  type UpdateWorkCenter,
} from './work-center.schema';
export { equipmentSchema, type Equipment } from './equipment.schema';
export { warehouseTypeSchema, type WarehouseType } from './warehouse-type.schema';
export { qualityDefectTypeSchema, type QualityDefectType } from './quality-defect-type.schema';

export { dataDictionarySchema, type DataDictionary } from './data-dictionary.schema';
export {
  characteristicSchema,
  createCharacteristicSchema,
  updateCharacteristicSchema,
  type Characteristic,
  type CreateCharacteristic,
  type UpdateCharacteristic,
} from './characteristic.schema';
export {
  characteristicOptionSchema,
  createCharacteristicOptionSchema,
  updateCharacteristicOptionSchema,
  type CharacteristicOption,
  type CreateCharacteristicOption,
  type UpdateCharacteristicOption,
} from './characteristic-option.schema';
export {
  CharBindingCreateSchema,
  CharBindingUpdateSchema,
  BatchMultiCharBindingSchema,
  ImportFromCategorySchema,
  type CharBindingCreateInput,
  type CharBindingUpdateInput,
  type BatchMultiCharBindingInput,
  type ImportFromCategoryInput,
} from './char-binding.schema';

export { tableInfoSchema, columnInfoSchema, relationInfoSchema, batchColumnsSchema, type TableInfo, type ColumnInfo, type RelationInfo, type BatchColumns } from './data-dictionary-list.schema';

// MDM Governance schemas
export { mdmChangeEventSchema, type MdmChangeEvent } from './mdm-change-event.schema';



// 实体类型注册表 schemas
export {
  fieldRoleEnum,
  attributeSourceEnum,
  characteristicBindingModeEnum,
  entityTierEnum,
  entityKindEnum,
  aggregateConfigSchema,
  entityTypeDomainSchema,
  entityTypeRegistrySchema,
  createEntityTypeRegistrySchema,
  updateEntityTypeRegistrySchema,
  entityTypeAttributeSchema,
  createEntityTypeAttributeSchema,
  updateEntityTypeAttributeSchema,
  entityTypeProfileSchema,
  enhancedTableInfoSchema,
  type AggregateConfig,
  type EntityTypeDomain,
  type EntityTypeRegistry,
  type CreateEntityTypeRegistry,
  type UpdateEntityTypeRegistry,
  type EntityTypeAttribute,
  type CreateEntityTypeAttribute,
  type UpdateEntityTypeAttribute,
  type EntityTypeProfile,
  type EnhancedTableInfo,
} from './entity-type-registry.schema';
