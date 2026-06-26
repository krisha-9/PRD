import { IsOptional, IsString, IsEnum, IsUUID, IsInt, IsNumber, Min, Max, IsDateString, IsIn, MaxLength } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { WorkOrderStatus } from '../../finance/enums/work-order-status.enum';

/**
 * DTO for filtering, paginating, and sorting Contractor Work Orders.
 * Connects search parameters to database queries, supporting dashboard metrics and cost limits.
 */
export class WorkOrderSearchDto {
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

    @ApiPropertyOptional({ description: 'Filter by project ID', example: 'c3b9a8f2-8c1d-44a6-9812-9c3f0b2f567a' })
    @IsUUID()
    @IsOptional()
    projectId?: string;

    @ApiPropertyOptional({ description: 'Filter by vendor ID', example: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' })
    @IsUUID()
    @IsOptional()
    vendorId?: string;

    @ApiPropertyOptional({ description: 'Filter by contract ID', example: 'e3c2b1a8-8c1d-4c9b-980b-22fae0c2f7b8' })
    @IsUUID()
    @IsOptional()
    contractId?: string;

    @ApiPropertyOptional({ description: 'Filter by construction milestone ID', example: 'f3a9b8c2-4c1d-44a6-9812-9c3f0b2f567a' })
    @IsUUID()
    @IsOptional()
    milestoneId?: string;

    @ApiPropertyOptional({ enum: WorkOrderStatus, description: 'Filter by work order execution status' })
    @IsEnum(WorkOrderStatus)
    @IsOptional()
    status?: WorkOrderStatus;

    @ApiPropertyOptional({ description: 'Filter by exact or matching work order number substring', example: 'WO-2026-000123' })
    @IsString()
    @MaxLength(100)
    @IsOptional()
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    workOrderNumber?: string;

    @ApiPropertyOptional({ description: 'Filter by author user ID', example: 'd5c2b3a8-4c12-4c9b-980b-22fae0c2f7b8' })
    @IsUUID()
    @IsOptional()
    createdBy?: string;

    @ApiPropertyOptional({ description: 'Filter by approver user ID', example: 'a4b2c3d8-4c12-4c9b-980b-22fae0c2f7b8' })
    @IsUUID()
    @IsOptional()
    approvedBy?: string;

    @ApiPropertyOptional({ description: 'Filter by execution start date range (From)', example: '2026-07-01T00:00:00.000Z' })
    @IsDateString()
    @IsOptional()
    startDateFrom?: string;

    @ApiPropertyOptional({ description: 'Filter by execution start date range (To)', example: '2026-07-31T23:59:59.999Z' })
    @IsDateString()
    @IsOptional()
    startDateTo?: string;

    @ApiPropertyOptional({ description: 'Filter by execution end date range (From)', example: '2026-09-01T00:00:00.000Z' })
    @IsDateString()
    @IsOptional()
    endDateFrom?: string;

    @ApiPropertyOptional({ description: 'Filter by execution end date range (To)', example: '2026-09-30T23:59:59.999Z' })
    @IsDateString()
    @IsOptional()
    endDateTo?: string;

    @ApiPropertyOptional({ description: 'Minimum estimated cost boundary', example: 10000.00 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @IsOptional()
    minEstimatedCost?: number;

    @ApiPropertyOptional({ description: 'Maximum estimated cost boundary', example: 500000.00 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @IsOptional()
    maxEstimatedCost?: number;

    @ApiPropertyOptional({ description: 'Text search matching number, scope or vendor name', example: 'REINFORCEMENT' })
    @IsString()
    @MaxLength(255)
    @IsOptional()
    @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
    search?: string;

    @ApiPropertyOptional({
        description: 'Sort results by column',
        enum: ['createdAt', 'updatedAt', 'workOrderNumber', 'estimatedCost', 'startDate', 'endDate', 'approvedAt'],
        default: 'createdAt'
    })
    @IsString()
    @IsIn(['createdAt', 'updatedAt', 'workOrderNumber', 'estimatedCost', 'startDate', 'endDate', 'approvedAt'])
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
