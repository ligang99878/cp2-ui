import { DynamicModule, Module, type Provider, type Type } from '@nestjs/common';
import type { SystemPermissionConfig } from '@pane/shared';
import { DataFilterRegistry } from '../filters/data-filter-registry';
import { OtherUsersDataFilter } from '../filters/built-in/other-users-data.filter';
import { OrganizationDataFilter } from '../filters/built-in/organization-data.filter';
import type { BaseDataFilter } from '../filters/base-data-filter';
import { PermissionResolverService } from '../services/permission-resolver.service';
import { DataFilterService } from '../services/data-filter.service';
import { MenuAccessGuard } from '../guards/menu-access.guard';
import { OperationGuard } from '../guards/operation.guard';
import { DataFilterGuard } from '../guards/data-filter.guard';
import { ColumnFilterInterceptor } from '../interceptors/column-filter.interceptor';
import { defineSystemConfig } from '../config/define-system-config';

export const SYSTEM_CONFIGS_TOKEN = 'PERMISSION_SYSTEM_CONFIGS';

export interface PermissionEngineModuleOptions {
  /** System configs to register. Each config is validated on startup. */
  systemConfigs: SystemPermissionConfig[];
  /** Additional custom data filter classes. Built-in filters are always registered. */
  customFilters?: Type<BaseDataFilter>[];
}

@Module({})
export class PermissionEngineModule {
  /**
   * Register the permission engine in the root module.
   *
   * Usage:
   * ```
   * PermissionEngineModule.forRoot({
   *   systemConfigs: [iamSystemConfig],
   *   customFilters: [DepartmentDataFilter],
   * })
   * ```
   */
  static forRoot(options: PermissionEngineModuleOptions): DynamicModule {
    // Validate all configs at startup
    for (const config of options.systemConfigs) {
      defineSystemConfig(config);
    }

    const systemConfigsProvider: Provider = {
      provide: SYSTEM_CONFIGS_TOKEN,
      useValue: options.systemConfigs,
    };

    // Build filter providers: built-in + custom
    const builtInFilterClasses: Type<BaseDataFilter>[] = [
      OtherUsersDataFilter,
      OrganizationDataFilter,
    ];
    const allFilterClasses = [
      ...builtInFilterClasses,
      ...(options.customFilters ?? []),
    ];

    // Factory provider to create registry and register all filters
    const registryProvider: Provider = {
      provide: DataFilterRegistry,
      useFactory: (...filters: BaseDataFilter[]) => {
        const registry = new DataFilterRegistry();
        for (const filter of filters) {
          registry.register(filter);
        }
        return registry;
      },
      inject: allFilterClasses,
    };

    return {
      module: PermissionEngineModule,
      global: true,
      providers: [
        systemConfigsProvider,
        ...allFilterClasses,
        registryProvider,
        PermissionResolverService,
        DataFilterService,
        MenuAccessGuard,
        OperationGuard,
        DataFilterGuard,
        ColumnFilterInterceptor,
      ],
      exports: [
        SYSTEM_CONFIGS_TOKEN,
        DataFilterRegistry,
        PermissionResolverService,
        DataFilterService,
        MenuAccessGuard,
        OperationGuard,
        DataFilterGuard,
        ColumnFilterInterceptor,
      ],
    };
  }
}
