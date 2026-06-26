import { IsOptional, IsString, IsInt, IsNumber, Min, Max, IsUUID, IsIn, MaxLength } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * DTO for filtering, paginating, and sorting Contractor Performance records.
 */
export class ContractorPerformanceSearchDto {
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

    @ApiPropertyOptional({ description: 'Filter by vendor ID', example: 'c3b9a8f2-8c1d-44a6-9812-9c3f0b2f567a' })
    @IsUUID()
    @IsOptional()
    vendorId?: string;

    @ApiPropertyOptional({ description: 'Minimum overall rating filter (0.00 to 5.00)', example: 3.5 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(5)
    @IsOptional()
    minimumOverallRating?: number;

    @ApiPropertyOptional({ description: 'Maximum overall rating filter (0.00 to 5.00)', example: 5.0 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(5)
    @IsOptional()
    maximumOverallRating?: number;

    @ApiPropertyOptional({ description: 'Minimum risk score filter (0.00 to 100.00)', example: 0 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    @IsOptional()
    minimumRiskScore?: number;

    @ApiPropertyOptional({ description: 'Maximum risk score filter (0.00 to 100.00)', example: 50.0 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    @IsOptional()
    maximumRiskScore?: number;

    @ApiPropertyOptional({ description: 'Minimum quality score filter (0.00 to 100.00)', example: 80.0 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    @IsOptional()
    minimumQualityScore?: number;

    @ApiPropertyOptional({ description: 'Minimum timeliness score filter (0.00 to 100.00)', example: 80.0 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    @IsOptional()
    minimumTimelinessScore?: number;

    @ApiPropertyOptional({ description: 'Minimum completed projects count filter', example: 5 })
    @Type(() => Number)
    @IsInt()
    @Min(0)
    @IsOptional()
    minimumProjectsCompleted?: number;

    @ApiPropertyOptional({ description: 'Text search matching vendor name or vendor code', example: 'VEN-2026' })
    @IsString()
    @MaxLength(255)
    @IsOptional()
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    search?: string;

    @ApiPropertyOptional({
        description: 'Sort results by column',
        enum: ['overallRating', 'vendorRiskScore', 'qualityScore', 'timelinessScore', 'projectsCompleted', 'updatedAt'],
        default: 'overallRating'
    })
    @IsString()
    @IsIn(['overallRating', 'vendorRiskScore', 'qualityScore', 'timelinessScore', 'projectsCompleted', 'updatedAt'])
    @IsOptional()
    sortBy?: string = 'overallRating';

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
