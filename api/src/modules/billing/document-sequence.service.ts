import { Injectable } from '@nestjs/common';
import type { Tx } from '../../prisma/prisma.service';
import { periodYYMM } from '../../common/utils';

/**
 * Nomor dokumen berurut tanpa celah/ganda, mis. CHB-PRM-2610-0001.
 * Diambil di dalam transaksi yang sama dengan pembuatan dokumennya.
 */
@Injectable()
export class DocumentSequenceService {
  async next(tx: Tx, prefix: string, now = new Date()): Promise<string> {
    const period = periodYYMM(now);
    const rows = await tx.$queryRaw<{ lastNumber: number }[]>`
      INSERT INTO "document_sequences" ("prefix", "period", "lastNumber")
      VALUES (${prefix}, ${period}, 1)
      ON CONFLICT ("prefix", "period") DO UPDATE SET "lastNumber" = "document_sequences"."lastNumber" + 1
      RETURNING "lastNumber"`;
    const n = rows[0].lastNumber;
    return `${prefix}-${period}-${String(n).padStart(4, '0')}`;
  }
}
