/** One page of a long list; mirrors apps/api/src/common/pagination/page.ts. */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
