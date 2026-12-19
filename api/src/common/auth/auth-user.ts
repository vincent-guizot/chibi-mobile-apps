import type { Permission, RoleCode } from '../../contracts';

/** User yang sedang login, dipasang oleh JwtAuthGuard di setiap request. */
export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  roles: RoleCode[];
  permissions: Permission[];
  sessionId: string;
  isStaff: boolean;
}

export function highestRole(roles: readonly RoleCode[]): RoleCode {
  for (const r of ['SUPER_ADMIN', 'ADMIN', 'MATCHMAKER'] as const) if (roles.includes(r)) return r;
  return 'USER';
}
