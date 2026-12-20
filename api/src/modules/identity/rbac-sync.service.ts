import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PERMISSION_DESCRIPTIONS, ROLE_LABELS, ROLE_PERMISSIONS, RoleCode, type Permission } from '../../contracts';
import { AppConfig } from '../../common/config/app-config.service';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Sumber kebenaran role → permission ada di src/contracts/permissions.ts (dipakai guard).
 * Saat start, tabel roles/permissions/role_permissions disamakan dengan kode
 * supaya bisa dibaca dari database (laporan, audit, BI).
 */
@Injectable()
export class RbacSyncService implements OnApplicationBootstrap {
  private readonly logger = new Logger(RbacSyncService.name);

  constructor(private readonly prisma: PrismaService, private readonly config: AppConfig) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.sync();
  }

  async sync(): Promise<void> {
    if (this.config.isProduction) await this.assertNoDemoData();
    await this.prisma.$transaction(async (tx) => {
      const perms = new Map<string, string>();
      for (const [code, description] of Object.entries(PERMISSION_DESCRIPTIONS)) {
        const p = await tx.permission.upsert({ where: { code }, create: { code, description }, update: { description } });
        perms.set(code, p.id);
      }
      for (const code of Object.keys(RoleCode) as RoleCode[]) {
        const role = await tx.role.upsert({ where: { code }, create: { code, name: ROLE_LABELS[code] }, update: { name: ROLE_LABELS[code] } });
        const wanted = ROLE_PERMISSIONS[code].map((p: Permission) => perms.get(p)!);
        await tx.rolePermission.deleteMany({ where: { roleId: role.id, permissionId: { notIn: wanted } } });
        await tx.rolePermission.createMany({ data: wanted.map((permissionId) => ({ roleId: role.id, permissionId })), skipDuplicates: true });
      }
    });
    this.logger.log('Role & permission tersinkron');
  }

  private async assertNoDemoData(): Promise<void> {
    const seed = await this.prisma.auditLog.findFirst({ where: { action: 'system.seed' }, select: { id: true } });
    if (!seed) return;
    const [demoUsers, demoBanks, owner] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null, email: { in: [
        'admin@mail.com', 'matchmaker@mail.com', 'tests@mail.com', 'dino@mail.com', 'dina@mail.com',
        'adrian@mail.com', 'aiko@mail.com', 'cian@mail.com', 'daniel@mail.com', 'emily@mail.com', 'saoirse@mail.com',
        'superadmin@chibi.id', 'admin@chibi.id', 'matchmaker@chibi.id', 'michelle@chibi.id', 'kevin@chibi.id', 'clarissa@chibi.id', 'jonathan@chibi.id', 'vincent@chibi.id',
      ] } } }),
      this.prisma.bankAccount.count({ where: { isActive: true, accountNumber: { in: ['8720123456', '1220098765432'] } } }),
      this.prisma.user.findUnique({ where: { email: 'vincent@owner.com' }, select: { passwordHash: true } }),
    ]);
    if (demoUsers || demoBanks || (owner?.passwordHash && await bcrypt.compare('123', owner.passwordHash))) {
      throw new Error('Data demo masih aktif. Gunakan database production tanpa akun dan rekening contoh.');
    }
  }
}
