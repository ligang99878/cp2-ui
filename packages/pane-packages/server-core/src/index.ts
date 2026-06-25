// Decorators
export { Public, IS_PUBLIC_KEY } from './decorators/public.decorator';
export { Permissions, PERMISSIONS_KEY } from './decorators/permissions.decorator';
export { CurrentUser } from './decorators/current-user.decorator';
export { SkipTenantGuard, SKIP_TENANT_KEY } from './decorators/skip-tenant.decorator';
export { TenantId } from './decorators/tenant-id.decorator';

// Guards
export { JwtAuthGuard } from './guards/jwt-auth.guard';
export { TenantGuard, type TenantContext } from './guards/tenant.guard';
export { PLATFORM_MODULE_TOKENS } from './guards/platform-module.token';

// Interceptors
export { TransformInterceptor } from './interceptors/transform.interceptor';
export type { TransformedResponse } from './interceptors/transform.interceptor';

// Filters
export { HttpExceptionFilter } from './filters/http-exception.filter';

// Pipes
export { SmartValidationPipe } from './pipes/smart-validation.pipe';

// Types
export type { PaginatedResponse, PaginationMeta } from './types/paginated-response';

// DTOs
export { PaginationDto } from './dto/pagination.dto';
export { BatchDeleteDto } from './dto/batch-delete.dto';

// Helpers
export { buildPrismaQuery, getSortableFieldNames } from './helpers/build-prisma-query';
export { serializePrismaRecord } from './helpers/serialize-prisma-record';
export { isPlatformUser, type RequestUser } from './helpers/is-platform-user';
export { typedRecord, typedResult } from './helpers/typed-helpers';
export { generateCode, type CodeSequencePrismaClient } from './helpers/generate-code';

// Constants
export { PLATFORM_TENANT_ID } from './constants/platform-tenant';

// CRUD Framework
export { DomainCrudService } from './crud/domain-crud.service';
export type {
  QueryParams,
  CrudOptions,
  WriteOptions,
  PrismaTransactionClient,
} from './crud/domain-crud.service';
export type { DomainConfig } from './crud/domain-config';
export {
  registerDomain,
  getDomainConfig,
  getRegisteredDomains,
  getLifecycleDomains,
  getSoftDeleteModels,
  getTenantIsolatedDomainModels,
  DOMAIN_REGISTRY,
  __clearDomainRegistryForTest,
} from './crud/domain-registry';
export {
  type DomainHooks,
  DOMAIN_HOOKS,
} from './crud/domain-hooks.interface';
export {
  DomainException,
  EntityNotFoundException,
  DuplicateCodeException,
  InvalidStateTransitionException,
  ReferenceConflictException,
  DomainValidationException,
  ExtensionValidationException,
} from './crud/domain-errors';
export { DomainQueryInput } from './crud/dto/domain-query.dto';
export { ArchiveInput, BatchDeleteInput } from './crud/dto/lifecycle-action.dto';
export {
  type ListResponse,
  type ItemResponse,
  type BatchResponse,
  buildPaginationMeta,
} from './crud/response.types';

// Services
export { BaseCrudService } from './services/base-crud.service';

// Prisma
export { PrismaService } from './prisma/prisma.service';
export type { PrismaDelegate } from './prisma/prisma.service';
export { PrismaModule } from './prisma/prisma.module';
export { asPrismaJson, asPrismaDecimal } from './prisma/prisma.helpers';

// Tenant Isolation
export { TenantContextService } from './tenant/tenant-context.service';
export type { TenantStore } from './tenant/tenant-context.service';
export { TenantModule } from './tenant/tenant.module';
export type { TenantIsolationConfig } from './tenant/tenant.module';
export { TenantMiddleware } from './tenant/tenant.middleware';
export { BypassTenantFilter, BYPASS_TENANT_FILTER_KEY } from './tenant/bypass-tenant.decorator';
export { buildTenantExtension } from './tenant/prisma-tenant.middleware';
export { getTenantIsolatedModels, getTenantIdField, isTenantIsolatedModel } from './tenant/tenant-models.config';
export { TenantFilterInterceptor } from './tenant/tenant-filter.interceptor';

// Auth
export { JwtStrategy } from './auth/jwt.strategy';
export { BaseAuthModule } from './auth/base-auth.module';

// Logger
export { DevCompactLogger } from './logger/dev-compact.logger';

// Bootstrap
export { bootstrapApp, validateRequiredEnv } from './bootstrap';
export type { BootstrapOptions } from './bootstrap';

// File Storage
export { FileStorageModule } from './modules/file/file.module';
export { FileStorageService } from './modules/file/file-storage.service';
export { OssStrategy } from './modules/file/strategies/oss.strategy';
export type {
  StorageStrategy,
  FileUploadResult,
  FileUploadOptions,
} from './modules/file/strategies/storage-strategy.interface';
