import { IsUUID, IsEnum, IsOptional, IsString, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { RegistrationStatus } from '../enums/registration-status.enum';

export class RegistrationSearchDto {
    @ApiPropertyOptional({ description: 'Filter by Customer ID' })
    @IsUUID()
    @IsOptional()
    customerId?: string;

    @ApiPropertyOptional({ description: 'Filter by Booking ID' })
    @IsUUID()
    @IsOptional()
    bookingId?: string;

    @ApiPropertyOptional({ enum: RegistrationStatus, description: 'Filter by Registration Status' })
    @IsEnum(RegistrationStatus)
    @IsOptional()
    status?: RegistrationStatus;

    @ApiPropertyOptional({ description: 'Filter by Registration Number' })
    @IsString()
    @IsOptional()
    registrationNumber?: string;

    @ApiPropertyOptional({ description: 'Page number for pagination', default: 1 })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @IsOptional()
    page?: number = 1;

    @ApiPropertyOptional({ description: 'Items per page limit', default: 10 })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @IsOptional()
    limit?: number = 10;
}
