import { IsString, IsNotEmpty, IsOptional, IsEnum, IsUUID, IsNumber, Min, Max, IsDateString, IsInt } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LeaseStatus } from '../enums/lease-status.enum';

/**
 * DTO for registering a LeaseAgreement.
 * Validates rent amount, dates, tenant identifiers, and lease terms.
 */
export class CreateLeaseDto {
    @ApiPropertyOptional({ description: 'Optional custom lease identifier number. Auto-generated if omitted.', example: 'LEASE-2026-0001' })
    @IsString()
    @IsOptional()
    leaseNumber?: string;

    @ApiProperty({ description: 'Property identifier being leased', example: 'd3b07384-d113-4956-be7e-4020a0c10001' })
    @IsUUID()
    @IsNotEmpty()
    propertyId!: string;

    @ApiProperty({ description: 'Tenant Resident identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10002' })
    @IsUUID()
    @IsNotEmpty()
    residentId!: string;

    @ApiProperty({ description: 'Lease effective start date (ISO 8601)', example: '2026-07-01T00:00:00.000Z' })
    @IsDateString()
    @IsNotEmpty()
    startDate!: string;

    @ApiProperty({ description: 'Lease expiration end date (ISO 8601)', example: '2027-06-30T23:59:59.999Z' })
    @IsDateString()
    @IsNotEmpty()
    endDate!: string;

    @ApiProperty({ description: 'Monthly rent billing amount', example: 1500.00 })
    @IsNumber()
    @Min(0)
    @IsNotEmpty()
    rentAmount!: number;

    @ApiPropertyOptional({ description: 'Refundable security deposit amount', example: 3000.00, default: 0.00 })
    @IsNumber()
    @Min(0)
    @IsOptional()
    securityDeposit?: number;

    @ApiPropertyOptional({ description: 'Monthly billing day of month (1 to 31)', example: 1, default: 1 })
    @IsInt()
    @Min(1)
    @Max(31)
    @IsOptional()
    paymentDueDay?: number = 1;

    @ApiPropertyOptional({ enum: LeaseStatus, description: 'Lease status', default: LeaseStatus.DRAFT })
    @IsEnum(LeaseStatus)
    @IsOptional()
    status?: LeaseStatus;

    @ApiPropertyOptional({ description: 'Special lease terms or conditions text description', example: 'Rent increases by 5% upon renewal.' })
    @IsString()
    @IsOptional()
    termsConditions?: string;

    @ApiPropertyOptional({ description: 'Signed contract document URL', example: 'https://storage.provider.com/leases/signed_lease_1.pdf' })
    @IsString()
    @IsOptional()
    documentUrl?: string;

    @ApiProperty({ description: 'Organization identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10003' })
    @IsUUID()
    @IsNotEmpty()
    organizationId!: string;

    @ApiProperty({ description: 'Branch identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10004' })
    @IsUUID()
    @IsNotEmpty()
    branchId!: string;

    @ApiProperty({ description: 'Project identifier', example: 'd3b07384-d113-4956-be7e-4020a0c10005' })
    @IsUUID()
    @IsNotEmpty()
    projectId!: string;
}
