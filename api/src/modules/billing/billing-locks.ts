import type { Tx } from '../../prisma/prisma.service';

/** Serialize checkout, payment and lifecycle changes for the same member. */
export async function lockPremiumUser(tx: Tx, userId: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'chibi:premium:' + userId}))`;
}
