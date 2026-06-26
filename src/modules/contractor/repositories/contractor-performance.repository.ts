import { Injectable } from '@nestjs/common';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { ContractorPerformance } from '../entities/contractor-performance.entity';
import { ContractorPerformanceSearchDto } from '../dto/contractor-performance-search.dto';

/**
 * Enterprise Repository for the ContractorPerformance entity.
 * Coordinates performance logs, ranking window calculations, and analytic query execution.
 * 
 * Scalability Strategy:
 * - Frequently requested dashboards should query cached values in Redis.
 * - Rankings can be updated asynchronously daily using a Materialized View to prevent heavy scanning on transaction tables.
 * - Read replicas should handle paginated search requests.
 */
@Injectable()
export class ContractorPerformanceRepository extends BaseRepository<ContractorPerformance> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(ContractorPerformance));
    }

    /**
     * Retrieves the rolling performance snapshot for a specific vendor.
     */
    async findByVendor(vendorId: string): Promise<ContractorPerformance | null> {
        return this.repository.findOne({
            where: { vendorId },
        });
    }

    /**
     * Retrieves top 20 rated contractors sorted by rating.
     */
    async findTopRated(): Promise<ContractorPerformance[]> {
        return this.repository.find({
            order: { overallRating: 'DESC' },
            take: 20,
        });
    }

    /**
     * Retrieves contractors categorized as high risk (risk score >= 75).
     */
    async findHighRisk(): Promise<ContractorPerformance[]> {
        return this.repository.createQueryBuilder('perf')
            .where('perf.vendorRiskScore >= :highRisk', { highRisk: 75 })
            .orderBy('perf.vendorRiskScore', 'DESC')
            .getMany();
    }

    /**
     * Retrieves contractors with low quality scores (quality score < 60).
     */
    async findLowQuality(): Promise<ContractorPerformance[]> {
        return this.repository.createQueryBuilder('perf')
            .where('perf.qualityScore < :lowQuality', { lowQuality: 60 })
            .orderBy('perf.qualityScore', 'ASC')
            .getMany();
    }

    /**
     * Retrieves contractors sorted by total completed projects count.
     */
    async findMostExperienced(): Promise<ContractorPerformance[]> {
        return this.repository.find({
            order: { projectsCompleted: 'DESC' },
        });
    }

    /**
     * Retrieves contractors sorted by best safety record (lowest incidents first, then highest rating).
     */
    async findTopSafety(): Promise<ContractorPerformance[]> {
        return this.repository.find({
            order: {
                safetyIncidents: 'ASC',
                overallRating: 'DESC',
            },
        });
    }

    /**
     * Aggregates the overall rating across all active contractor snapshots.
     */
    async getAverageOverallRating(): Promise<number> {
        const result = await this.repository.createQueryBuilder('perf')
            .select('AVG(perf.overallRating)', 'avgRating')
            .getRawOne();
        return result?.avgRating ? parseFloat(result.avgRating) : 0;
    }

    /**
     * Aggregates the quality score across all contractor snapshots.
     */
    async getAverageQualityScore(): Promise<number> {
        const result = await this.repository.createQueryBuilder('perf')
            .select('AVG(perf.qualityScore)', 'avgQuality')
            .getRawOne();
        return result?.avgQuality ? parseFloat(result.avgQuality) : 0;
    }

    /**
     * Aggregates the timeliness score across all contractor snapshots.
     */
    async getAverageTimelinessScore(): Promise<number> {
        const result = await this.repository.createQueryBuilder('perf')
            .select('AVG(perf.timelinessScore)', 'avgTimeliness')
            .getRawOne();
        return result?.avgTimeliness ? parseFloat(result.avgTimeliness) : 0;
    }

    /**
     * Computes the global rank, total active vendors count, and percentile standing for a vendor.
     * Leverages PostgreSQL DENSE_RANK() and COUNT(*) window functions.
     */
    async getVendorRanking(vendorId: string): Promise<{ rank: number; totalVendors: number; percentile: number }> {
        const query = `
            WITH rankings AS (
                SELECT 
                    "vendorId",
                    "overallRating",
                    DENSE_RANK() OVER (ORDER BY "overallRating" DESC) as rank_val,
                    COUNT(*) OVER() as total_count
                FROM contractor_performance
            )
            SELECT rank_val as rank, total_count as "totalVendors"
            FROM rankings
            WHERE "vendorId" = $1;
        `;
        const result = await this.repository.query(query, [vendorId]);
        if (!result || result.length === 0) {
            return { rank: 0, totalVendors: 0, percentile: 0 };
        }
        const rank = parseInt(result[0].rank, 10);
        const totalVendors = parseInt(result[0].totalVendors, 10);
        const percentile = totalVendors > 1 
            ? parseFloat(((1 - (rank - 1) / totalVendors) * 100).toFixed(2))
            : 100.00;

        return { rank, totalVendors, percentile };
    }

    /**
     * Builds standard search QueryBuilder joining Vendor company profiles.
     */
    private createSearchQuery(filters: ContractorPerformanceSearchDto): SelectQueryBuilder<ContractorPerformance> {
        const qb = this.getQueryBuilder('perf')
            .innerJoin('vendors', 'vendor', 'perf.vendorId = vendor.id');

        if (filters.vendorId) {
            qb.andWhere('perf.vendorId = :vendorId', { vendorId: filters.vendorId });
        }
        if (filters.minimumOverallRating !== undefined && filters.minimumOverallRating !== null) {
            qb.andWhere('perf.overallRating >= :minOverall', { minOverall: filters.minimumOverallRating });
        }
        if (filters.maximumOverallRating !== undefined && filters.maximumOverallRating !== null) {
            qb.andWhere('perf.overallRating <= :maxOverall', { maxOverall: filters.maximumOverallRating });
        }
        if (filters.minimumRiskScore !== undefined && filters.minimumRiskScore !== null) {
            qb.andWhere('perf.vendorRiskScore >= :minRisk', { minRisk: filters.minimumRiskScore });
        }
        if (filters.maximumRiskScore !== undefined && filters.maximumRiskScore !== null) {
            qb.andWhere('perf.vendorRiskScore <= :maxRisk', { maxRisk: filters.maximumRiskScore });
        }
        if (filters.minimumQualityScore !== undefined && filters.minimumQualityScore !== null) {
            qb.andWhere('perf.qualityScore >= :minQuality', { minQuality: filters.minimumQualityScore });
        }
        if (filters.minimumTimelinessScore !== undefined && filters.minimumTimelinessScore !== null) {
            qb.andWhere('perf.timelinessScore >= :minTimeliness', { minTimeliness: filters.minimumTimelinessScore });
        }
        if (filters.minimumProjectsCompleted !== undefined && filters.minimumProjectsCompleted !== null) {
            qb.andWhere('perf.projectsCompleted >= :minProjects', { minProjects: filters.minimumProjectsCompleted });
        }

        if (filters.search) {
            qb.andWhere(
                '(vendor.companyName ILIKE :search OR vendor.vendorCode ILIKE :search)',
                { search: `%${filters.search}%` }
            );
        }

        return qb;
    }

    /**
     * Executes filters and retrieves matching performance snapshots.
     */
    async search(filters: ContractorPerformanceSearchDto): Promise<ContractorPerformance[]> {
        const qb = this.createSearchQuery(filters);

        const sortBy = filters.sortBy ?? 'overallRating';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`perf.${sortBy}`, sortOrder);

        return qb.getMany();
    }

    /**
     * Paginated search for performance boards.
     */
    async paginate(filters: ContractorPerformanceSearchDto): Promise<{ data: ContractorPerformance[]; total: number; page: number; limit: number }> {
        const qb = this.createSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 20;
        const skip = (page - 1) * limit;

        const sortBy = filters.sortBy ?? 'overallRating';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`perf.${sortBy}`, sortOrder);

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
