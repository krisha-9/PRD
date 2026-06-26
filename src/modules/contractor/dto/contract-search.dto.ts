import { IsOptional, IsString, IsEnum, IsUUID, IsInt, Min, Max, IsDateString, IsIn, MaxLength } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { ContractStatus } from '../../finance/enums/contract-status.enum';

/**
 * DTO for filtering, paginating, and sorting Contractor Contracts.
 * Validates search parameters and query arguments before compiling the repository query.
 */
export class ContractSearchDto {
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

    @ApiPropertyOptional({ description: 'Filter by exact vendor ID reference', example: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d' })
    @IsUUID()
    @IsOptional()
    vendorId?: string;

    @ApiPropertyOptional({ description: 'Filter by exact project ID reference', example: 'c3b9a8f2-8c1d-44a6-9812-9c3f0b2f567a' })
    @IsUUID()
    @IsOptional()
    projectId?: string;

    @ApiPropertyOptional({ enum: ContractStatus, description: 'Filter by contract status' })
    @IsEnum(ContractStatus)
    @IsOptional()
    status?: ContractStatus;

    @ApiPropertyOptional({ description: 'Filter by exact or matching contract number substring', example: 'VEN-2026-000001' })
    @IsString()
    @MaxLength(100)
    @IsOptional()
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    contractNumber?: string;

    @ApiPropertyOptional({ description: 'Filter by exact contract version number', example: 1 })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @IsOptional()
    contractVersion?: number;

    @ApiPropertyOptional({ description: 'Filter by author user ID reference', example: 'd5c2b3a8-4c12-4c9b-980b-22fae0c2f7b8' })
    @IsUUID()
    @IsOptional()
    createdBy?: string;

    @ApiPropertyOptional({ description: 'Filter by creation start timestamp (ISO 8601)', example: '2026-01-01T00:00:00.000Z' })
    @IsDateString()
    @IsOptional()
    createdFrom?: string;

    @ApiPropertyOptional({ description: 'Filter by creation end timestamp (ISO 8601)', example: '2026-12-31T23:59:59.999Z' })
    @IsDateString()
    @IsOptional()
    createdTo?: string;

    @ApiPropertyOptional({ description: 'Filter by general text (case-insensitive upper matches)', example: 'BUILDCORP' })
    @IsString()
    @MaxLength(255)
    @IsOptional()
    @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
    search?: string;

    @ApiPropertyOptional({
        description: 'Sort results by column',
        enum: ['createdAt', 'updatedAt', 'contractNumber', 'contractValue', 'startDate', 'endDate'],
        default: 'createdAt'
    })
    @IsString()
    @IsIn(['createdAt', 'updatedAt', 'contractNumber', 'contractValue', 'startDate', 'endDate'])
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
