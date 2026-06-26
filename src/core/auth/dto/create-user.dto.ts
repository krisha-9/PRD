import { IsEmail, IsNotEmpty, IsOptional, IsString, IsEnum, Length } from 'class-validator';
import { UserStatus } from '../enums/user-status.enum';
import { UserType } from '../enums/user-type.enum';

export class CreateUserDto {
    @IsEmail()
    @IsNotEmpty()
    email!: string;

    @IsString()
    @IsNotEmpty()
    @Length(8, 100)
    password!: string;

    @IsString()
    @IsNotEmpty()
    firstName!: string;

    @IsString()
    @IsOptional()
    lastName?: string;

    @IsString()
    @IsOptional()
    employeeCode?: string;

    @IsString()
    @IsNotEmpty()
    phone!: string;

    @IsEnum(UserStatus)
    @IsOptional()
    status?: UserStatus;

    @IsEnum(UserType)
    @IsNotEmpty()
    userType!: UserType;
}
