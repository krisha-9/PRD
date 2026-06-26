import { IsUUID, IsEnum, IsOptional, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { NegotiationStatus } from '../enums/negotiation-status.enum';

export class NegotiationSearchDto {
    @ApiPropertyOptional({ description: 'Filter by Lead ID' })
    @IsUUID()
    @IsOptional()
    leadId?: string;

    @ApiPropertyOptional({ description: 'Filter by Assigned Agent User ID' })
    @IsUUID()
    @IsOptional()
    assignedUserId?: string;

    @ApiPropertyOptional({ enum: NegotiationStatus, description: 'Filter by status' })
    @IsEnum(NegotiationStatus)
    @IsOptional()
    status?: NegotiationStatus;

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
