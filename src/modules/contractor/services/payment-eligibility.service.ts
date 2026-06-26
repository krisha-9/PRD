import { Injectable, NotFoundException } from '@nestjs/common';
import { VendorRepository } from '../repositories/vendor.repository';
import { ContractRepository } from '../repositories/contract.repository';
import { WorkOrderRepository } from '../repositories/work-order.repository';
import { QualityInspectionRepository } from '../repositories/quality-inspection.repository';
import { VendorComplianceRepository } from '../repositories/vendor-compliance.repository';
import { PaymentEligibilityResultDto } from '../dto/payment-eligibility-result.dto';
import { VendorStatus } from '../../finance/enums/vendor-status.enum';
import { ContractStatus } from '../../finance/enums/contract-status.enum';
import { InspectionStatus } from '../../finance/enums/inspection-status.enum';
import { WorkOrderStatus } from '../../finance/enums/work-order-status.enum';

/**
 * Enterprise Service acting as the Payment Release Validation Engine.
 * 
 * ## Payment Release Gatekeeper
 * This is a read-only service responsible for performing cross-module validation gates
 * to ensure that all quality, contractual, and regulatory compliance checks pass before
 * a contractor invoice or retention payment is released.
 *
 * ## Cross-Module Validation
 * The engine verifies integrity across:
 * - **Vendor Module**: Active vendor status and mandatory compliance documentation.
 * - **Legal/Contracts Module**: Active contract status.
 * - **Construction/Work Orders**: Approved work order status.
 * - **Quality/Inspections**: A PASSED quality inspection report on the latest run.
 *
 * ## Future ERP & Cross-Module Integrations
 * This service is designed to be queryable by downstream business domains:
 * - **Finance Module**: Validates eligibility inside `CustomerPaymentsService.releasePayment()`
 * - **Procurement Module**: Validates eligibility inside `ProcurementService.releaseVendorInvoice()`
 * - **Retention Release**: Validates eligibility inside `RetentionReleaseService.release()`
 * - **Future ERP Extensions**: Seamless hook into third-party SAP/Oracle general ledger systems.
 *
 * ## Performance Optimizations Notes
 * - **Redis Caching**: Cache computed eligibility flags with key pattern `payment_eligibility:wo_id` and TTL-based invalidation.
 * - **Materialized Compliance Views**: Query a single materialized PostgreSQL view rather than joining multiple compliance document tables.
 * - **Read Replicas**: Distribute lookup queries to read replica database nodes since the service is entirely mutation-free.
 * - **Precomputed Cache**: Listen to Vendor compliance update, contract approval, and inspection pass events to pre-populate/invalidate the eligibility cache asynchronously.
 */
@Injectable()
export class PaymentEligibilityService {
    constructor(
        private readonly vendorRepo: VendorRepository,
        private readonly contractRepo: ContractRepository,
        private readonly workOrderRepo: WorkOrderRepository,
        private readonly inspectionRepo: QualityInspectionRepository,
        private readonly complianceRepo: VendorComplianceRepository,
    ) {}

    /**
     * Determines whether the specified Work Order is eligible for payment release.
     * Evaluates Work Order, Vendor, Contract, Quality Inspection, and Compliance documents in sequence.
     */
    async isPaymentEligible(workOrderId: string): Promise<PaymentEligibilityResultDto> {
        // 1. Work Order must exist
        const workOrder = await this.workOrderRepo.findById(workOrderId);
        if (!workOrder) {
            throw new NotFoundException('Work order not found');
        }

        const result: PaymentEligibilityResultDto = {
            eligible: false,
            reasons: [],
            vendorStatus: VendorStatus.INACTIVE, // Default fallback
            contractStatus: ContractStatus.ARCHIVED, // Default fallback
            inspectionStatus: null,
            workOrderStatus: workOrder.status,
            missingComplianceDocuments: [],
            expiredComplianceDocuments: [],
        };

        // 2. Validate Vendor existence & status
        await this.validateVendor(workOrder.vendorId, result);

        // 3. Validate Contract existence & status
        await this.validateContract(workOrder.contractId, result);

        // 4. Validate Work Order status
        if (workOrder.status !== WorkOrderStatus.APPROVED && workOrder.status !== WorkOrderStatus.COMPLETED) {
            result.reasons.push('Work order is not approved');
        }

        // 5. Validate Latest Quality Inspection
        await this.validateInspection(workOrder.id, result);

        // 6. Validate Compliance Documents
        await this.validateCompliance(workOrder.vendorId, result);

        // 7. Calculate overall eligibility
        result.eligible = result.reasons.length === 0;

        return result;
    }

    /**
     * Private helper to fetch the latest quality inspection for a work order.
     */
    private async getLatestInspection(workOrderId: string) {
        return this.inspectionRepo.findLatestInspection(workOrderId);
    }

    /**
     * Private helper to validate vendor profile status.
     */
    private async validateVendor(vendorId: string, result: PaymentEligibilityResultDto): Promise<void> {
        const vendor = await this.vendorRepo.findById(vendorId);
        if (!vendor) {
            result.reasons.push('Vendor not found');
            return;
        }

        result.vendorStatus = vendor.VendorStatus;

        if (vendor.VendorStatus !== VendorStatus.ACTIVE) {
            if (vendor.VendorStatus === VendorStatus.SUSPENDED) {
                result.reasons.push('Vendor is suspended');
            } else if (vendor.VendorStatus === VendorStatus.BLACKLISTED) {
                result.reasons.push('Vendor is blacklisted');
            } else {
                result.reasons.push(`Vendor is ${vendor.VendorStatus.toLowerCase()}`);
            }
        }
    }

    /**
     * Private helper to validate contract status.
     */
    private async validateContract(contractId: string, result: PaymentEligibilityResultDto): Promise<void> {
        const contract = await this.contractRepo.findById(contractId);
        if (!contract) {
            result.reasons.push('Contract not found');
            return;
        }

        result.contractStatus = contract.status;

        if (contract.status !== ContractStatus.ACTIVE && contract.status !== ContractStatus.COMPLETED) {
            result.reasons.push('Contract is not active');
        }
    }

    /**
     * Private helper to validate the outcome of the latest quality inspection.
     */
    private async validateInspection(workOrderId: string, result: PaymentEligibilityResultDto): Promise<void> {
        const inspection = await this.getLatestInspection(workOrderId);
        if (!inspection) {
            result.inspectionStatus = null;
            result.reasons.push('Latest quality inspection not found');
            return;
        }

        result.inspectionStatus = inspection.status;

        if (inspection.status !== InspectionStatus.PASSED) {
            if (inspection.status === InspectionStatus.FAILED) {
                result.reasons.push('Inspection failed');
            } else if (inspection.status === InspectionStatus.PENDING) {
                result.reasons.push('Inspection pending');
            } else if (inspection.status === InspectionStatus.REWORK_REQUIRED) {
                result.reasons.push('Inspection requires rework');
            } else {
                result.reasons.push(`Inspection status is invalid: ${inspection.status}`);
            }
        }
    }

    /**
     * Private helper to validate the presence and validity of mandatory compliance documents.
     */
    private async validateCompliance(vendorId: string, result: PaymentEligibilityResultDto): Promise<void> {
        const mandatoryDocs = ['GST_CERTIFICATE', 'PAN', 'LABOUR_LICENSE', 'INSURANCE'];
        const docs = await this.complianceRepo.findByVendor(vendorId);

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        for (const docType of mandatoryDocs) {
            const doc = docs.find((d) => d.documentType === docType);

            if (!doc) {
                result.missingComplianceDocuments.push(docType);
                result.reasons.push(`${this.formatDocType(docType)} missing`);
            } else {
                const docExpiry = new Date(doc.expiryDate);
                docExpiry.setHours(0, 0, 0, 0);

                if (doc.status !== 'ACTIVE') {
                    result.reasons.push(`${this.formatDocType(docType)} is inactive`);
                } else if (docExpiry < today) {
                    result.expiredComplianceDocuments.push(docType);
                    result.reasons.push(`${this.formatDocType(docType)} expired`);
                }
            }
        }
    }

    /**
     * Helper to format raw document type strings to human-friendly terms.
     */
    private formatDocType(type: string): string {
        const mapping: Record<string, string> = {
            GST_CERTIFICATE: 'GST Certificate',
            PAN: 'PAN Card',
            LABOUR_LICENSE: 'Labour License',
            INSURANCE: 'Insurance Policy',
        };
        return mapping[type] || type;
    }
}
