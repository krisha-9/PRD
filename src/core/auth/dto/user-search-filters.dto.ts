import { IsOptional, IsString, IsEnum } from 'class-validator';
import { UserStatus } from '../enums/user-status.enum';
import { UserType } from '../enums/user-type.enum';

/**
 * Filter criteria for searching users in the system.
 * Explicitly excludes branchId since branch-level tagging is not yet implemented.
 */
export class UserSearchFilters {
    @IsOptional()
    @IsString()
    email?: string;

    @IsOptional()
    @IsString()
    firstName?: string;

    @IsOptional()
    @IsString()
    lastName?: string;

    @IsOptional()
    @IsEnum(UserStatus)
    status?: UserStatus;

    @IsOptional()
    @IsEnum(UserType)
    userType?: UserType;
}
