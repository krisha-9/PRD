import { IsOptional, IsString, IsInt, IsNumber, Min, Max, IsBoolean, IsIn, MaxLength } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * DTO for filtering, paginating, and sorting Approval Rules.
 */
export class ApprovalRuleSearchDto {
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

    @ApiPropertyOptional({ description: 'Filter by department', example: 'FINANCE' })
    @IsString()
    @IsOptional()
    department?: string;

    @ApiPropertyOptional({ description: 'Filter by vendor category', example: 'CIVIL' })
    @IsString()
    @IsOptional()
    vendorCategory?: string;

    @ApiPropertyOptional({ description: 'Filter by project type', example: 'RESIDENTIAL' })
    @IsString()
    @IsOptional()
    projectType?: string;

    @ApiPropertyOptional({ description: 'Filter by approver role code', example: 'FINANCE_DIRECTOR' })
    @IsString()
    @IsOptional()
    approverRole?: string;

    @ApiPropertyOptional({ description: 'Filter by emergency flag' })
    @IsBoolean()
    @IsOptional()
    @Type(() => Boolean)
    emergencyFlag?: boolean;

    @ApiPropertyOptional({ description: 'Filter by minimum amount boundary', example: 1000 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @IsOptional()
    minimumAmount?: number;

    @ApiPropertyOptional({ description: 'Filter by maximum amount boundary', example: 500000 })
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @IsOptional()
    maximumAmount?: number;

    @ApiPropertyOptional({ description: 'Text search matching department, category, type or role', example: 'DIRECTOR' })
    @IsString()
    @MaxLength(255)
    @IsOptional()
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    search?: string;

    @ApiPropertyOptional({
        description: 'Sort results by column',
        enum: ['createdAt', 'updatedAt', 'minAmount', 'maxAmount'],
        default: 'createdAt'
    })
    @IsString()
    @IsIn(['createdAt', 'updatedAt', 'minAmount', 'maxAmount'])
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
