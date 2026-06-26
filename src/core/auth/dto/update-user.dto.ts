import { IsEmail, IsOptional, IsString, IsEnum, Length } from 'class-validator';
import { UserStatus } from '../enums/user-status.enum';
import { UserType } from '../enums/user-type.enum';

export class UpdateUserDto {
    @IsEmail()
    @IsOptional()
    email?: string;

    @IsString()
    @IsOptional()
    @Length(8, 100)
    password?: string;

    @IsString()
    @IsOptional()
    firstName?: string;

    @IsString()
    @IsOptional()
    lastName?: string;

    @IsString()
    @IsOptional()
    employeeCode?: string;

    @IsString()
    @IsOptional()
    phone?: string;

    @IsEnum(UserStatus)
    @IsOptional()
    status?: UserStatus;

    @IsEnum(UserType)
    @IsOptional()
    userType?: UserType;
}
