import { IsOptional, IsString, IsEnum, IsUUID, IsInt, Min, Max, IsDateString, IsIn } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { LeaseStatus } from '../enums/lease-status.enum';

/**
 * DTO for filtering, paginating, and sorting Lease listings.
 * Validates search parameters and query arguments before compiling the repository search query.
 */
export class LeaseSearchDto {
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

    @ApiPropertyOptional({ description: 'Global search against lease number, property code, or resident name', example: 'LEASE-2026' })
    @IsString()
    @IsOptional()
    search?: string;

    @ApiPropertyOptional({ description: 'Filter by exact lease number', example: 'LEASE-2026-0001' })
    @IsString()
    @IsOptional()
    leaseNumber?: string;

    @ApiPropertyOptional({ enum: LeaseStatus, description: 'Filter by lease status' })
    @IsEnum(LeaseStatus)
    @IsOptional()
    status?: LeaseStatus;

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

    @ApiPropertyOptional({ description: 'Filter by property identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10004' })
    @IsUUID()
    @IsOptional()
    propertyId?: string;

    @ApiPropertyOptional({ description: 'Filter by tenant Resident identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10005' })
    @IsUUID()
    @IsOptional()
    residentId?: string;

    @ApiPropertyOptional({ description: 'Filter by start date from timestamp (ISO 8601)', example: '2026-01-01T00:00:00.000Z' })
    @IsDateString()
    @IsOptional()
    startDateFrom?: string;

    @ApiPropertyOptional({ description: 'Filter by start date to timestamp (ISO 8601)', example: '2026-12-31T23:59:59.999Z' })
    @IsDateString()
    @IsOptional()
    startDateTo?: string;

    @ApiPropertyOptional({ description: 'Filter by end date from timestamp (ISO 8601)', example: '2027-01-01T00:00:00.000Z' })
    @IsDateString()
    @IsOptional()
    endDateFrom?: string;

    @ApiPropertyOptional({ description: 'Filter by end date to timestamp (ISO 8601)', example: '2027-12-31T23:59:59.999Z' })
    @IsDateString()
    @IsOptional()
    endDateTo?: string;

    @ApiPropertyOptional({
        description: 'Sort results by column',
        enum: ['startDate', 'endDate', 'rentAmount', 'createdAt'],
        default: 'createdAt'
    })
    @IsString()
    @IsIn(['startDate', 'endDate', 'rentAmount', 'createdAt'])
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
