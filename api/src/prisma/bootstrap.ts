import 'dotenv/config';
import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { AppConfig } from '../common/config/app-config.service';
import { validateEnv } from '../common/config/env';
import { AuditService } from '../common/audit/audit.service';
import { RegisterInput } from '../contracts';
import { AuthService } from '../modules/identity/auth.service';
import { RbacSyncService } from '../modules/identity/rbac-sync.service';
import { PrismaService } from './prisma.service';
import { INITIAL_INTERESTS, INITIAL_PRODUCTS } from './initial-data';

const OwnerInput = RegisterInput.pick({ displayName: true, email: true, password: true });

/** Inisialisasi database nyata tanpa akun maupun rekening contoh. */
async function main(): Promise<void> {
  const owner = OwnerInput.safeParse({
    displayName: process.env.CHIBI_OWNER_NAME,
    email: process.env.CHIBI_OWNER_EMAIL,
    password: process.env.CHIBI_OWNER_PASSWORD,
  });
  if (!owner.success || owner.data.password.length < 12 || Buffer.byteLength(owner.data.password) > 72) {
    throw new Error('Isi CHIBI_OWNER_NAME, CHIBI_OWNER_EMAIL dan CHIBI_OWNER_PASSWORD (minimal 12 karakter, huruf dan angka, maksimal 72 byte).');
  }
  const config = new AppConfig(new ConfigService(validateEnv(process.env)));
  const prisma = new PrismaService(config);
  const audit = new AuditService(prisma);
  try {
    await prisma.$connect();
    await new RbacSyncService(prisma, config).sync();
    const passwordHash = await AuthService.hashPassword(owner.data.password);
    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('chibi:initial-bootstrap'))`;
      const exists = await tx.user.findFirst({ where: { roles: { some: { role: { code: 'SUPER_ADMIN' } } } } });
      if (!exists) {
        if (await tx.user.findUnique({ where: { email: owner.data.email } })) {
          throw new Error('Email owner sudah terdaftar. Gunakan email lain untuk membuat owner pertama.');
        }
        const roles = await tx.role.findMany({ where: { code: { in: ['USER', 'SUPER_ADMIN'] } }, select: { id: true } });
        if (roles.length !== 2) throw new Error('Role awal belum lengkap.');
        const user = await tx.user.create({
          data: {
            email: owner.data.email,
            passwordHash,
            emailVerifiedAt: new Date(),
            profile: { create: { displayName: owner.data.displayName } },
            settings: { create: { showInDiscover: false, whoCanMessage: 'NOBODY' } },
            roles: { create: roles.map((role) => ({ roleId: role.id })) },
          },
        });
        await audit.log({ category: 'ADMIN', action: 'staff.bootstrap', summary: 'Owner awal dibuat oleh operator database', entityType: 'user', entityId: user.id, actor: null }, tx);
      }
      const interests = await tx.interest.createMany({ data: INITIAL_INTERESTS, skipDuplicates: true });
      const products = await tx.product.createMany({ data: Object.values(INITIAL_PRODUCTS).map((p) => ({ ...p, isActive: false })), skipDuplicates: true });
      return { ownerCreated: !exists, interests: interests.count, products: products.count };
    });
    console.log(`Bootstrap selesai. Owner ${result.ownerCreated ? 'dibuat' : 'sudah ada'}, ${result.interests} minat baru, ${result.products} produk baru (nonaktif).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
