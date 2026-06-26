import { IsUUID, IsEnum, IsOptional, IsString, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { ReservationStatus } from '../enums/reservation-status.enum';

export class ReservationSearchDto {
    @ApiPropertyOptional({ description: 'Filter by Unit ID' })
    @IsUUID()
    @IsOptional()
    unitId?: string;

    @ApiPropertyOptional({ description: 'Filter by Lead ID' })
    @IsUUID()
    @IsOptional()
    leadId?: string;

    @ApiPropertyOptional({ enum: ReservationStatus, description: 'Filter by Reservation Status' })
    @IsEnum(ReservationStatus)
    @IsOptional()
    status?: ReservationStatus;

    @ApiPropertyOptional({ description: 'Filter by Reservation Number' })
    @IsString()
    @IsOptional()
    reservationNumber?: string;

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
