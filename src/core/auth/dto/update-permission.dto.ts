import { IsOptional, IsString, IsEnum, IsBoolean, Length } from 'class-validator';
import { PermissionAction } from '../enums/permission-action.enum';

export class UpdatePermissionDto {
    @IsString()
    @IsOptional()
    @Length(2, 100)
    resource?: string;

    @IsEnum(PermissionAction)
    @IsOptional()
    action?: PermissionAction;

    @IsString()
    @IsOptional()
    description?: string;

    @IsBoolean()
    @IsOptional()
    isActive?: boolean;
}
