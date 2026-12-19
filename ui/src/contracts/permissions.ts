import { RoleCode } from './enums';

/**
 * Permission = kemampuan spesifik di back-office. Menu /admin dan guard API
 * memeriksa permission, bukan nama role, supaya role baru (mis. Finance)
 * cukup ditambah di ROLE_PERMISSIONS.
 */
export const Permission = Object.freeze({
  ADMIN_ACCESS: 'admin.access',
  STATS_VIEW: 'stats.view',
  USERS_VIEW: 'users.view',
  USERS_MANAGE: 'users.manage',
  USERS_MANAGE_ROLES: 'users.manage_roles',
  STAFF_MANAGE: 'staff.manage',
  PAYMENTS_VERIFY: 'payments.verify',
  ORDERS_VIEW: 'orders.view',
  REFUNDS_PROCESS: 'refunds.process',
  BANK_ACCOUNTS_MANAGE: 'bank_accounts.manage',
  PRODUCTS_MANAGE: 'products.manage',
  EVENTS_MANAGE: 'events.manage',
  GROUPS_MANAGE: 'groups.manage',
  REPORTS_MANAGE: 'reports.manage',
  MODERATION_ACT: 'moderation.act',
  MATCHMAKING_VIEW_ALL: 'matchmaking.view_all',
  MATCHMAKING_ASSIGN: 'matchmaking.assign',
  MATCHMAKING_WORK: 'matchmaking.work',
  AUDIT_VIEW: 'audit.view',
  AUDIT_EXPORT: 'audit.export',
  MEDIA_VIEW_PRIVATE: 'media.view_private',
} as const);
export type Permission = (typeof Permission)[keyof typeof Permission];

export const PERMISSION_DESCRIPTIONS: Record<Permission, string> = {
  'admin.access': 'Masuk ke halaman /admin',
  'stats.view': 'Melihat ringkasan statistik',
  'users.view': 'Melihat daftar dan detail user',
  'users.manage': 'Memberi badge verified dan mengubah data user',
  'users.manage_roles': 'Mengubah role user (termasuk ADMIN)',
  'staff.manage': 'Membuat akun staf MATCHMAKER',
  'payments.verify': 'Menyetujui atau menolak bukti transfer',
  'orders.view': 'Melihat semua order dan invoice',
  'refunds.process': 'Memproses refund',
  'bank_accounts.manage': 'Mengelola rekening tujuan transfer',
  'products.manage': 'Mengubah harga dan paket',
  'events.manage': 'Membuat, mengubah, membatalkan event dan check-in',
  'groups.manage': 'Membuat dan mengarsipkan grup',
  'reports.manage': 'Meninjau laporan pelanggaran',
  'moderation.act': 'Memberi peringatan, suspend, atau ban',
  'matchmaking.view_all': 'Melihat semua klien matchmaking',
  'matchmaking.assign': 'Menugaskan matchmaker ke klien',
  'matchmaking.work': 'Mengerjakan klien yang ditugaskan',
  'audit.view': 'Melihat audit log',
  'audit.export': 'Mengekspor audit log ke CSV',
  'media.view_private': 'Membuka file privat (bukti transfer)',
};

const ALL = Object.values(Permission) as Permission[];

const ADMIN_PERMISSIONS: Permission[] = ALL.filter(
  (p) =>
    p !== Permission.USERS_MANAGE_ROLES &&
    p !== Permission.BANK_ACCOUNTS_MANAGE &&
    p !== Permission.PRODUCTS_MANAGE &&
    p !== Permission.AUDIT_EXPORT,
);

export const ROLE_PERMISSIONS: Record<RoleCode, Permission[]> = {
  USER: [],
  MATCHMAKER: [Permission.ADMIN_ACCESS, Permission.MATCHMAKING_WORK],
  ADMIN: ADMIN_PERMISSIONS,
  SUPER_ADMIN: ALL,
};

export const ROLE_LABELS: Record<RoleCode, string> = {
  USER: 'Member',
  MATCHMAKER: 'Matchmaker',
  ADMIN: 'Admin',
  SUPER_ADMIN: 'Super Admin',
};

export function permissionsForRoles(roles: readonly RoleCode[]): Permission[] {
  const set = new Set<Permission>();
  for (const r of roles) for (const p of ROLE_PERMISSIONS[r] ?? []) set.add(p);
  return [...set];
}

/** Halaman tujuan setelah login berdasarkan role tertinggi. */
export function homePathForRoles(roles: readonly RoleCode[]): string {
  if (roles.includes('SUPER_ADMIN') || roles.includes('ADMIN')) return '/admin';
  if (roles.includes('MATCHMAKER')) return '/admin/matchmaking';
  return '/home';
}
