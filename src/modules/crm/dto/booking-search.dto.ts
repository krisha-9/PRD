import { IsUUID, IsEnum, IsOptional, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { BookingStatus } from '../enums/booking-status.enum';

export class BookingSearchDto {
    @ApiPropertyOptional({ description: 'Filter by Lead ID' })
    @IsUUID()
    @IsOptional()
    leadId?: string;

    @ApiPropertyOptional({ enum: BookingStatus, description: 'Filter by booking status' })
    @IsEnum(BookingStatus)
    @IsOptional()
    bookingStatus?: BookingStatus;

    @ApiPropertyOptional({ description: 'Filter by Project ID' })
    @IsUUID()
    @IsOptional()
    projectId?: string;

    @ApiPropertyOptional({ description: 'Filter by Unit ID' })
    @IsUUID()
    @IsOptional()
    unitId?: string;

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
