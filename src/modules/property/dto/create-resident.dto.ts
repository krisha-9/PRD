import { IsNotEmpty, IsOptional, IsEnum, IsUUID, IsNumber, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ResidentStatus } from '../enums/resident-status.enum';
import { ResidentType } from '../enums/resident-type.enum';

/**
 * DTO for onboarding a Resident (owner or tenant).
 * Validates links to organization, branch, property, and optional CRM customer profiles.
 */
export class CreateResidentDto {
    @ApiProperty({ description: 'Organization identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10001' })
    @IsUUID()
    @IsNotEmpty()
    organizationId!: string;

    @ApiProperty({ description: 'Branch identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10002' })
    @IsUUID()
    @IsNotEmpty()
    branchId!: string;

    @ApiProperty({ description: 'Project identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10003' })
    @IsUUID()
    @IsNotEmpty()
    projectId!: string;

    @ApiProperty({ description: 'Occupied Property identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10004' })
    @IsUUID()
    @IsNotEmpty()
    propertyId!: string;

    @ApiPropertyOptional({ description: 'CRM Customer profile identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10005' })
    @IsUUID()
    @IsOptional()
    customerId?: string;

    @ApiProperty({ enum: ResidentType, description: 'Type of occupancy relationship', default: ResidentType.TENANT_RESIDENT })
    @IsEnum(ResidentType)
    @IsNotEmpty()
    residentType!: ResidentType;

    @ApiPropertyOptional({ enum: ResidentStatus, description: 'Current resident status', default: ResidentStatus.ACTIVE })
    @IsEnum(ResidentStatus)
    @IsOptional()
    status?: ResidentStatus;

    @ApiPropertyOptional({ description: 'Initial digital wallet balance', example: 100.00, default: 0.00 })
    @IsNumber()
    @Min(0)
    @IsOptional()
    digitalWalletBalance?: number;
}
