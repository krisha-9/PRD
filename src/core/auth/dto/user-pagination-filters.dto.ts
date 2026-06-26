import { IsOptional, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Pagination parameters using offset-based pagination (page/limit).
 *
 * NOTE ON FUTURE MIGRATION TO CURSOR/KEYSET PAGINATION:
 * Currently, offset-based pagination is utilized for simple and uniform page navigation.
 * However, as user database size scales, querying with high offset values (e.g. OFFSET 50000)
 * will cause performance degradation because PostgreSQL has to read and discard all rows up to that offset.
 *
 * Future Migration Plan:
 * 1. Keyset/Cursor-based pagination will be introduced, replacing `page` with a `cursor` parameter (e.g., the ID or creation timestamp of the last record in the current page).
 * 2. Queries will transition from offset to a seek condition (e.g. `WHERE user.id > :cursor LIMIT :limit`), which executes in constant time using primary/composite indexes.
 * 3. API responses will return a `nextCursor` to allow the client to request the next set of records.
 */
export class UserPaginationFilters {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page?: number = 1;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    limit?: number = 10;
}
