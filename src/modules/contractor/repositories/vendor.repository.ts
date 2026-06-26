import { Injectable } from '@nestjs/common';
import { DataSource, Repository, SelectQueryBuilder } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { Vendor } from '../../finance/entities/vendor.entity';
import { VendorStatus } from '../../finance/enums/vendor-status.enum';
import { VendorSearchDto } from '../dto/vendor-search.dto';

/**
 * Enterprise Repository for the Vendor entity.
 * Provides lookup capabilities, text searches, and paginated filters.
 * Implements high-performance QueryBuilder queries.
 * 
 * Scalability Strategy:
 * - High-frequency lookups should be cached via Redis.
 * - Complex analytical filters can query a postgres Materialized View to bypass direct transactional tables.
 * - Search queries can be routed to Read Replicas under high concurrent traffic.
 */
@Injectable()
export class VendorRepository extends BaseRepository<Vendor> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(Vendor));
    }

    /**
     * Search active vendors by vendorCode.
     */
    async findByVendorCode(vendorCode: string): Promise<Vendor | null> {
        return this.repository.findOne({
            where: { vendorCode },
        });
    }

    /**
     * Search active vendors by PAN card number.
     */
    async findByPAN(pan: string): Promise<Vendor | null> {
        return this.repository.findOne({
            where: { PAN: pan.toUpperCase() },
        });
    }

    /**
     * Search active vendors by GSTIN registration ID.
     */
    async findByGSTIN(gstin: string): Promise<Vendor | null> {
        return this.repository.findOne({
            where: { GSTIN: gstin.toUpperCase() },
        });
    }

    /**
     * Search active vendors by email (case-insensitive comparison).
     */
    async findByEmail(email: string): Promise<Vendor | null> {
        return this.repository.createQueryBuilder('vendor')
            .where('LOWER(vendor.Email) = LOWER(:email)', { email: email.trim() })
            .getOne();
    }

    /**
     * Returns vendors where status = ACTIVE and deletedAt IS NULL, sorted alphabetically.
     */
    async findActiveVendors(): Promise<Vendor[]> {
        return this.repository.find({
            where: { VendorStatus: VendorStatus.ACTIVE },
            order: { companyName: 'ASC' },
        });
    }

    /**
     * Returns suspended vendors.
     */
    async findSuspendedVendors(): Promise<Vendor[]> {
        return this.repository.find({
            where: { VendorStatus: VendorStatus.SUSPENDED },
        });
    }

    /**
     * Private helper to build the SelectQueryBuilder with search filters.
     * Incorporates soft-delete filters dynamically.
     */
    private createSearchQuery(filters: VendorSearchDto): SelectQueryBuilder<Vendor> {
        const qb = this.getQueryBuilder('vendor');

        if (filters.vendorCode) {
            qb.andWhere('vendor.vendorCode = :vendorCode', { vendorCode: filters.vendorCode });
        }
        if (filters.companyName) {
            qb.andWhere('vendor.companyName ILIKE :companyName', { companyName: `%${filters.companyName}%` });
        }
        if (filters.pan) {
            qb.andWhere('vendor.PAN = :pan', { pan: filters.pan.toUpperCase() });
        }
        if (filters.gstin) {
            qb.andWhere('vendor.GSTIN = :gstin', { gstin: filters.gstin.toUpperCase() });
        }
        if (filters.email) {
            qb.andWhere('vendor.Email ILIKE :email', { email: `%${filters.email}%` });
        }
        if (filters.vendorStatus) {
            qb.andWhere('vendor.VendorStatus = :vendorStatus', { vendorStatus: filters.vendorStatus });
        }
        if (filters.complianceStatus) {
            qb.andWhere('vendor.ComplianceStatus = :complianceStatus', { complianceStatus: filters.complianceStatus });
        }
        if (filters.minimumRating !== undefined && filters.minimumRating !== null) {
            qb.andWhere('vendor.OverallRating >= :minRating', { minRating: filters.minimumRating });
        }
        if (filters.maximumRating !== undefined && filters.maximumRating !== null) {
            qb.andWhere('vendor.OverallRating <= :maxRating', { maxRating: filters.maximumRating });
        }
        if (filters.minimumRiskScore !== undefined && filters.minimumRiskScore !== null) {
            qb.andWhere('vendor.VendorRiskScore >= :minRisk', { minRisk: filters.minimumRiskScore });
        }
        if (filters.maximumRiskScore !== undefined && filters.maximumRiskScore !== null) {
            qb.andWhere('vendor.VendorRiskScore <= :maxRisk', { maxRisk: filters.maximumRiskScore });
        }
        if (filters.createdFrom) {
            qb.andWhere('vendor.createdAt >= :createdFrom', { createdFrom: new Date(filters.createdFrom) });
        }
        if (filters.createdTo) {
            qb.andWhere('vendor.createdAt <= :createdTo', { createdTo: new Date(filters.createdTo) });
        }

        if (filters.search) {
            qb.andWhere(
                '(vendor.vendorCode ILIKE :search OR vendor.companyName ILIKE :search OR vendor.PAN ILIKE :search OR vendor.GSTIN ILIKE :search OR vendor.Email ILIKE :search)',
                { search: `%${filters.search}%` }
            );
        }

        return qb;
    }

    /**
     * Executes filters and retrieves matching vendor lists.
     */
    async search(filters: VendorSearchDto): Promise<Vendor[]> {
        const qb = this.createSearchQuery(filters);

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`vendor.${sortBy}`, sortOrder);

        return qb.getMany();
    }

    /**
     * Paginated vendor search.
     */
    async paginate(filters: VendorSearchDto): Promise<{ data: Vendor[]; total: number; page: number; limit: number }> {
        const qb = this.createSearchQuery(filters);
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 20;
        const skip = (page - 1) * limit;

        const sortBy = filters.sortBy ?? 'createdAt';
        const sortOrder = filters.sortOrder ?? 'DESC';
        qb.orderBy(`vendor.${sortBy}`, sortOrder);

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
