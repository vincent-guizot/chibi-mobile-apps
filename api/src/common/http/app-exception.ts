import { HttpException, HttpStatus } from '@nestjs/common';
import type { ApiFieldError } from '../../contracts';

/**
 * Error bisnis dengan `code` yang stabil (dipakai web untuk menampilkan pesan
 * atau mengambil keputusan), plus pesan Bahasa Indonesia untuk user.
 */
export class AppException extends HttpException {
  constructor(
    status: HttpStatus,
    public readonly code: string,
    message: string,
    public readonly errors?: ApiFieldError[],
  ) {
    super({ code, message, errors }, status);
  }
}

export const Errors = {
  notFound: (what = 'Data') => new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', `${what} tidak ditemukan`),
  forbidden: (message = 'Anda tidak memiliki akses untuk tindakan ini', code = 'FORBIDDEN') =>
    new AppException(HttpStatus.FORBIDDEN, code, message),
  unauthorized: (message = 'Sesi Anda berakhir, silakan login kembali', code = 'UNAUTHORIZED') =>
    new AppException(HttpStatus.UNAUTHORIZED, code, message),
  conflict: (code: string, message: string) => new AppException(HttpStatus.CONFLICT, code, message),
  badRequest: (code: string, message: string) => new AppException(HttpStatus.BAD_REQUEST, code, message),
  premiumRequired: () =>
    new AppException(HttpStatus.FORBIDDEN, 'PREMIUM_REQUIRED', 'Fitur ini khusus member Premium'),
};
