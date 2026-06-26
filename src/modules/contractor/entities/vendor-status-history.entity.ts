import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    ManyToOne,
    JoinColumn,
    Index,
} from 'typeorm';
import { Vendor } from '../../finance/entities/vendor.entity';
import { VendorStatus } from '../../finance/enums/vendor-status.enum';

@Entity('vendor_status_history')
export class VendorStatusHistory {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_vendor_status_history_vendor_id')
    @Column('uuid')
    vendorId!: string;

    @ManyToOne(() => Vendor, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'vendorId' })
    vendor!: Vendor;

    @Index('idx_vendor_status_history_prev_status')
    @Column({
        type: 'enum',
        enum: VendorStatus,
    })
    previousStatus!: VendorStatus;

    @Index('idx_vendor_status_history_new_status')
    @Column({
        type: 'enum',
        enum: VendorStatus,
    })
    newStatus!: VendorStatus;

    @Index('idx_vendor_status_history_changed_by')
    @Column('uuid', { nullable: true })
    changedBy?: string | null;

    @Column({ type: 'text', nullable: true })
    reason?: string | null;

    @Column({ type: 'jsonb', nullable: true })
    metadata?: Record<string, any> | null;

    @Index('idx_vendor_status_history_correlation_id')
    @Column({ length: 100, nullable: true })
    correlationId?: string | null;

    @CreateDateColumn()
    createdAt!: Date;
}
