import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    VersionColumn,
    Index,
} from 'typeorm';
import { VendorStatus } from '../enums/vendor-status.enum';
import { ComplianceStatus } from '../enums/compliance-status.enum';

@Entity('vendors')
@Index('idx_vendors_pan_unique', ['PAN'], { unique: true, where: 'deleted_at IS NULL' })
@Index('idx_vendors_gstin_unique', ['GSTIN'], { unique: true, where: 'deleted_at IS NULL' })
@Index('idx_vendors_email_unique', ['Email'], { unique: true, where: 'deleted_at IS NULL' })
export class Vendor {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ length: 50, unique: true })
    vendorCode!: string;

    @Column({ length: 255 })
    companyName!: string;

    @Column({ length: 50 })
    PAN!: string;

    @Column({ length: 50 })
    GSTIN!: string;

    @Column({ length: 255 })
    Email!: string;

    @Column({ type: 'text', nullable: true })
    Address?: string | null;

    @Column({ type: 'jsonb', nullable: true })
    ContactPersons?: Record<string, any>[] | null;

    @Column({ type: 'jsonb', nullable: true })
    BankDetails?: Record<string, any> | null;

    @Column({
        type: 'enum',
        enum: VendorStatus,
        default: VendorStatus.INACTIVE,
    })
    VendorStatus!: VendorStatus;

    @Column({
        type: 'enum',
        enum: ComplianceStatus,
        default: ComplianceStatus.NON_COMPLIANT,
    })
    ComplianceStatus!: ComplianceStatus;

    @Column({
        type: 'integer',
        default: 0,
    })
    VendorRiskScore!: number;

    @Column({
        type: 'numeric',
        precision: 3,
        scale: 2,
        default: 0,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    OverallRating!: number;

    @VersionColumn()
    version!: number;

    @Column('uuid', { nullable: true })
    createdBy?: string | null;

    @Column('uuid', { nullable: true })
    updatedBy?: string | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
