import { IsNotEmpty, IsOptional, IsString, IsBoolean, Length } from 'class-validator';

export class CreateRoleDto {
    @IsString()
    @IsNotEmpty()
    @Length(2, 100)
    name!: string;

    @IsString()
    @IsNotEmpty()
    @Length(2, 100)
    code!: string;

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
