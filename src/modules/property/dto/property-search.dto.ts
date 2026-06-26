import { IsOptional, IsString, IsEnum, IsUUID, IsInt, Min, Max, IsDateString, IsIn } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PropertyStatus } from '../enums/property-status.enum';

/**
 * DTO for filtering, paginating, and sorting Property listings.
 * Validates search parameters and query arguments before compiling the repository search query.
 */
export class PropertySearchDto {
    @ApiPropertyOptional({ description: 'Page number for pagination', example: 1, default: 1 })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @IsOptional()
    page?: number = 1;

    @ApiPropertyOptional({ description: 'Number of items per page', example: 20, default: 20 })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    @IsOptional()
    limit?: number = 20;

    @ApiPropertyOptional({ description: 'Global search against property code, unit number, or owner name', example: 'PROP-2026' })
    @IsString()
    @IsOptional()
    search?: string;

    @ApiPropertyOptional({ description: 'Filter by exact property code', example: 'PROP-2026-0001' })
    @IsString()
    @IsOptional()
    propertyCode?: string;

    @ApiPropertyOptional({ enum: PropertyStatus, description: 'Filter by property status' })
    @IsEnum(PropertyStatus)
    @IsOptional()
    status?: PropertyStatus;

    @ApiPropertyOptional({ description: 'Filter by organization identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10001' })
    @IsUUID()
    @IsOptional()
    organizationId?: string;

    @ApiPropertyOptional({ description: 'Filter by branch identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10002' })
    @IsUUID()
    @IsOptional()
    branchId?: string;

    @ApiPropertyOptional({ description: 'Filter by project identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10003' })
    @IsUUID()
    @IsOptional()
    projectId?: string;

    @ApiPropertyOptional({ description: 'Filter by CRM Unit identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10004' })
    @IsUUID()
    @IsOptional()
    unitId?: string;

    @ApiPropertyOptional({ description: 'Filter by CRM Customer owner identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10005' })
    @IsUUID()
    @IsOptional()
    ownerId?: string;

    @ApiPropertyOptional({ description: 'Filter by room / layout identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10006' })
    @IsUUID()
    @IsOptional()
    roomId?: string;

    @ApiPropertyOptional({ description: 'Filter by possession date start timestamp (ISO 8601)', example: '2026-01-01T00:00:00.000Z' })
    @IsDateString()
    @IsOptional()
    possessionDateFrom?: string;

    @ApiPropertyOptional({ description: 'Filter by possession date end timestamp (ISO 8601)', example: '2026-12-31T23:59:59.999Z' })
    @IsDateString()
    @IsOptional()
    possessionDateTo?: string;

    @ApiPropertyOptional({
        description: 'Sort results by column',
        enum: ['propertyCode', 'possessionDate', 'status', 'createdAt'],
        default: 'createdAt'
    })
    @IsString()
    @IsIn(['propertyCode', 'possessionDate', 'status', 'createdAt'])
    @IsOptional()
    sortBy?: string = 'createdAt';

    @ApiPropertyOptional({
        description: 'Sort direction (ASC/DESC)',
        enum: ['ASC', 'DESC'],
        default: 'DESC'
    })
    @IsString()
    @IsIn(['ASC', 'DESC'])
    @IsOptional()
    sortOrder?: 'ASC' | 'DESC' = 'DESC';
}
