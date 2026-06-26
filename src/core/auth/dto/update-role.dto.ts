import { IsOptional, IsString, IsBoolean, Length } from 'class-validator';

export class UpdateRoleDto {
    @IsString()
    @IsOptional()
    @Length(2, 100)
    name?: string;

    @IsString()
    @IsOptional()
    @Length(2, 100)
    code?: string;

    @IsString()
    @IsOptional()
    description?: string;

    @IsBoolean()
    @IsOptional()
    isSystem?: boolean;

    @IsBoolean()
    @IsOptional()
    isActive?: boolean;
}
