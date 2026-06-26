import { IsOptional, IsString, IsEnum, IsUUID, IsInt, IsNumber, Min, Max, IsDateString, IsIn, MaxLength } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { InspectionStatus } from '../../finance/enums/inspection-status.enum';

/**
 * DTO for filtering, paginating, and sorting Quality Inspections.
 */
export class InspectionSearchDto {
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

    @ApiPropertyOptional({ description: 'Filter by work order ID', example: 'c3b9a8f2-8c1d-44a6-9812-9c3f0b2f567a' })
    @IsUUID()
    @IsOptional()
    workOrderId?: string;

    @ApiPropertyOptional({ description: 'Filter by inspector user ID', example: 'd5c2b3a8-4c12-4c9b-980b-22fae0c2f7b8' })
    @IsUUID()
    @IsOptional()
    inspectorId?: string;

    @ApiPropertyOptional({ enum: InspectionStatus, description: 'Filter by inspection status' })
    @IsEnum(InspectionStatus)
    @IsOptional()
    status?: InspectionStatus;

    @ApiPropertyOptional({ description: 'Minimum score filter', example: 70 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    @IsOptional()
    minimumScore?: number;

    @ApiPropertyOptional({ description: 'Maximum score filter', example: 100 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    @IsOptional()
    maximumScore?: number;

    @ApiPropertyOptional({ description: 'Filter by inspection date (From)', example: '2026-07-01T00:00:00.000Z' })
    @IsDateString()
    @IsOptional()
    inspectionDateFrom?: string;

    @ApiPropertyOptional({ description: 'Filter by inspection date (To)', example: '2026-07-31T23:59:59.999Z' })
    @IsDateString()
    @IsOptional()
    inspectionDateTo?: string;

    @ApiPropertyOptional({ description: 'Text search matching remarks', example: 'cracks' })
    @IsString()
    @MaxLength(255)
    @IsOptional()
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    search?: string;

    @ApiPropertyOptional({
        description: 'Sort results by column',
        enum: ['inspectionDate', 'score', 'status', 'createdAt'],
        default: 'inspectionDate'
    })
    @IsString()
    @IsIn(['inspectionDate', 'score', 'status', 'createdAt'])
    @IsOptional()
    sortBy?: string = 'inspectionDate';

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
