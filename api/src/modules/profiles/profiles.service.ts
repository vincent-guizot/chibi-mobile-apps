import { Injectable } from '@nestjs/common';
import {
  BUSINESS_RULES,
  homePathForRoles,
  type DiscoverMemberView,
  type DiscoverQuery,
  type InterestView,
  type MemberView,
  type MeView,
  type Paged,
  type ProfileView,
  type ProfileVisibility,
  type SettingsView,
  type UpdateProfileInput,
  type UpdateSettingsInput,
  type UserStatus,
  type WhoCanMessage,
} from '../../contracts';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { Errors } from '../../common/http/app-exception';
import type { AuthUser } from '../../common/auth/auth-user';
import { pageArgs, paged } from '../../common/http/paging';
import { EntitlementsService } from '../billing/entitlements.service';
import { MediaService } from '../media/media.service';
import { isPremiumSub, toUserSummary, userSummarySelect } from '../../common/presenters';
import type { Prisma } from '../../generated/prisma/client';

const profileInclude = {
  avatar: { select: { url: true } },
} satisfies Prisma.ProfileInclude;

export const STAFF_ROLE_FILTER: Prisma.UserWhereInput = {
  roles: { none: { role: { code: { in: ['MATCHMAKER', 'ADMIN', 'SUPER_ADMIN'] } } } },
};

/** Aturan siapa boleh mengirim pesan ke siapa (dipakai juga oleh Messaging). */
export function messagingRule(
  target: { whoCanMessage: WhoCanMessage },
  senderIsPremium: boolean,
): 'DIRECT' | 'REQUEST' | 'BLOCKED' {
  if (target.whoCanMessage === 'NOBODY') return 'BLOCKED';
  if (target.whoCanMessage === 'EVERYONE') return 'DIRECT';
  return senderIsPremium ? 'DIRECT' : 'REQUEST';
}

@Injectable()
export class ProfilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly entitlements: EntitlementsService,
    private readonly media: MediaService,
  ) {}

  // ------------------------------------------------------------------ views
  async profileView(userId: string): Promise<ProfileView> {
    const u = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        createdAt: true,
        profile: { include: profileInclude },
        interests: { select: { interest: true } },
        photos: { select: { id: true, mediaId: true, media: { select: { url: true } } }, orderBy: { sortOrder: 'asc' } },
        _count: {
          select: {
            groupMemberships: { where: { status: 'ACTIVE' } },
            registrations: { where: { status: 'ATTENDED' } },
          },
        },
      },
    });
    if (!u || !u.profile) throw Errors.notFound('Profil');
    const p = u.profile;
    return {
      userId: u.id,
      displayName: p.displayName,
      username: p.username,
      bio: p.bio,
      city: p.city,
      district: p.district,
      occupation: p.occupation,
      company: p.company,
      avatarUrl: p.avatar?.url ?? null,
      lookingFor: p.lookingFor,
      statusTags: p.statusTags,
      socials: (p.socials ?? {}) as ProfileView['socials'],
      isVerified: !!p.verifiedAt,
      memberSince: u.createdAt.toISOString(),
      interests: u.interests.map(({ interest: i }) => ({ id: i.id, slug: i.slug, name: i.name, category: i.category })),
      photos: u.photos.map((ph) => ({ id: ph.id, mediaId: ph.mediaId, url: ph.media.url ?? '' })),
      stats: { groups: u._count.groupMemberships, eventsAttended: u._count.registrations },
    };
  }

  async settingsView(userId: string): Promise<SettingsView> {
    const s = await this.prisma.userSettings.upsert({ where: { userId }, create: { userId }, update: {} });
    return {
      whoCanMessage: s.whoCanMessage as WhoCanMessage,
      profileVisibility: s.profileVisibility as ProfileVisibility,
      showInDiscover: s.showInDiscover,
      openToMatchmaking: s.openToMatchmaking,
      notificationPrefs: (s.notificationPrefs ?? {}) as Record<string, boolean>,
    };
  }

  async me(user: AuthUser): Promise<MeView> {
    const [u, profile, settings, entitlements, unread] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { email: true, emailVerifiedAt: true, status: true } }),
      this.profileView(user.id),
      this.settingsView(user.id),
      this.entitlements.forUser(user.id),
      this.prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    ]);
    return {
      id: user.id,
      email: u.email,
      emailVerified: !!u.emailVerifiedAt,
      status: u.status as UserStatus,
      roles: user.roles,
      permissions: user.permissions,
      homePath: homePathForRoles(user.roles),
      profile,
      settings,
      entitlements,
      unreadNotifications: unread,
    };
  }

  // ---------------------------------------------------------------- updates
  async updateProfile(user: AuthUser, input: UpdateProfileInput): Promise<ProfileView> {
    const { interestIds, avatarMediaId, socials, ...fields } = input;
    if (avatarMediaId) await this.media.assertOwned(avatarMediaId, user.id, ['AVATAR', 'PHOTO']);
    if (fields.username) {
      const taken = await this.prisma.profile.findFirst({ where: { username: fields.username, NOT: { userId: user.id } } });
      if (taken) throw Errors.conflict('USERNAME_TAKEN', 'Username sudah dipakai');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.profile.update({
        where: { userId: user.id },
        data: {
          ...fields,
          ...(socials ? { socials } : {}),
          ...(avatarMediaId !== undefined ? { avatarMediaId } : {}),
        },
      });
      if (interestIds) {
        const valid = await tx.interest.findMany({ where: { id: { in: interestIds } }, select: { id: true } });
        await tx.profileInterest.deleteMany({ where: { userId: user.id } });
        await tx.profileInterest.createMany({ data: valid.map((i) => ({ userId: user.id, interestId: i.id })) });
      }
    });
    await this.audit.log({
      category: 'PROFILE',
      action: 'profile.update',
      summary: `${user.displayName} memperbarui profil (${Object.keys(input).join(', ')})`,
      entityType: 'user',
      entityId: user.id,
      metadata: { fields: Object.keys(input) },
    });
    return this.profileView(user.id);
  }

  async addPhoto(user: AuthUser, mediaId: string): Promise<ProfileView> {
    await this.media.assertOwned(mediaId, user.id, ['PHOTO']);
    const count = await this.prisma.profilePhoto.count({ where: { userId: user.id } });
    if (count >= BUSINESS_RULES.MAX_PROFILE_PHOTOS) {
      throw Errors.conflict('PHOTO_LIMIT', `Maksimal ${BUSINESS_RULES.MAX_PROFILE_PHOTOS} foto`);
    }
    await this.prisma.profilePhoto.create({ data: { userId: user.id, mediaId, sortOrder: count } });
    await this.audit.log({ category: 'PROFILE', action: 'profile.photo_add', summary: `${user.displayName} menambah foto profil`, entityType: 'user', entityId: user.id });
    return this.profileView(user.id);
  }

  async removePhoto(user: AuthUser, photoId: string): Promise<ProfileView> {
    const r = await this.prisma.profilePhoto.deleteMany({ where: { id: photoId, userId: user.id } });
    if (!r.count) throw Errors.notFound('Foto');
    await this.audit.log({ category: 'PROFILE', action: 'profile.photo_remove', summary: `${user.displayName} menghapus foto profil`, entityType: 'user', entityId: user.id });
    return this.profileView(user.id);
  }

  async updateSettings(user: AuthUser, input: UpdateSettingsInput): Promise<SettingsView> {
    const before = await this.settingsView(user.id);
    await this.prisma.userSettings.update({
      where: { userId: user.id },
      data: {
        ...input,
        ...(input.notificationPrefs ? { notificationPrefs: { ...before.notificationPrefs, ...input.notificationPrefs } } : {}),
      },
    });
    const after = await this.settingsView(user.id);
    const changed = Object.keys(input).filter((k) => k !== 'notificationPrefs');
    if (input.openToMatchmaking !== undefined && input.openToMatchmaking !== before.openToMatchmaking) {
      await this.audit.log({
        category: 'MATCHMAKING',
        action: input.openToMatchmaking ? 'matchmaking.opt_in' : 'matchmaking.opt_out',
        summary: `${user.displayName} ${input.openToMatchmaking ? 'bersedia' : 'tidak lagi bersedia'} menjadi kandidat matchmaking`,
        entityType: 'user',
        entityId: user.id,
      });
    }
    if (changed.length) {
      await this.audit.log({
        category: 'PROFILE',
        action: 'settings.update',
        summary: `${user.displayName} mengubah pengaturan privasi (${changed.join(', ')})`,
        entityType: 'user',
        entityId: user.id,
        changes: Object.fromEntries(changed.map((k) => [k, { from: before[k as keyof SettingsView], to: after[k as keyof SettingsView] }])),
      });
    }
    return after;
  }

  listInterests(): Promise<InterestView[]> {
    return this.prisma.interest.findMany({ orderBy: [{ category: 'asc' }, { name: 'asc' }] });
  }

  // ---------------------------------------------------------------- members
  async isBlockedEitherWay(a: string, b: string): Promise<{ byMe: boolean; byThem: boolean }> {
    const rows = await this.prisma.block.findMany({
      where: { OR: [{ blockerId: a, blockedId: b }, { blockerId: b, blockedId: a }] },
      select: { blockerId: true },
    });
    return { byMe: rows.some((r) => r.blockerId === a), byThem: rows.some((r) => r.blockerId === b) };
  }

  async memberView(viewer: AuthUser, targetId: string): Promise<MemberView> {
    if (targetId === viewer.id) {
      const profile = await this.profileView(viewer.id);
      return { ...profile, isPremium: await this.entitlements.isPremium(viewer.id), canMessage: false, messageWillBeRequest: false, isBlockedByMe: false, sharedGroups: [] };
    }
    const target = await this.prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, status: true, settings: true, subscription: { select: { status: true, graceEndsAt: true } } },
    });
    if (!target || target.status === 'DELETED' || target.status === 'BANNED') throw Errors.notFound('Member');
    const blocks = await this.isBlockedEitherWay(viewer.id, targetId);
    if (blocks.byThem) throw Errors.notFound('Member');

    const viewerPremium = await this.entitlements.isPremium(viewer.id);
    const visibility = (target.settings?.profileVisibility ?? 'MEMBERS') as ProfileVisibility;
    if (!viewer.isStaff) {
      if (visibility === 'HIDDEN') throw Errors.notFound('Member');
      if (visibility === 'PREMIUM' && !viewerPremium) throw Errors.premiumRequired();
    }

    const [profile, shared] = await Promise.all([
      this.profileView(targetId),
      this.prisma.group.findMany({
        where: {
          status: 'ACTIVE',
          AND: [
            { members: { some: { userId: viewer.id, status: 'ACTIVE' } } },
            { members: { some: { userId: targetId, status: 'ACTIVE' } } },
          ],
        },
        select: { id: true, name: true },
        take: 10,
      }),
    ]);
    const rule = blocks.byMe
      ? 'BLOCKED'
      : messagingRule({ whoCanMessage: (target.settings?.whoCanMessage ?? 'PREMIUM') as WhoCanMessage }, viewerPremium);
    return {
      ...profile,
      isPremium: isPremiumSub(target.subscription),
      canMessage: rule !== 'BLOCKED',
      messageWillBeRequest: rule === 'REQUEST',
      isBlockedByMe: blocks.byMe,
      sharedGroups: shared,
    };
  }

  /** Discover member — khusus Premium. */
  async discover(viewer: AuthUser, q: DiscoverQuery): Promise<Paged<DiscoverMemberView>> {
    await this.entitlements.assertPremium(viewer.id);
    const where: Prisma.UserWhereInput = {
      id: { not: viewer.id },
      status: 'ACTIVE',
      deletedAt: null,
      ...STAFF_ROLE_FILTER,
      settings: { is: { showInDiscover: true, profileVisibility: { not: 'HIDDEN' } } },
      blocksMade: { none: { blockedId: viewer.id } },
      blocksReceived: { none: { blockerId: viewer.id } },
      profile: {
        is: {
          ...(q.city ? { city: { contains: q.city, mode: 'insensitive' } } : {}),
          ...(q.q
            ? {
                OR: [
                  { displayName: { contains: q.q, mode: 'insensitive' } },
                  { occupation: { contains: q.q, mode: 'insensitive' } },
                  { bio: { contains: q.q, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
      },
      ...(q.interestId ? { interests: { some: { interestId: q.interestId } } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          ...userSummarySelect,
          profile: { select: { ...userSummarySelect.profile.select, occupation: true, bio: true, statusTags: true } },
          interests: { select: { interest: { select: { name: true } } }, take: 5 },
        },
        orderBy: [{ lastLoginAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
        ...pageArgs(q),
      }),
      this.prisma.user.count({ where }),
    ]);
    return paged(
      rows.map((u) => ({
        ...toUserSummary(u),
        occupation: u.profile?.occupation ?? null,
        bio: u.profile?.bio ?? null,
        statusTags: u.profile?.statusTags ?? [],
        interests: u.interests.map((i) => i.interest.name),
      })),
      total,
      q,
    );
  }
}
