import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PERMISSION_DESCRIPTIONS, ROLE_LABELS, ROLE_PERMISSIONS, RoleCode, type Permission } from '../../contracts';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Sumber kebenaran role → permission ada di src/contracts/permissions.ts (dipakai guard).
 * Saat start, tabel roles/permissions/role_permissions disamakan dengan kode
 * supaya bisa dibaca dari database (laporan, audit, BI).
 */
@Injectable()
export class RbacSyncService implements OnApplicationBootstrap {
  private readonly logger = new Logger(RbacSyncService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.sync();
  }

  async sync(): Promise<void> {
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
}
