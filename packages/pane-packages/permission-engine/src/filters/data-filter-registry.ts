import { Injectable } from '@nestjs/common';
import { BaseDataFilter } from './base-data-filter';

/**
 * Registry that maps filter codes to filter instances.
 * Populated during PermissionEngineModule.forRoot().
 */
@Injectable()
export class DataFilterRegistry {
  private filters = new Map<string, BaseDataFilter>();

  register(filter: BaseDataFilter): void {
    if (this.filters.has(filter.code)) {
      throw new Error(`DataFilterRegistry: duplicate filter code "${filter.code}"`);
    }
    this.filters.set(filter.code, filter);
  }

  get(code: string): BaseDataFilter | undefined {
    return this.filters.get(code);
  }

  has(code: string): boolean {
    return this.filters.has(code);
  }

  getAll(): BaseDataFilter[] {
    return Array.from(this.filters.values());
  }
}
