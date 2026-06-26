import { Injectable } from '@nestjs/common';
import { AgreementRepository } from '../repositories/agreement.repository';
import { RegistrationRepository } from '../repositories/registration.repository';
import { PossessionRepository } from '../repositories/possession.repository';
import { HandoverChecklistRepository } from '../repositories/handover-checklist.repository';
import { PropertyOwnerRepository } from '../repositories/property-owner.repository';

@Injectable()
export class LegalAnalyticsService {
    constructor(
        private readonly agreementRepo: AgreementRepository,
        private readonly registrationRepo: RegistrationRepository,
        private readonly possessionRepo: PossessionRepository,
        private readonly checklistRepo: HandoverChecklistRepository,
        private readonly ownerRepo: PropertyOwnerRepository,
    ) {}

    /**
     * Future scaling & optimization guidance:
     * 
     * [FUTURE OPTIMIZATION NOTICE]
     * Currently, the analytics queries run directly against transactional tables.
     * As data volume scales, direct aggregation queries will impact performance and read/write concurrency.
     * To mitigate this, implement the following strategies:
     * 
     * 1. Materialized Views:
     *    Create PostgreSQL materialized views (e.g., mv_legal_analytics_summary) to pre-aggregate counts
     *    and duty totals. Refresh these views concurrently on a schedule or via triggers.
     * 
     * 2. Scheduled Aggregation Jobs:
     *    Move aggregations to daily/hourly background cron jobs that calculate metrics and store them
     *    in a dedicated pre-computed dashboard metrics table (e.g., precomputed_dashboard_metrics).
     * 
     * 3. Read Replicas:
     *    Configure TypeORM to direct read/analytics queries to a read-replica database node,
     *    preserving the primary database solely for transactional writes (OLTP).
     * 
     * 4. Precomputed Dashboard Metrics:
     *    Expose a cache layer (e.g., Redis) to serve dashboard metrics instantly with a TTL of 5-15 minutes,
     *    reducing direct database hits.
     */

    async getAgreementStats() {
        const result = await this.agreementRepo
            .getQueryBuilder('agreement')
            .select('agreement.status', 'status')
            .addSelect('COUNT(agreement.id)', 'count')
            .groupBy('agreement.status')
            .getRawMany();

        return result.reduce((acc, row) => {
            acc[row.status] = parseInt(row.count, 10);
            return acc;
        }, {} as Record<string, number>);
    }

    async getRegistrationStats() {
        const stats = await this.registrationRepo
            .getQueryBuilder('registration')
            .select('registration.status', 'status')
            .addSelect('COUNT(registration.id)', 'count')
            .addSelect('SUM(registration.stampDuty)', 'totalStampDuty')
            .addSelect('SUM(registration.registrationFees)', 'totalRegistrationFees')
            .groupBy('registration.status')
            .getRawMany();

        let totalStampDuty = 0;
        let totalRegistrationFees = 0;
        const counts = stats.reduce((acc, row) => {
            acc[row.status] = parseInt(row.count, 10);
            totalStampDuty += parseFloat(row.totalStampDuty || 0);
            totalRegistrationFees += parseFloat(row.totalRegistrationFees || 0);
            return acc;
        }, {} as Record<string, number>);

        return {
            counts,
            financials: {
                totalStampDuty,
                totalRegistrationFees,
            },
        };
    }

    async getPossessionStats() {
        const stats = await this.possessionRepo
            .getQueryBuilder('possession')
            .select('possession.status', 'status')
            .addSelect('COUNT(possession.id)', 'count')
            .groupBy('possession.status')
            .getRawMany();

        const counts = stats.reduce((acc, row) => {
            acc[row.status] = parseInt(row.count, 10);
            return acc;
        }, {} as Record<string, number>);

        const keysDeliveredResult = await this.possessionRepo
            .getQueryBuilder('possession')
            .select('COUNT(possession.id)', 'count')
            .where('possession.keysDelivered = :delivered', { delivered: true })
            .getRawOne();

        return {
            counts,
            keysDeliveredCount: parseInt(keysDeliveredResult?.count || 0, 10),
        };
    }

    async getChecklistSummary() {
        const result = await this.checklistRepo
            .getQueryBuilder('checklist')
            .select('checklist.completed', 'completed')
            .addSelect('COUNT(checklist.id)', 'count')
            .groupBy('checklist.completed')
            .getRawMany();

        let completed = 0;
        let pending = 0;

        for (const row of result) {
            if (row.completed) {
                completed = parseInt(row.count, 10);
            } else {
                pending = parseInt(row.count, 10);
            }
        }

        return {
            completed,
            pending,
            total: completed + pending,
        };
    }

    async getPropertyOwnerSummary() {
        const activeOwners = await this.ownerRepo
            .getQueryBuilder('owner')
            .select('COUNT(owner.id)', 'count')
            .where('owner.ownershipStatus = :status', { status: 'ACTIVE' })
            .getRawOne();

        const totalOwners = await this.ownerRepo
            .getQueryBuilder('owner')
            .select('COUNT(owner.id)', 'count')
            .getRawOne();

        return {
            activeOwners: parseInt(activeOwners?.count || 0, 10),
            totalOwners: parseInt(totalOwners?.count || 0, 10),
        };
    }
}
