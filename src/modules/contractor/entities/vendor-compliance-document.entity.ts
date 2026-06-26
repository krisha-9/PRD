import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    ManyToOne,
    JoinColumn,
    Index,
} from 'typeorm';
import { Vendor } from '../../finance/entities/vendor.entity';

@Entity('vendor_compliance_documents')
export class VendorComplianceDocument {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_vendor_compliance_doc_vendor_id')
    @Column('uuid')
    vendorId!: string;

    @ManyToOne(() => Vendor, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'vendorId' })
    vendor!: Vendor;

    @Index('idx_vendor_compliance_doc_type')
    @Column({ length: 100 })
    documentType!: string;

    @Column({ length: 255 })
    checksumSHA256!: string;

    @Column({ length: 100 })
    storageProvider!: string;

    @Column({ length: 255 })
    storageBucket!: string;

    @Column({ length: 500 })
    storageKey!: string;

    @Index('idx_vendor_compliance_doc_expiry')
    @Column({ type: 'timestamp' })
    expiryDate!: Date;

    @Column({ type: 'integer', default: 1 })
    version!: number;

    @Index('idx_vendor_compliance_doc_status')
    @Column({ length: 50, default: 'ACTIVE' })
    status!: string;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
