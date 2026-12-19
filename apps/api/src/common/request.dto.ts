import { Transform, Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export function Trim() {
  return Transform(({ value }: { value: unknown; }) => (typeof value === 'string' ? value.trim() : value));
}

export class PageQuery {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000000)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 20;
}

export function pageResult<T>(items: T[], total: number, query: PageQuery) {
  return { items, total, page: query.page, limit: query.limit };
}
