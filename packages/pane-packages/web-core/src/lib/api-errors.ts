import { type ZodError } from 'zod';

export class ApiValidationError extends Error {
  public readonly zodErrors: ZodError['issues'];

  constructor(message: string, errors: ZodError['issues']) {
    super(message);
    this.name = 'ApiValidationError';
    this.zodErrors = errors;
  }
}
