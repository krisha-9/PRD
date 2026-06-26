import { IsNotEmpty, IsOptional, IsString, IsEnum, IsBoolean, Length } from 'class-validator';
import { PermissionAction } from '../enums/permission-action.enum';

export class CreatePermissionDto {
    @IsString()
    @IsNotEmpty()
    @Length(2, 100)
    resource!: string;

    @IsEnum(PermissionAction)
    @IsNotEmpty()
    action!: PermissionAction;

    @IsString()
    @IsOptional()
    description?: string;

    @IsBoolean()
    @IsOptional()
    isActive?: boolean;
}
