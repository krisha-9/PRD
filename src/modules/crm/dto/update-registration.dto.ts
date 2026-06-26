import { PartialType } from '@nestjs/swagger';
import { CreateRegistrationDto } from './create-registration.dto';
import { IsEnum, IsOptional, IsString, IsDateString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { RegistrationStatus } from '../enums/registration-status.enum';

export class UpdateRegistrationDto extends PartialType(CreateRegistrationDto) {
    @ApiPropertyOptional({ enum: RegistrationStatus, description: 'Registration Status' })
    @IsEnum(RegistrationStatus)
    @IsOptional()
    status?: RegistrationStatus;

    @ApiPropertyOptional({ description: 'Official Registration Document Number' })
    @IsString()
    @IsOptional()
    registrationNumber?: string;

    @ApiPropertyOptional({ description: 'Completion Date of Registration' })
    @IsDateString()
    @IsOptional()
    completedDate?: string;
}
