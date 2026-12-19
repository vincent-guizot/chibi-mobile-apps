import { registrationState } from './events.presenter';
import { messagingRule } from '../profiles/profiles.service';
import { ageFrom, birthDateRange, maskAccount, periodYYMM, slugify } from '../../common/utils';

const H = 60 * 60 * 1000;
const now = new Date('2026-10-18T03:00:00Z');
const base = {
  status: 'PUBLISHED',
  startsAt: new Date(now.getTime() + 72 * H),
  endsAt: new Date(now.getTime() + 75 * H),
  capacity: 10 as number | null,
  isPremiumOnly: false,
  premiumEarlyAccessAt: null as Date | null,
  publicRegistrationAt: null as Date | null,
  registrationClosesAt: null as Date | null,
};

describe('registrationState', () => {
  it('OPEN saat kuota masih ada', () => {
    expect(registrationState(base, 3, false, now)).toBe('OPEN');
  });

  it('FULL_WAITLIST saat kuota penuh, tanpa batas kalau capacity null', () => {
    expect(registrationState(base, 10, false, now)).toBe('FULL_WAITLIST');
    expect(registrationState({ ...base, capacity: null }, 999, false, now)).toBe('OPEN');
  });

  it('PREMIUM_ONLY untuk member gratis di event khusus Premium', () => {
    expect(registrationState({ ...base, isPremiumOnly: true }, 0, false, now)).toBe('PREMIUM_ONLY');
    expect(registrationState({ ...base, isPremiumOnly: true }, 0, true, now)).toBe('OPEN');
  });

  it('early access: Premium boleh daftar lebih dulu, member gratis menunggu', () => {
    const e = { ...base, premiumEarlyAccessAt: new Date(now.getTime() - H), publicRegistrationAt: new Date(now.getTime() + 24 * H) };
    expect(registrationState(e, 0, true, now)).toBe('PREMIUM_EARLY_ACCESS');
    expect(registrationState(e, 0, false, now)).toBe('NOT_YET_OPEN');
  });

  it('CLOSED setelah batas registrasi / sudah mulai; PAST setelah selesai; CANCELLED', () => {
    expect(registrationState({ ...base, registrationClosesAt: new Date(now.getTime() - H) }, 0, true, now)).toBe('CLOSED');
    expect(registrationState({ ...base, startsAt: new Date(now.getTime() - H) }, 0, true, now)).toBe('CLOSED');
    expect(registrationState({ ...base, startsAt: new Date(now.getTime() - 5 * H), endsAt: new Date(now.getTime() - H) }, 0, true, now)).toBe('PAST');
    expect(registrationState({ ...base, status: 'CANCELLED' }, 0, true, now)).toBe('CANCELLED');
  });
});

describe('messagingRule', () => {
  it('EVERYONE → langsung untuk siapa pun', () => {
    expect(messagingRule({ whoCanMessage: 'EVERYONE' }, false)).toBe('DIRECT');
  });
  it('PREMIUM → Premium langsung, member gratis lewat permintaan pesan', () => {
    expect(messagingRule({ whoCanMessage: 'PREMIUM' }, true)).toBe('DIRECT');
    expect(messagingRule({ whoCanMessage: 'PREMIUM' }, false)).toBe('REQUEST');
  });
  it('NOBODY → tertutup', () => {
    expect(messagingRule({ whoCanMessage: 'NOBODY' }, true)).toBe('BLOCKED');
  });
});

describe('utils', () => {
  it('ageFrom menghitung umur tepat di hari ulang tahun', () => {
    expect(ageFrom(new Date('1996-10-18'), now)).toBe(30);
    expect(ageFrom(new Date('1996-10-19'), now)).toBe(29);
  });
  it('birthDateRange konsisten dengan ageFrom', () => {
    const r = birthDateRange(25, 30, now);
    expect(ageFrom(r.lte!, now)).toBe(25);
    expect(ageFrom(new Date(r.gt!.getTime() + 24 * H), now)).toBe(30);
  });
  it('periodYYMM memakai zona WIB', () => {
    expect(periodYYMM(new Date('2026-10-31T18:00:00Z'))).toBe('2611');
  });
  it('maskAccount & slugify', () => {
    expect(maskAccount('1234567890')).toBe('****7890');
    expect(slugify('Chinatown Heritage Walk & Culinary!')).toBe('chinatown-heritage-walk-culinary');
  });
});
