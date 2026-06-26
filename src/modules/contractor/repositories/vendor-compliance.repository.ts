import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { BaseRepository } from '../../../core/auth/repositories/base.repository';
import { VendorComplianceDocument } from '../entities/vendor-compliance-document.entity';

@Injectable()
export class VendorComplianceRepository extends BaseRepository<VendorComplianceDocument> {
    constructor(private readonly dataSource: DataSource) {
        super(dataSource.getRepository(VendorComplianceDocument));
    }

    async findByVendor(vendorId: string): Promise<VendorComplianceDocument[]> {
        return this.repository.find({
            where: { vendorId },
        });
    }
}
