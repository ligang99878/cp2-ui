import { ValidationPipe, type ArgumentMetadata } from '@nestjs/common';

/**
 * A smart validation pipe that applies whitelist stripping only to request
 * bodies (POST/PATCH), but NOT to query parameters.
 *
 * This is necessary because meta-driven CRUD query parameters (e.g.
 * `categoryId`, `code`, `name` filter fields) are not declared on the
 * shared `PaginationDto`. They are validated at runtime by
 * `buildPrismaQuery` against each entity's metadata definition, so
 * stripping them at the pipe level would break all per-field filtering.
 */
export class SmartValidationPipe extends ValidationPipe {
  constructor() {
    super({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    });
  }

  override async transform(value: unknown, metadata: ArgumentMetadata) {
    // For query params, skip whitelist stripping so that meta-driven
    // filter fields (filterStrategy: 'equals' | 'contains' | 'in') pass through.
    if (metadata.type === 'query') {
      const lenientPipe = new ValidationPipe({
        transform: true,
        transformOptions: { enableImplicitConversion: true },
        // No whitelist — filter fields are validated by buildPrismaQuery
      });
      return lenientPipe.transform(value, metadata);
    }

    return super.transform(value, metadata);
  }
}
