import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';
import type { ApiErrorBody, ApiFieldError } from '../../contracts';
import { Prisma } from '../../generated/prisma/client';
import { RequestContext } from '../context/request-context';

/**
 * Semua error keluar dengan bentuk yang sama: { success:false, statusCode, code, message, errors?, requestId }.
 * Error tak terduga TIDAK membocorkan pesan internal ke client.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Error');

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') throw exception;
    const res = host.switchToHttp().getResponse<Response>();
    const requestId = RequestContext.get()?.requestId;

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'Terjadi kesalahan pada server. Silakan coba lagi.';
    let errors: ApiFieldError[] | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
        code = HttpStatus[status] ?? 'ERROR';
      } else {
        const b = body as { code?: string; message?: string | string[]; errors?: ApiFieldError[] };
        code = b.code ?? HttpStatus[status] ?? 'ERROR';
        message = Array.isArray(b.message) ? b.message[0] : (b.message ?? message);
        errors = b.errors;
      }
      if (status === HttpStatus.NOT_FOUND && code === 'NOT_FOUND' && message.startsWith('Cannot ')) {
        message = 'Endpoint tidak ditemukan';
      }
      if (status === HttpStatus.TOO_MANY_REQUESTS) {
        code = 'RATE_LIMITED';
        message = 'Terlalu banyak permintaan. Coba lagi sebentar lagi.';
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        status = HttpStatus.CONFLICT;
        code = 'DUPLICATE';
        message = 'Data yang sama sudah ada';
      } else if (exception.code === 'P2025') {
        status = HttpStatus.NOT_FOUND;
        code = 'NOT_FOUND';
        message = 'Data tidak ditemukan';
      }
    }

    if (status >= 500) {
      this.logger.error(`[${requestId ?? '-'}] ${(exception as Error)?.message}`, (exception as Error)?.stack);
    }

    const payload: ApiErrorBody = { success: false, statusCode: status, code, message, errors, requestId };
    res.status(status).json(payload);
  }
}
