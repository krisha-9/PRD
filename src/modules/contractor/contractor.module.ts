import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../../core/auth/auth.module';
import { FinanceModule } from '../finance/finance.module';
import { ConstructionModule } from '../construction/construction.module';
import { CrmModule } from '../crm/crm.module';

// Contractor Entities
import { Vendor } from '../finance/entities/vendor.entity';
import { VendorComplianceDocument } from './entities/vendor-compliance-document.entity';
import { VendorStatusHistory } from './entities/vendor-status-history.entity';
import { ContractorContract } from './entities/contractor-contract.entity';
import { WorkOrder } from './entities/work-order.entity';
import { WorkOrderItem } from './entities/work-order-item.entity';
import { QualityInspection } from './entities/quality-inspection.entity';
import { QualityInspectionPhoto } from './entities/quality-inspection-photo.entity';
import { ContractorPerformance } from './entities/contractor-performance.entity';
import { ContractorAuditRecord } from './entities/contractor-audit-record.entity';
import { ApprovalRule } from './entities/approval-rule.entity';

// Contractor Repositories
import { VendorRepository } from './repositories/vendor.repository';
import { VendorComplianceRepository } from './repositories/vendor-compliance.repository';
import { VendorStatusHistoryRepository } from './repositories/vendor-status-history.repository';
import { ContractRepository } from './repositories/contract.repository';
import { WorkOrderRepository } from './repositories/work-order.repository';
import { WorkOrderItemRepository } from './repositories/work-order-item.repository';
import { QualityInspectionRepository } from './repositories/quality-inspection.repository';
import { QualityInspectionPhotoRepository } from './repositories/quality-inspection-photo.repository';
import { ContractorPerformanceRepository } from './repositories/contractor-performance.repository';
import { ContractorAuditRecordRepository } from './repositories/contractor-audit-record.repository';
import { ApprovalRuleRepository } from './repositories/approval-rule.repository';

// Contractor Services
import { VendorsService } from './services/vendors.service';
import { ContractsService } from './services/contracts.service';
import { WorkOrdersService } from './services/work-orders.service';
import { QualityInspectionService } from './services/quality-inspection.service';
import { PaymentEligibilityService } from './services/payment-eligibility.service';
import { ContractorAnalyticsService } from './services/contractor-analytics.service';
import { ContractorEventPublisher } from './services/contractor-event.publisher';

// Contractor Controllers
import { VendorsController } from './controllers/vendors.controller';
import { ContractsController } from './controllers/contracts.controller';
import { WorkOrdersController } from './controllers/work-orders.controller';
import { QualityInspectionController } from './controllers/quality-inspection.controller';

/**
 * Enterprise NestJS Module governing the complete Vendor & Contractor Management subsystem.
 * 
 * ## Subsystem Core Life-cycles
 * - **Vendor Lifecycle**: Governs vendor onboarding, PAN/GSTIN uniqueness checks, compliance document tracking, and suspension/blacklisting.
 * - **Contract Lifecycle**: Manages contract drafts, version version branches, signature records, activations, and terminations.
 * - **Work Order Lifecycle**: Controls work order BOQ allocations, milestone links, cost estimation structures, and execution status states.
 * - **Quality Workflow**: Registers site quality inspections, coordinates SHA-256 evidence validation, geo-fences inspection photos, and triggers contractor rating updates.
 * - **Payment Eligibility**: Gatekeeper engine analyzing rolling vendor states and compliance flags to protect financial cash flow.
 * - **Analytics & Dashboarding**: Aggregates reporting metrics across quality, schedules, and costs for business intelligence screens.
 * - **Future ERP Extensions**: Modular provider design ready to feed general ledger updates to Oracle, SAP, or Sage.
 */
@Module({
    imports: [
        TypeOrmModule.forFeature([
            Vendor,
            VendorComplianceDocument,
            VendorStatusHistory,
            ContractorContract,
            WorkOrder,
            WorkOrderItem,
            QualityInspection,
            QualityInspectionPhoto,
            ContractorPerformance,
            ContractorAuditRecord,
            ApprovalRule,
        ]),
        AuthModule,
        FinanceModule,
        ConstructionModule,
        CrmModule,
    ],
    controllers: [
        VendorsController,
        ContractsController,
        WorkOrdersController,
        QualityInspectionController,
    ],
    providers: [
        // Repositories
        VendorRepository,
        VendorComplianceRepository,
        VendorStatusHistoryRepository,
        ContractRepository,
        WorkOrderRepository,
        WorkOrderItemRepository,
        QualityInspectionRepository,
        QualityInspectionPhotoRepository,
        ContractorPerformanceRepository,
        ContractorAuditRecordRepository,
        ApprovalRuleRepository,
        // Services
        VendorsService,
        ContractsService,
        WorkOrdersService,
        QualityInspectionService,
        PaymentEligibilityService,
        ContractorAnalyticsService,
        ContractorEventPublisher,
    ],
    exports: [
        VendorsService,
        ContractsService,
        WorkOrdersService,
        QualityInspectionService,
        PaymentEligibilityService,
        ContractorAnalyticsService,
        VendorRepository,
        ContractRepository,
        WorkOrderRepository,
        QualityInspectionRepository,
    ],
})
export class ContractorModule {}
