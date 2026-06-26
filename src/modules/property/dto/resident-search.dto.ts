import { IsOptional, IsString, IsEnum, IsUUID, IsInt, Min, Max, IsIn } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { ResidentStatus } from '../enums/resident-status.enum';
import { ResidentType } from '../enums/resident-type.enum';

/**
 * DTO for filtering, paginating, and sorting Resident listings.
 * Validates search parameters and query arguments before compiling the repository search query.
 */
export class ResidentSearchDto {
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

    @ApiPropertyOptional({ description: 'Global search against resident name, email, or property code', example: 'Rahul Shah' })
    @IsString()
    @IsOptional()
    search?: string;

    @ApiPropertyOptional({ enum: ResidentStatus, description: 'Filter by resident status' })
    @IsEnum(ResidentStatus)
    @IsOptional()
    status?: ResidentStatus;

    @ApiPropertyOptional({ enum: ResidentType, description: 'Filter by resident occupancy type' })
    @IsEnum(ResidentType)
    @IsOptional()
    residentType?: ResidentType;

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

    @ApiPropertyOptional({ description: 'Filter by CRM Customer profile identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10005' })
    @IsUUID()
    @IsOptional()
    customerId?: string;

    @ApiPropertyOptional({
        description: 'Sort results by column',
        enum: ['status', 'residentType', 'createdAt'],
        default: 'createdAt'
    })
    @IsString()
    @IsIn(['status', 'residentType', 'createdAt'])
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
