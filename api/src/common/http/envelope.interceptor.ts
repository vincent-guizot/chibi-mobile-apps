import { CallHandler, ExecutionContext, Injectable, NestInterceptor, StreamableFile } from '@nestjs/common';
import { map, type Observable } from 'rxjs';
import type { ApiSuccess } from '../../contracts';
import { RequestContext } from '../context/request-context';

/** Membungkus semua response sukses menjadi { success:true, data, requestId }. */
@Injectable()
export class EnvelopeInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    return next.handle().pipe(
      map((data: unknown) => {
        if (data instanceof StreamableFile) return data;
        const body: ApiSuccess<unknown> = {
          success: true,
          data: data ?? null,
          requestId: RequestContext.get()?.requestId,
        };
        return body;
      }),
    );
  }
}
