import { Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { BUSINESS_RULES, type AuditCategory } from '../../contracts';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService, type Tx } from '../../prisma/prisma.service';
import { RequestContext } from '../context/request-context';
import { highestRole } from '../auth/auth-user';

export interface AuditEntry {
  category: AuditCategory;
  /** Kode aksi `domain.verb`, mis. `auth.login`, `payment.approve`. */
  action: string;
  /** Kalimat siap tampil di /admin. */
  summary: string;
  entityType?: string;
  entityId?: string;
  /** Sebelum/sesudah untuk perubahan data oleh staf. */
  changes?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  /**
   * Pelaku. Default: user di request context. `null` = SYSTEM.
   * Isi eksplisit untuk aksi yang belum punya context (mis. login, register).
   */
  actor?: { id: string; roles?: string[]; isStaff?: boolean } | null;
}

const SENSITIVE_KEYS = /password|token|secret|accountNumber|destinationAccount/i;

function scrub(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrub);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [
        k,
        SENSITIVE_KEYS.test(k) && typeof v === 'string' ? `****${v.slice(-4)}` : scrub(v),
      ]),
    );
  }
  if (typeof value === 'bigint') return value.toString();
  return value;
}

/**
 * Audit log append-only (tabel dijaga trigger DB).
 * - Dengan `tx`: ditulis di transaksi yang sama (billing, aksi admin).
 * - Tanpa `tx`: ditulis di latar belakang supaya tidak memperlambat request.
 * Isi pesan chat, password, dan token tidak pernah dicatat.
 */
@Injectable()
export class AuditService implements OnApplicationShutdown {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Tulisan latar belakang yang belum selesai (di-flush saat shutdown/test). */
  private readonly pending = new Set<Promise<unknown>>();

  async log(entry: AuditEntry, tx?: Tx): Promise<void> {
    const data = this.build(entry);
    if (tx) {
      await tx.auditLog.create({ data });
      return;
    }
    const write = this.prisma.auditLog
      .create({ data })
      .catch((err: Error) => this.logger.error(`Gagal menulis audit log ${entry.action}: ${err.message}`))
      .finally(() => this.pending.delete(write));
    this.pending.add(write);
  }

  /**
   * Untuk akses data sensitif (data matchmaking, file privat, ekspor audit):
   * tunggu sampai catatan tersimpan. Jika pencatatan gagal, aksesnya ikut gagal.
   */
  async logDurable(entry: AuditEntry): Promise<void> {
    await this.prisma.auditLog.create({ data: this.build(entry) });
  }

  /** Tunggu semua tulisan latar belakang selesai. */
  async flush(): Promise<void> {
    await Promise.all([...this.pending]);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.flush();
  }

  /**
   * Retensi: hapus catatan yang lebih tua dari BUSINESS_RULES.AUDIT_RETENTION_YEARS.
   * Satu-satunya jalur yang boleh menghapus audit log (trigger DB hanya mengizinkan
   * saat `chibi.audit_maintenance` dinyalakan di transaksi ini). Penghapusan sendiri ikut dicatat.
   */
  async purgeExpired(now = new Date()): Promise<{ deleted: number }> {
    const cutoff = new Date(now);
    cutoff.setFullYear(cutoff.getFullYear() - BUSINESS_RULES.AUDIT_RETENTION_YEARS);
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('chibi.audit_maintenance', 'on', true)`;
      const { count } = await tx.auditLog.deleteMany({ where: { occurredAt: { lt: cutoff } } });
      if (count > 0) {
        await this.log(
          {
            category: 'SYSTEM',
            action: 'audit.retention_purge',
            summary: `${count} catatan audit sebelum ${cutoff.toISOString().slice(0, 10)} dihapus (retensi ${BUSINESS_RULES.AUDIT_RETENTION_YEARS} tahun)`,
            metadata: { deleted: count, cutoff: cutoff.toISOString() },
            actor: null,
          },
          tx,
        );
      }
      return { deleted: count };
    });
  }

  private build(entry: AuditEntry): Prisma.AuditLogUncheckedCreateInput {
    const ctx = RequestContext.get();
    const ctxUser = ctx?.user ?? null;
    const actor =
      entry.actor === null
        ? null
        : (entry.actor ?? (ctxUser ? { id: ctxUser.id, roles: ctxUser.roles, isStaff: ctxUser.isStaff } : null));
    const roles = (actor?.roles ?? []) as Parameters<typeof highestRole>[0];
    // Pelaku eksplisit ≠ user request (mis. "Premium aktif" milik member, dipicu admin yang menyetujui):
    // IP/sesi milik pemicu tidak ditempelkan ke pelaku; pemicunya dicatat di metadata.triggeredBy.
    const triggeredByOther = !!(actor && ctxUser && actor.id !== ctxUser.id);
    const metadata = triggeredByOther
      ? { ...(entry.metadata ?? {}), triggeredBy: { id: ctxUser!.id, role: highestRole(ctxUser!.roles as typeof roles) } }
      : entry.metadata;
    return {
      actorType: actor ? (actor.isStaff || roles.some((r) => r !== 'USER') ? 'STAFF' : 'USER') : 'SYSTEM',
      actorId: actor?.id ?? null,
      actorRole: actor ? highestRole(roles) : null,
      category: entry.category,
      action: entry.action,
      entityType: entry.entityType ?? null,
      entityId: entry.entityId ?? null,
      summary: entry.summary.slice(0, 500),
      changes: entry.changes ? (scrub(entry.changes) as Prisma.InputJsonValue) : Prisma.DbNull,
      metadata: metadata ? (scrub(metadata) as Prisma.InputJsonValue) : Prisma.DbNull,
      ip: triggeredByOther ? null : (ctx?.ip ?? null),
      userAgent: triggeredByOther ? null : (ctx?.userAgent ?? null),
      sessionId: triggeredByOther ? null : (ctxUser?.sessionId ?? null),
      requestId: ctx?.requestId ?? null,
    };
  }
}
