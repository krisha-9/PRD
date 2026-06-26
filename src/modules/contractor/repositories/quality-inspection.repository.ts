import { Injectable } from '@nestjs/common';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { QualityInspection } from '../entities/quality-inspection.entity';
import { InspectionStatus } from '../../finance/enums/inspection-status.enum';
import { InspectionSearchDto } from '../dto/inspection-search.dto';

/**
 * Enterprise Repository for the QualityInspection entity.
 * Exposes methods for looking up inspection records, status aggregations, and rolling stats.
 * 
 * Scalability Strategy:
 * - Read replicas can run search and filter queries.
 * - Redis cache can cache final inspection reports and summary statistics.
 * - Materialized views can aggregate vendor-wide quality pass rates.
 */
@Injectable()
export class QualityInspectionRepository extends BaseRepository<QualityInspection> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(QualityInspection));
    }

    /**
     * Returns all inspections for a work order, sorted from newest to oldest.
     */
    async findByWorkOrder(workOrderId: string): Promise<QualityInspection[]> {
        return this.repository.find({
            where: { workOrderId },
            order: { inspectionDate: 'DESC' },
        });
    }

    /**
     * Returns the latest inspection recorded for a work order.
     */
    async findLatestInspection(workOrderId: string): Promise<QualityInspection | null> {
        return this.repository.findOne({
            where: { workOrderId },
            order: { inspectionDate: 'DESC' },
        });
    }

    /**
     * Returns PENDING inspections sorted by scheduled date.
     */
    async findPendingInspections(): Promise<QualityInspection[]> {
        return this.repository.find({
            where: { status: InspectionStatus.PENDING },
            order: { inspectionDate: 'ASC' },
        });
    }

    /**
     * Returns PASSED inspections.
     */
    async findPassedInspections(): Promise<QualityInspection[]> {
        return this.repository.find({
            where: { status: InspectionStatus.PASSED },
        });
    }

    /**
     * Returns FAILED inspections.
     */
    async findFailedInspections(): Promise<QualityInspection[]> {
        return this.repository.find({
            where: { status: InspectionStatus.FAILED },
        });
    }

    /**
     * Returns REWORK_REQUIRED inspections.
     */
    async findReworkRequired(): Promise<QualityInspection[]> {
        return this.repository.find({
            where: { status: InspectionStatus.REWORK_REQUIRED },
        });
    }

    /**
     * Returns inspections conducted by a specific inspector.
     */
    async findByInspector(inspectorId: string): Promise<QualityInspection[]> {
        return this.repository.find({
            where: { inspectorId },
            order: { inspectionDate: 'DESC' },
        });
    }

    /**
     * Computes the rolling average score of all inspections belonging to a vendor.
     */
    async getAverageScore(vendorId: string): Promise<number> {
        const result = await this.repository.createQueryBuilder('inspection')
            .innerJoin('inspection.workOrder', 'wo')
            .select('AVG(inspection.score)', 'avgScore')
            .where('wo.vendorId = :vendorId', { vendorId })
            .andWhere('inspection.deletedAt IS NULL')
            .getRawOne();
        return result?.avgScore ? parseFloat(result.avgScore) : 0;
    }

    /**
     * Aggregates total, passed, failed, pending, rework-required counts and average score for a work order.
     */
    async getInspectionSummary(workOrderId: string) {
        const qb = this.repository.createQueryBuilder('inspection')
            .select('COUNT(*)', 'total')
            .addSelect(`COUNT(CASE WHEN inspection.status = :passed THEN 1 END)`, 'passed')
            .addSelect(`COUNT(CASE WHEN inspection.status = :failed THEN 1 END)`, 'failed')
            .addSelect(`COUNT(CASE WHEN inspection.status = :pending THEN 1 END)`, 'pending')
            .addSelect(`COUNT(CASE WHEN inspection.status = :rework THEN 1 END)`, 'reworkRequired')
            .addSelect('AVG(inspection.score)', 'averageScore')
            .where('inspection.workOrderId = :workOrderId', { workOrderId })
            .andWhere('inspection.deletedAt IS NULL')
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
            reworkRequired: res?.reworkRequired ? parseInt(res.reworkRequired, 10) : 0,
            averageScore: res?.averageScore ? parseFloat(res.averageScore) : 0,
        };
    }

    /**
     * Builds standard search QueryBuilder.
     */
    private createSearchQuery(filters: InspectionSearchDto): SelectQueryBuilder<QualityInspection> {
        const qb = this.getQueryBuilder('inspection');

        if (filters.workOrderId) {
            qb.andWhere('inspection.workOrderId = :workOrderId', { workOrderId: filters.workOrderId });
        }
        if (filters.inspectorId) {
            qb.andWhere('inspection.inspectorId = :inspectorId', { inspectorId: filters.inspectorId });
        }
        if (filters.status) {
            qb.andWhere('inspection.status = :status', { status: filters.status });
        }
        if (filters.minimumScore !== undefined && filters.minimumScore !== null) {
            qb.andWhere('inspection.score >= :minScore', { minScore: filters.minimumScore });
        }
        if (filters.maximumScore !== undefined && filters.maximumScore !== null) {
            qb.andWhere('inspection.score <= :maxScore', { maxScore: filters.maximumScore });
        }
        if (filters.inspectionDateFrom) {
            qb.andWhere('inspection.inspectionDate >= :dateFrom', { dateFrom: new Date(filters.inspectionDateFrom) });
        }
        if (filters.inspectionDateTo) {
            qb.andWhere('inspection.inspectionDate <= :dateTo', { dateTo: new Date(filters.inspectionDateTo) });
        }

        if (filters.search) {
            qb.andWhere('inspection.remarks ILIKE :search', { search: `%${filters.search}%` });
        }

        return qb;
    }

    /**
     * Executes filters and retrieves matching inspection records.
     */
    async search(filters: InspectionSearchDto): Promise<QualityInspection[]> {
        const qb = this.createSearchQuery(filters);

        const sortBy = filters.sortBy ?? 'inspectionDate';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`inspection.${sortBy}`, sortOrder);

        return qb.getMany();
    }

    /**
     * Paginated search for UI tables.
     */
    async paginate(filters: InspectionSearchDto): Promise<{ data: QualityInspection[]; total: number; page: number; limit: number }> {
        const qb = this.createSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 20;
        const skip = (page - 1) * limit;

        const sortBy = filters.sortBy ?? 'inspectionDate';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`inspection.${sortBy}`, sortOrder);

        qb.skip(skip).take(limit);

        const [items, total] = await qb.getManyAndCount();
        return {
            data: items,
            total,
            page,
            limit
        };
    }
}
