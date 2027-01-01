/** One page of a long list; mirrors apps/api/src/common/pagination/page.ts. */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Pages a list the API returns whole. A page past the end shows the last one. */
export function paginate<T>(items: T[], page: number, pageSize = 50): Page<T> {
  const current = Math.min(Math.max(1, page), Math.max(1, Math.ceil(items.length / pageSize)));
  return { items: items.slice((current - 1) * pageSize, current * pageSize), total: items.length, page: current, pageSize };
}
