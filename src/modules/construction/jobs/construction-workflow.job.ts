import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { ConstructionProjectMilestone } from '../entities/construction-project-milestone.entity';
import { ConstructionProgressLog } from '../entities/construction-progress-log.entity';
import { ProcurementOrder } from '../entities/procurement-order.entity';
import { ConstructionAnalyticsService } from '../services/construction-analytics.service';
import { MilestoneStatus } from '../enums/milestone-status.enum';
import { ProgressApprovalStatus } from '../enums/progress-approval-status.enum';
import { ProcurementStatus } from '../enums/procurement-status.enum';

@Injectable()
export class ConstructionWorkflowJob {
    private readonly logger = new Logger(ConstructionWorkflowJob.name);

    constructor(
        private readonly analyticsService: ConstructionAnalyticsService,
        private readonly dataSource: DataSource,
    ) {}

    /**
     * Scan daily at midnight for delayed milestones
     */
    @Cron('0 0 * * *')
    async checkDelayedMilestones() {
        this.logger.log('Starting daily check for delayed milestones...');
        try {
            const today = new Date();
            const milestoneRepo = this.dataSource.getRepository(ConstructionProjectMilestone);

            const activeMilestones = await milestoneRepo.createQueryBuilder('m')
                .where('m.status IN (:...statuses)', { statuses: [MilestoneStatus.PENDING, MilestoneStatus.IN_PROGRESS] })
                .andWhere('m.endDate < :today', { today })
                .getMany();

            if (activeMilestones.length > 0) {
                this.logger.log(`Found ${activeMilestones.length} milestones that have passed their end dates.`);
                for (const m of activeMilestones) {
                    m.status = MilestoneStatus.DELAYED;
                    await milestoneRepo.save(m);
                    this.logger.log(`Milestone ${m.id} marked as DELAYED`);
                }
            }
        } catch (err: any) {
            this.logger.error(`Error in checkDelayedMilestones job: ${err.message}`);
        }
    }

    /**
     * Send reminders for pending approvals every day at 9 AM
     */
    @Cron('0 9 * * *')
    async sendApprovalReminders() {
        this.logger.log('Running daily approval reminders job...');
        try {
            const threeDaysAgo = new Date();
            threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

            const logRepo = this.dataSource.getRepository(ConstructionProgressLog);
            const poRepo = this.dataSource.getRepository(ProcurementOrder);

            // 1. Pending progress logs
            const pendingLogs = await logRepo.createQueryBuilder('l')
                .where('l.approvalStatus = :status', { status: ProgressApprovalStatus.PENDING })
                .andWhere('l.recordedAt <= :threeDaysAgo', { threeDaysAgo })
                .getMany();

            for (const log of pendingLogs) {
                this.logger.warn(`Reminder: Progress log ${log.id} has been PENDING approval since ${log.recordedAt.toISOString()}`);
            }

            // 2. Pending procurement orders
            const pendingPOs = await poRepo.createQueryBuilder('po')
                .where('po.status = :status', { status: ProcurementStatus.PENDING_APPROVAL })
                .andWhere('po.createdAt <= :threeDaysAgo', { threeDaysAgo })
                .getMany();

            for (const po of pendingPOs) {
                this.logger.warn(`Reminder: Procurement Order ${po.orderNumber} (ID: ${po.id}) has been PENDING_APPROVAL since ${po.createdAt.toISOString()}`);
            }
        } catch (err: any) {
            this.logger.error(`Error in sendApprovalReminders job: ${err.message}`);
        }
    }

    /**
     * Compile KPI snapshots for all active projects every Sunday at midnight
     */
    @Cron('0 0 * * 0')
    async weeklyKpiSnapshotCompiler() {
        this.logger.log('Starting weekly KPI snapshot compiler...');
        try {
            const milestoneRepo = this.dataSource.getRepository(ConstructionProjectMilestone);
            
            // Get all distinct project IDs
            const projects = await milestoneRepo.createQueryBuilder('m')
                .select('m.projectId', 'projectId')
                .distinct(true)
                .getRawMany();

            const projectIds = projects.map(p => p.projectId).filter(Boolean);
            this.logger.log(`Compiling snapshots for ${projectIds.length} active construction projects.`);

            for (const projectId of projectIds) {
                try {
                    const snapshot = await this.analyticsService.compileKPISnapshot(projectId);
                    this.logger.log(`Successfully compiled weekly snapshot for project ${projectId}. Snapshot ID: ${snapshot.id}`);
                } catch (err: any) {
                    this.logger.error(`Failed to compile snapshot for project ${projectId}: ${err.message}`);
                }
            }
        } catch (err: any) {
            this.logger.error(`Error in weeklyKpiSnapshotCompiler job: ${err.message}`);
        }
    }
}
