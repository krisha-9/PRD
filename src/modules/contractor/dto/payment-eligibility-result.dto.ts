import { VendorStatus } from '../../finance/enums/vendor-status.enum';
import { ContractStatus } from '../../finance/enums/contract-status.enum';
import { InspectionStatus } from '../../finance/enums/inspection-status.enum';
import { WorkOrderStatus } from '../../finance/enums/work-order-status.enum';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsArray, IsEnum, IsString, IsOptional } from 'class-validator';

/**
 * Data Transfer Object representing the outcome of payment eligibility checks.
 * Consolidates status snapshots and details any missing/expired compliance documentation.
 */
export class PaymentEligibilityResultDto {
    @ApiProperty({ description: 'Indicates if all validation gates passed, allowing payment to be released' })
    @IsBoolean()
    eligible!: boolean;

    @ApiProperty({ description: 'Detailed failure log reasons if the payment validation fails', type: [String] })
    @IsArray()
    @IsString({ each: true })
    reasons!: string[];

    @ApiProperty({ enum: VendorStatus, description: 'Current validation status of the Vendor' })
    @IsEnum(VendorStatus)
    vendorStatus!: VendorStatus;

    @ApiProperty({ enum: ContractStatus, description: 'Current status of the associated Contract' })
    @IsEnum(ContractStatus)
    contractStatus!: ContractStatus;

    @ApiPropertyOptional({ enum: InspectionStatus, description: 'Outcome of the latest recorded quality inspection, or null if none recorded' })
    @IsEnum(InspectionStatus)
    @IsOptional()
    inspectionStatus!: InspectionStatus | null;

    @ApiProperty({ enum: WorkOrderStatus, description: 'Current status of the Work Order' })
    @IsEnum(WorkOrderStatus)
    workOrderStatus!: WorkOrderStatus;

    @ApiProperty({ description: 'List of required compliance document types that are completely missing', type: [String] })
    @IsArray()
    @IsString({ each: true })
    missingComplianceDocuments!: string[];

    @ApiProperty({ description: 'List of compliance document types that have expired', type: [String] })
    @IsArray()
    @IsString({ each: true })
    expiredComplianceDocuments!: string[];
}
