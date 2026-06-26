import { IsUUID, IsEnum, IsOptional, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PossessionStatus } from '../enums/possession-status.enum';

export class PossessionSearchDto {
    @ApiPropertyOptional({ description: 'Filter by Customer ID' })
    @IsUUID()
    @IsOptional()
    customerId?: string;

    @ApiPropertyOptional({ description: 'Filter by Booking ID' })
    @IsUUID()
    @IsOptional()
    bookingId?: string;

    @ApiPropertyOptional({ enum: PossessionStatus, description: 'Filter by Possession Status' })
    @IsEnum(PossessionStatus)
    @IsOptional()
    status?: PossessionStatus;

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
