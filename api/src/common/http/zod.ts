import { applyDecorators, Body, HttpStatus, PipeTransform, Query } from '@nestjs/common';
import { ApiBody, ApiQuery } from '@nestjs/swagger';
import { z } from 'zod';
import { AppException } from './app-exception';

/**
 * Validasi input memakai schema Zod dari src/contracts, sehingga web dan
 * API memakai aturan yang persis sama.
 */
export class ZodPipe<T extends z.ZodType> implements PipeTransform<unknown, z.infer<T>> {
  /** `emptyObject`: body/query kosong diperlakukan sebagai `{}` (untuk schema objek). */
  constructor(
    private readonly schema: T,
    private readonly emptyObject = false,
  ) {}

  transform(value: unknown): z.infer<T> {
    const result = this.schema.safeParse(value === undefined && this.emptyObject ? {} : value);
    if (result.success) return result.data;
    const errors = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    throw new AppException(HttpStatus.BAD_REQUEST, 'VALIDATION_FAILED', errors[0]?.message ?? 'Input tidak valid', errors);
  }
}

function jsonSchema(schema: z.ZodType): Record<string, unknown> {
  try {
    return z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>;
  } catch {
    return { type: 'object' };
  }
}

/** `@ZodBody(Schema)` = validasi body + dokumentasi Swagger. */
export function ZodBody<T extends z.ZodType>(schema: T): ParameterDecorator {
  return Body(new ZodPipe(schema, true));
}

/** `@ZodQuery(Schema)` = validasi query string. */
export function ZodQuery<T extends z.ZodType>(schema: T): ParameterDecorator {
  return Query(new ZodPipe(schema, true));
}

/** Dokumentasi body untuk Swagger (dipasang di method). */
export function ApiZodBody(schema: z.ZodType): MethodDecorator {
  return applyDecorators(ApiBody({ schema: jsonSchema(schema) as never }));
}

/** Dokumentasi query untuk Swagger (dipasang di method). */
export function ApiZodQuery(schema: z.ZodType): MethodDecorator {
  const js = jsonSchema(schema) as { properties?: Record<string, Record<string, unknown>>; required?: string[] };
  const decorators = Object.entries(js.properties ?? {}).map(([name, prop]) =>
    ApiQuery({ name, required: js.required?.includes(name) ?? false, schema: prop as never }),
  );
  return applyDecorators(...decorators);
}
