import { IsUUID, IsOptional, IsInt, Min, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class CustomerSearchDto {
    @ApiPropertyOptional({ description: 'Filter by Lead ID' })
    @IsUUID()
    @IsOptional()
    leadId?: string;

    @ApiPropertyOptional({ description: 'Filter by Booking ID' })
    @IsUUID()
    @IsOptional()
    bookingId?: string;

    @ApiPropertyOptional({ description: 'Filter by Email' })
    @IsString()
    @IsOptional()
    email?: string;

    @ApiPropertyOptional({ description: 'Filter by Phone' })
    @IsString()
    @IsOptional()
    phone?: string;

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
