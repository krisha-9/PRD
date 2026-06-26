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
import { ProcurementStatus } from '../enums/procurement-status.enum';

@Entity('procurement_orders')
@Index('idx_po_project_id', ['projectId'])
@Index('idx_po_order_number', ['orderNumber'], { unique: true })
@Index('idx_po_status', ['status'])
export class ProcurementOrder {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    projectId!: string;

    @Column('uuid')
    vendorId!: string;

    @Column({ length: 255 })
    vendorName!: string;

    @Column({ length: 50, nullable: true })
    vendorGST?: string | null;

    @Column({ type: 'text', nullable: true })
    vendorAddress?: string | null;

    @Column({ length: 100, nullable: true })
    vendorContact?: string | null;

    @Column({ length: 50, unique: true })
    orderNumber!: string;

    @Column({
        type: 'enum',
        enum: ProcurementStatus,
        default: ProcurementStatus.DRAFT,
    })
    status!: ProcurementStatus;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        default: 0,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    totalAmount!: number;

    @Column({ type: 'integer', default: 1 })
    orderVersion!: number;

    @Column('uuid', { nullable: true })
    parentOrderId?: string | null;

    @Column({ type: 'text', nullable: true })
    remarks?: string | null;

    @Column({ type: 'text', nullable: true })
    approvalRemarks?: string | null;

    @Column('uuid', { nullable: true })
    approvedBy?: string | null;

    @Column({ type: 'timestamp', nullable: true })
    approvedAt?: Date | null;

    @Column('uuid', { nullable: true })
    rejectedBy?: string | null;

    @Column({ type: 'timestamp', nullable: true })
    rejectedAt?: Date | null;

    @Column('uuid', { nullable: true })
    createdBy?: string | null;

    @Column('uuid', { nullable: true })
    updatedBy?: string | null;

    @VersionColumn()
    version!: number;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
