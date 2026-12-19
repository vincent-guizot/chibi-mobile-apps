import type { PageMeta, Paged } from '../../contracts';

export function pageArgs(q: { page: number; limit: number }): { skip: number; take: number } {
  return { skip: (q.page - 1) * q.limit, take: q.limit };
}

export function paged<T>(items: T[], total: number, q: { page: number; limit: number }): Paged<T> {
  const meta: PageMeta = {
    page: q.page,
    limit: q.limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / q.limit)),
  };
  return { items, meta };
}
