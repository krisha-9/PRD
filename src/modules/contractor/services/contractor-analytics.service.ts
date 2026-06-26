import { Injectable, NotFoundException } from '@nestjs/common';
import { VendorRepository } from '../repositories/vendor.repository';
import { ContractRepository } from '../repositories/contract.repository';
import { WorkOrderRepository } from '../repositories/work-order.repository';
import { QualityInspectionRepository } from '../repositories/quality-inspection.repository';
import { ContractorPerformanceRepository } from '../repositories/contractor-performance.repository';
import { VendorStatus } from '../../finance/enums/vendor-status.enum';
import { ContractStatus } from '../../finance/enums/contract-status.enum';
import { InspectionStatus } from '../../finance/enums/inspection-status.enum';
import { WorkOrderStatus } from '../../finance/enums/work-order-status.enum';
import { ContractorPerformance } from '../entities/contractor-performance.entity';

/**
 * Enterprise Service governing Contractor and Vendor performance analytics.
 * 
 * ## Executive Dashboard Aggregation
 * Consolidates high-level metrics across vendors, contracts, work orders, and inspections
 * to feed the C-Suite executive and project coordinator dashboards.
 *
 * ## KPI Generation
 * Compiles real-time metrics including average quality ratings, compliance statistics,
 * project delay averages, and cost variances.
 *
 * ## Vendor Benchmarking & Performance Monitoring
 * Ranks contractors dynamically using overall rating percentiles to separate top performers
 * from low-tier or high-risk vendor accounts.
 *
 * ## Future BI Integrations & Extensions
 * - **OLAP Warehouse Integration**: Connects to Snowflake/BigQuery for deep historical trend mining.
 * - **Materialized Analytics Views**: Incremental updates of aggregated metrics on nightly schedulers.
 * - **Redis Caching**: Caches executive dashboards with validation trigger hooks on state mutations.
 * - **Read Replicas**: Directs intensive query loads to slave database instances to ensure transactional latency stability.
 */
@Injectable()
export class ContractorAnalyticsService {
    constructor(
        private readonly vendorRepo: VendorRepository,
        private readonly contractRepo: ContractRepository,
        private readonly workOrderRepo: WorkOrderRepository,
        private readonly inspectionRepo: QualityInspectionRepository,
        private readonly performanceRepo: ContractorPerformanceRepository,
    ) {}

    /**
     * Aggregates global metrics across the Contractor Module.
     */
    async getDashboardSummary() {
        const totalVendors = await this.vendorRepo.getQueryBuilder('v').getCount();
        const activeVendors = await this.vendorRepo.getQueryBuilder('v')
            .andWhere('v.VendorStatus = :status', { status: VendorStatus.ACTIVE })
            .getCount();
        const suspendedVendors = await this.vendorRepo.getQueryBuilder('v')
            .andWhere('v.VendorStatus = :status', { status: VendorStatus.SUSPENDED })
            .getCount();
        const blacklistedVendors = await this.vendorRepo.getQueryBuilder('v')
            .andWhere('v.VendorStatus = :status', { status: VendorStatus.BLACKLISTED })
            .getCount();

        const totalContracts = await this.contractRepo.getQueryBuilder('c').getCount();
        const activeContracts = await this.contractRepo.getQueryBuilder('c')
            .andWhere('c.status = :status', { status: ContractStatus.ACTIVE })
            .getCount();
        const completedContracts = await this.contractRepo.getQueryBuilder('c')
            .andWhere('c.status = :status', { status: ContractStatus.COMPLETED })
            .getCount();

        const totalWorkOrders = await this.workOrderRepo.getQueryBuilder('w').getCount();
        const completedWorkOrders = await this.workOrderRepo.getQueryBuilder('w')
            .andWhere('w.status = :status', { status: WorkOrderStatus.COMPLETED })
            .getCount();
        
        // Pending Work Orders: NOT completed, cancelled, or archived
        const pendingWorkOrders = await this.workOrderRepo.getQueryBuilder('w')
            .andWhere('w.status NOT IN (:...statuses)', {
                statuses: [WorkOrderStatus.COMPLETED, WorkOrderStatus.CANCELLED, WorkOrderStatus.ARCHIVED]
            })
            .getCount();

        const totalInspections = await this.inspectionRepo.getQueryBuilder('i').getCount();
        const passedInspections = await this.inspectionRepo.getQueryBuilder('i')
            .andWhere('i.status = :status', { status: InspectionStatus.PASSED })
            .getCount();
        const failedInspections = await this.inspectionRepo.getQueryBuilder('i')
            .andWhere('i.status = :status', { status: InspectionStatus.FAILED })
            .getCount();
        const reworkRequired = await this.inspectionRepo.getQueryBuilder('i')
            .andWhere('i.status = :status', { status: InspectionStatus.REWORK_REQUIRED })
            .getCount();

        const averageVendorRating = await this.performanceRepo.getAverageOverallRating();

        return {
            totalVendors,
            activeVendors,
            suspendedVendors,
            blacklistedVendors,
            totalContracts,
            activeContracts,
            completedContracts,
            totalWorkOrders,
            completedWorkOrders,
            pendingWorkOrders,
            totalInspections,
            passedInspections,
            failedInspections,
            reworkRequired,
            averageVendorRating,
        };
    }

    /**
     * Retrieves detailed rolling performance scores for a specific contractor vendor.
     */
    async getVendorPerformance(vendorId: string) {
        const vendor = await this.vendorRepo.findById(vendorId);
        if (!vendor) {
            throw new NotFoundException(`Vendor with ID ${vendorId} not found`);
        }

        let performance = await this.performanceRepo.findByVendor(vendorId);
        if (!performance) {
            performance = new ContractorPerformance();
            performance.vendorId = vendorId;
            performance.projectsCompleted = 0;
            performance.projectsInProgress = 0;
            performance.averageDelay = 0;
            performance.costVariance = 0;
            performance.safetyIncidents = 0;
            performance.qualityScore = 100.0;
            performance.timelinessScore = 100.0;
            performance.complianceScore = 100.0;
            performance.vendorRiskScore = 0.0;
            performance.overallRating = 5.0;
        }

        return {
            performance,
            vendor,
            qualityScore: performance.qualityScore,
            timelinessScore: performance.timelinessScore,
            safetyScore: performance.calculationMetadata?.safetyScore ?? 100.0,
            costVariance: performance.costVariance,
            vendorRiskScore: performance.vendorRiskScore,
            overallRating: performance.overallRating,
        };
    }

    /**
     * Lists top performing contractors ordered by ratings.
     */
    async getTopPerformingVendors(limit = 10): Promise<ContractorPerformance[]> {
        return this.performanceRepo.getQueryBuilder('perf')
            .innerJoinAndSelect('perf.vendor', 'vendor')
            .orderBy('perf.overallRating', 'DESC')
            .addOrderBy('perf.qualityScore', 'DESC')
            .take(limit)
            .getMany();
    }

    /**
     * Lists lowest performing contractors.
     */
    async getLowestPerformingVendors(limit = 10): Promise<ContractorPerformance[]> {
        return this.performanceRepo.getQueryBuilder('perf')
            .innerJoinAndSelect('perf.vendor', 'vendor')
            .orderBy('perf.overallRating', 'ASC')
            .addOrderBy('perf.qualityScore', 'ASC')
            .take(limit)
            .getMany();
    }

    /**
     * Aggregates quality inspection reports.
     */
    async getInspectionStatistics() {
        const qb = this.inspectionRepo.getQueryBuilder('inspection')
            .select('COUNT(*)', 'total')
            .addSelect(`COUNT(CASE WHEN inspection.status = :passed THEN 1 END)`, 'passed')
            .addSelect(`COUNT(CASE WHEN inspection.status = :failed THEN 1 END)`, 'failed')
            .addSelect(`COUNT(CASE WHEN inspection.status = :pending THEN 1 END)`, 'pending')
            .addSelect(`COUNT(CASE WHEN inspection.status = :rework THEN 1 END)`, 'rework')
            .addSelect('AVG(inspection.score)', 'averageScore')
            .setParameters({
                passed: InspectionStatus.PASSED,
                failed: InspectionStatus.FAILED,
                pending: InspectionStatus.PENDING,
                rework: InspectionStatus.REWORK_REQUIRED
            });

        const res = await qb.getRawOne();
        return {
            total: res?.total ? parseInt(res.total, 10) : 0,
            passed: res?.passed ? parseInt(res.passed, 10) : 0,
            failed: res?.failed ? parseInt(res.failed, 10) : 0,
            pending: res?.pending ? parseInt(res.pending, 10) : 0,
            rework: res?.rework ? parseInt(res.rework, 10) : 0,
            averageScore: res?.averageScore ? parseFloat(res.averageScore) : 0,
        };
    }

    /**
     * Aggregates contract states.
     */
    async getContractStatistics() {
        const qb = this.contractRepo.getQueryBuilder('contract')
            .select('COUNT(*)', 'total')
            .addSelect(`COUNT(CASE WHEN contract.status = :active THEN 1 END)`, 'active')
            .addSelect(`COUNT(CASE WHEN contract.status = :completed THEN 1 END)`, 'completed')
            .addSelect(`COUNT(CASE WHEN contract.status = :expired THEN 1 END)`, 'expired')
            .addSelect(`COUNT(CASE WHEN contract.status = :terminated THEN 1 END)`, 'terminated')
            .addSelect(`COUNT(CASE WHEN contract.status = :archived THEN 1 END)`, 'archived')
            .setParameters({
                active: ContractStatus.ACTIVE,
                completed: ContractStatus.COMPLETED,
                expired: ContractStatus.EXPIRED,
                terminated: ContractStatus.TERMINATED,
                archived: ContractStatus.ARCHIVED,
            });

        const res = await qb.getRawOne();
        return {
            total: res?.total ? parseInt(res.total, 10) : 0,
            active: res?.active ? parseInt(res.active, 10) : 0,
            completed: res?.completed ? parseInt(res.completed, 10) : 0,
            expired: res?.expired ? parseInt(res.expired, 10) : 0,
            terminated: res?.terminated ? parseInt(res.terminated, 10) : 0,
            archived: res?.archived ? parseInt(res.archived, 10) : 0,
        };
    }

    /**
     * Aggregates work order states.
     */
    async getWorkOrderStatistics() {
        const qb = this.workOrderRepo.getQueryBuilder('wo')
            .select('COUNT(*)', 'total')
            .addSelect(`COUNT(CASE WHEN wo.status = :draft THEN 1 END)`, 'draft')
            .addSelect(`COUNT(CASE WHEN wo.status = :approved THEN 1 END)`, 'approved')
            .addSelect(`COUNT(CASE WHEN wo.status = :inProgress THEN 1 END)`, 'inProgress')
            .addSelect(`COUNT(CASE WHEN wo.status = :onHold THEN 1 END)`, 'onHold')
            .addSelect(`COUNT(CASE WHEN wo.status = :completed THEN 1 END)`, 'completed')
            .addSelect(`COUNT(CASE WHEN wo.status = :cancelled THEN 1 END)`, 'cancelled')
            .setParameters({
                draft: WorkOrderStatus.DRAFT,
                approved: WorkOrderStatus.APPROVED,
                inProgress: WorkOrderStatus.IN_PROGRESS,
                onHold: WorkOrderStatus.ON_HOLD,
                completed: WorkOrderStatus.COMPLETED,
                cancelled: WorkOrderStatus.CANCELLED,
            });

        const res = await qb.getRawOne();
        return {
            total: res?.total ? parseInt(res.total, 10) : 0,
            draft: res?.draft ? parseInt(res.draft, 10) : 0,
            approved: res?.approved ? parseInt(res.approved, 10) : 0,
            inProgress: res?.inProgress ? parseInt(res.inProgress, 10) : 0,
            onHold: res?.onHold ? parseInt(res.onHold, 10) : 0,
            completed: res?.completed ? parseInt(res.completed, 10) : 0,
            cancelled: res?.cancelled ? parseInt(res.cancelled, 10) : 0,
        };
    }

    /**
     * Aggregates vendor counts grouped by status.
     */
    async getVendorStatusStatistics() {
        const qb = this.vendorRepo.getQueryBuilder('vendor')
            .select('COUNT(*)', 'total')
            .addSelect(`COUNT(CASE WHEN vendor.VendorStatus = :active THEN 1 END)`, 'active')
            .addSelect(`COUNT(CASE WHEN vendor.VendorStatus = :inactive THEN 1 END)`, 'inactive')
            .addSelect(`COUNT(CASE WHEN vendor.VendorStatus = :suspended THEN 1 END)`, 'suspended')
            .addSelect(`COUNT(CASE WHEN vendor.VendorStatus = :blacklisted THEN 1 END)`, 'blacklisted')
            .setParameters({
                active: VendorStatus.ACTIVE,
                inactive: VendorStatus.INACTIVE,
                suspended: VendorStatus.SUSPENDED,
                blacklisted: VendorStatus.BLACKLISTED,
            });

        const res = await qb.getRawOne();
        return {
            total: res?.total ? parseInt(res.total, 10) : 0,
            active: res?.active ? parseInt(res.active, 10) : 0,
            inactive: res?.inactive ? parseInt(res.inactive, 10) : 0,
            suspended: res?.suspended ? parseInt(res.suspended, 10) : 0,
            blacklisted: res?.blacklisted ? parseInt(res.blacklisted, 10) : 0,
        };
    }
}
