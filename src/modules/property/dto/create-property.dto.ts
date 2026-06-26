import { IsString, IsNotEmpty, IsOptional, IsEnum, IsUUID, IsDateString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PropertyStatus } from '../enums/property-status.enum';

/**
 * DTO for registering a Property record post-handover.
 * Validates property identifiers, unit associations, and tenancy links.
 */
export class CreatePropertyDto {
    @ApiProperty({ description: 'Unique identifier code for the property', example: 'PROP-2026-0001' })
    @IsString()
    @MinLength(2)
    @MaxLength(100)
    @IsNotEmpty()
    propertyCode!: string;

    @ApiPropertyOptional({ description: 'Date of possession handover to owner', example: '2026-06-26T22:00:00.000Z' })
    @IsDateString()
    @IsOptional()
    possessionDate?: string;

    @ApiPropertyOptional({ enum: PropertyStatus, description: 'Property status', default: PropertyStatus.VACANT })
    @IsEnum(PropertyStatus)
    @IsOptional()
    status?: PropertyStatus;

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

    @ApiProperty({ description: 'CRM Unit identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10004' })
    @IsUUID()
    @IsNotEmpty()
    unitId!: string;

    @ApiPropertyOptional({ description: 'CRM Customer owner identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10005' })
    @IsUUID()
    @IsOptional()
    ownerId?: string;

    @ApiPropertyOptional({ description: 'Room / layout unit identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10006' })
    @IsUUID()
    @IsOptional()
    roomId?: string;
}
