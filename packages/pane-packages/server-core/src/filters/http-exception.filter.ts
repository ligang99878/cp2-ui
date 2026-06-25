import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ExceptionFilter, ArgumentsHost } from '@nestjs/common';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';
import type { Response } from 'express';

/** HTTP 状态码 → 默认错误码映射（当异常未提供语义码时使用） */
const HTTP_STATUS_CODE_MAP: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'UNPROCESSABLE_ENTITY',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'INTERNAL_SERVER_ERROR',
};

/** Prisma 错误码 → 业务语义码映射 */
const PRISMA_ERROR_MAP: Record<string, { status: number; code: string; message: string }> = {
  P2002: { status: HttpStatus.CONFLICT, code: 'DUPLICATE_RECORD', message: '数据已存在，请检查是否重复' },
  P2003: { status: HttpStatus.CONFLICT, code: 'REFERENCE_CONFLICT', message: '该记录被其他数据引用，无法删除' },
  P2025: { status: HttpStatus.NOT_FOUND, code: 'RECORD_NOT_FOUND', message: '记录不存在或已被删除' },
};

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_SERVER_ERROR';
    let message = 'Internal server error';
    let details: unknown = undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exResponse = exception.getResponse();

      if (typeof exResponse === 'string') {
        message = exResponse;
        code = HTTP_STATUS_CODE_MAP[status] ?? 'UNKNOWN_ERROR';
      } else {
        const body = exResponse as Record<string, unknown>;
        // DomainException 体系：{ code, message, details }
        if (typeof body.code === 'string' && body.code !== String(status)) {
          code = body.code;
          message = (body.message as string) || exception.message;
          if (body.details !== undefined) details = body.details;
        } else {
          // 原生 NestJS 异常：{ message, statusCode, error }
          const msg = body.message;
          message = Array.isArray(msg) ? msg.join(', ') : (msg as string) || exception.message;
          code = HTTP_STATUS_CODE_MAP[status] ?? 'UNKNOWN_ERROR';
          // class-validator 返回 message 数组时，附加到 details
          if (Array.isArray(msg) && msg.length > 1) {
            details = msg;
          }
        }
      }
    } else if (exception instanceof PrismaClientKnownRequestError) {
      const mapped = PRISMA_ERROR_MAP[exception.code];
      if (mapped) {
        status = mapped.status;
        code = mapped.code;
        message = mapped.message;
        // P2002: 附加冲突字段信息
        if (exception.code === 'P2002' && exception.meta?.target) {
          details = { fields: exception.meta.target };
        }
        // P2003: 附加关联字段信息
        if (exception.code === 'P2003' && exception.meta?.field_name) {
          details = { field: exception.meta.field_name };
        }
      } else {
        this.logger.error(`Unhandled Prisma error [${exception.code}]`, exception.stack);
      }
    } else {
      this.logger.error('Unhandled exception', exception instanceof Error ? exception.stack : exception);
    }

    // Log
    if (status >= 500) {
      this.logger.error(`${request.method} ${request.url} - ${status}`, exception instanceof Error ? exception.stack : JSON.stringify(exception));
    } else if (status >= 400) {
      this.logger.warn(`${request.method} ${request.url} - ${status}: ${message}`);
    }

    const errorBody: { code: string; message: string; details?: unknown } = { code, message };
    if (details !== undefined) errorBody.details = details;

    response.status(status).json({ error: errorBody });
  }
}
