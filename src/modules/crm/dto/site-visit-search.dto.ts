import { IsUUID, IsEnum, IsOptional, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { SiteVisitStatus } from '../enums/site-visit-status.enum';

export class SiteVisitSearchDto {
    @ApiPropertyOptional({ description: 'Filter by Lead ID' })
    @IsUUID()
    @IsOptional()
    leadId?: string;

    @ApiPropertyOptional({ description: 'Filter by Assigned Agent User ID' })
    @IsUUID()
    @IsOptional()
    assignedUserId?: string;

    @ApiPropertyOptional({ enum: SiteVisitStatus, description: 'Filter by status' })
    @IsEnum(SiteVisitStatus)
    @IsOptional()
    status?: SiteVisitStatus;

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
