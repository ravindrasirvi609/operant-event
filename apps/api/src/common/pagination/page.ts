import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export const PAGE_SIZE = 50;

/** `?page=` of a long list, counted from 1. */
export class PageQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000)
  page: number = 1;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export function pageWindow({ page }: PageQueryDto) {
  return { skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE };
}
