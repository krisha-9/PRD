import { IsOptional, IsString, IsEnum, IsEmail, IsInt, IsNumber, Min, Max, IsDateString, IsIn } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { VendorStatus } from '../../finance/enums/vendor-status.enum';
import { ComplianceStatus } from '../../finance/enums/compliance-status.enum';

/**
 * DTO for filtering, paginating, and sorting Vendor listings.
 * Validates search parameters and query arguments before compiling the repository search query.
 */
export class VendorSearchDto {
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

    @ApiPropertyOptional({ description: 'Global search against code, name, PAN, GSTIN, and email', example: 'BuildCorp' })
    @IsString()
    @IsOptional()
    search?: string;

    @ApiPropertyOptional({ description: 'Filter by exact vendor code', example: 'VEN-2026-000001' })
    @IsString()
    @IsOptional()
    vendorCode?: string;

    @ApiPropertyOptional({ description: 'Filter by matching company name substring', example: 'Structures' })
    @IsString()
    @IsOptional()
    companyName?: string;

    @ApiPropertyOptional({ description: 'Filter by exact PAN card number', example: 'ABCDE1234F' })
    @IsString()
    @IsOptional()
    @Transform(({ value }) => typeof value === 'string' ? value.toUpperCase() : value)
    pan?: string;

    @ApiPropertyOptional({ description: 'Filter by exact GSTIN registration number', example: '27ABCDE1234F1Z5' })
    @IsString()
    @IsOptional()
    @Transform(({ value }) => typeof value === 'string' ? value.toUpperCase() : value)
    gstin?: string;

    @ApiPropertyOptional({ description: 'Filter by matching email address substring', example: 'vendor.com' })
    @IsString()
    @IsOptional()
    @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
    email?: string;

    @ApiPropertyOptional({ enum: VendorStatus, description: 'Filter by vendor status' })
    @IsEnum(VendorStatus)
    @IsOptional()
    vendorStatus?: VendorStatus;

    @ApiPropertyOptional({ enum: ComplianceStatus, description: 'Filter by vendor overall compliance status' })
    @IsEnum(ComplianceStatus)
    @IsOptional()
    complianceStatus?: ComplianceStatus;

    @ApiPropertyOptional({ description: 'Filter by minimum overall performance rating (0 to 5)', example: 3.5 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(5)
    @IsOptional()
    minimumRating?: number;

    @ApiPropertyOptional({ description: 'Filter by maximum overall performance rating (0 to 5)', example: 5.0 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(5)
    @IsOptional()
    maximumRating?: number;

    @ApiPropertyOptional({ description: 'Filter by minimum vendor risk score (0 to 100)', example: 10 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    @IsOptional()
    minimumRiskScore?: number;

    @ApiPropertyOptional({ description: 'Filter by maximum vendor risk score (0 to 100)', example: 80 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    @IsOptional()
    maximumRiskScore?: number;

    @ApiPropertyOptional({ description: 'Filter by creation start timestamp (ISO 8601)', example: '2026-01-01T00:00:00.000Z' })
    @IsDateString()
    @IsOptional()
    createdFrom?: string;

    @ApiPropertyOptional({ description: 'Filter by creation end timestamp (ISO 8601)', example: '2026-12-31T23:59:59.999Z' })
    @IsDateString()
    @IsOptional()
    createdTo?: string;

    @ApiPropertyOptional({
        description: 'Sort results by column',
        enum: ['companyName', 'vendorCode', 'overallRating', 'vendorRiskScore', 'createdAt'],
        default: 'createdAt'
    })
    @IsString()
    @IsIn(['companyName', 'vendorCode', 'overallRating', 'vendorRiskScore', 'createdAt'])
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
