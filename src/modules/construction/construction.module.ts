import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../../core/auth/auth.module';

// Construction Entities
import { ConstructionProjectMilestone } from './entities/construction-project-milestone.entity';
import { MilestoneDocument } from './entities/milestone-document.entity';
import { ConstructionProgressLog } from './entities/construction-progress-log.entity';
import { ConstructionProgressPhoto } from './entities/construction-progress-photo.entity';
import { ConstructionCalendar } from './entities/construction-calendar.entity';
import { ConstructionMaterial } from './entities/construction-material.entity';
import { ConstructionMaterialPrice } from './entities/construction-material-price.entity';
import { MaterialConsumption } from './entities/material-consumption.entity';
import { ProcurementApprovalRule } from './entities/procurement-approval-rule.entity';
import { ProcurementOrder } from './entities/procurement-order.entity';
import { ProcurementOrderItem } from './entities/procurement-order-item.entity';
import { ProcurementReceipt } from './entities/procurement-receipt.entity';
import { ProcurementReceiptItem } from './entities/procurement-receipt-item.entity';
import { ConstructionKpiSnapshot } from './entities/construction-kpi-snapshot.entity';

// Construction Repositories
import { ConstructionProjectMilestoneRepository } from './repositories/construction-project-milestone.repository';
import { MilestoneDocumentRepository } from './repositories/milestone-document.repository';
import { ConstructionProgressLogRepository } from './repositories/construction-progress-log.repository';
import { ConstructionProgressPhotoRepository } from './repositories/construction-progress-photo.repository';
import { ConstructionCalendarRepository } from './repositories/construction-calendar.repository';
import { ConstructionMaterialRepository } from './repositories/construction-material.repository';
import { ConstructionMaterialPriceRepository } from './repositories/construction-material-price.repository';
import { MaterialConsumptionRepository } from './repositories/material-consumption.repository';
import { ProcurementApprovalRuleRepository } from './repositories/procurement-approval-rule.repository';
import { ProcurementOrderRepository } from './repositories/procurement-order.repository';
import { ProcurementOrderItemRepository } from './repositories/procurement-order-item.repository';
import { ProcurementReceiptRepository } from './repositories/procurement-receipt.repository';
import { ProcurementReceiptItemRepository } from './repositories/procurement-receipt-item.repository';
import { ConstructionKpiSnapshotRepository } from './repositories/construction-kpi-snapshot.repository';

// Construction Services & Jobs
import { ConstructionService } from './services/construction.service';
import { ProcurementService } from './services/procurement.service';
import { ConstructionAnalyticsService } from './services/construction-analytics.service';
import { ConstructionEventPublisher } from './services/construction-event.publisher';
import { ConstructionWorkflowJob } from './jobs/construction-workflow.job';

// Construction Controllers
import { ConstructionController } from './controllers/construction.controller';
import { ProcurementController } from './controllers/procurement.controller';
import { ConstructionAnalyticsController } from './controllers/construction-analytics.controller';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            ConstructionProjectMilestone,
            MilestoneDocument,
            ConstructionProgressLog,
            ConstructionProgressPhoto,
            ConstructionCalendar,
            ConstructionMaterial,
            ConstructionMaterialPrice,
            MaterialConsumption,
            ProcurementApprovalRule,
            ProcurementOrder,
            ProcurementOrderItem,
            ProcurementReceipt,
            ProcurementReceiptItem,
            ConstructionKpiSnapshot,
        ]),
        AuthModule,
        ConfigModule,
    ],
    controllers: [
        ConstructionController,
        ProcurementController,
        ConstructionAnalyticsController,
    ],
    providers: [
        // Services
        ConstructionService,
        ProcurementService,
        ConstructionAnalyticsService,
        ConstructionEventPublisher,
        // Jobs
        ConstructionWorkflowJob,
        // Repositories
        ConstructionProjectMilestoneRepository,
        MilestoneDocumentRepository,
        ConstructionProgressLogRepository,
        ConstructionProgressPhotoRepository,
        ConstructionCalendarRepository,
        ConstructionMaterialRepository,
        ConstructionMaterialPriceRepository,
        MaterialConsumptionRepository,
        ProcurementApprovalRuleRepository,
        ProcurementOrderRepository,
        ProcurementOrderItemRepository,
        ProcurementReceiptRepository,
        ProcurementReceiptItemRepository,
        ConstructionKpiSnapshotRepository,
    ],
    exports: [
        ConstructionService,
        ProcurementService,
        ConstructionAnalyticsService,
        ConstructionProjectMilestoneRepository,
    ],
})
export class ConstructionModule {}
