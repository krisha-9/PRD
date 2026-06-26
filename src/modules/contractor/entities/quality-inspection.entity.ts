import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    VersionColumn,
    ManyToOne,
    OneToMany,
    JoinColumn,
    Index,
    Check,
} from 'typeorm';
import { WorkOrder } from './work-order.entity';
import { QualityInspectionPhoto } from './quality-inspection-photo.entity';
import { InspectionStatus } from '../../finance/enums/inspection-status.enum';

@Entity('quality_inspections')
@Check('chk_quality_inspections_score', 'score >= 0 AND score <= 100')
export class QualityInspection {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_quality_inspections_work_order_id')
    @Column('uuid')
    workOrderId!: string;

    /**
     * The Work Order being inspected. An inspection maps to a single Work Order execution step.
     */
    @ManyToOne(() => WorkOrder, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'workOrderId' })
    workOrder!: WorkOrder;

    @Index('idx_quality_inspections_inspector_id')
    @Column('uuid')
    inspectorId!: string;

    @Index('idx_quality_inspections_date')
    @Column({ type: 'timestamp' })
    inspectionDate!: Date;

    /**
     * Score assigned to this inspection (range: 0.00 to 100.00).
     */
    @Index('idx_quality_inspections_score')
    @Column({
        type: 'numeric',
        precision: 5,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    score!: number;

    @Column({ type: 'text', nullable: true })
    remarks?: string | null;

    @Index('idx_quality_inspections_status')
    @Column({
        type: 'enum',
        enum: InspectionStatus,
        default: InspectionStatus.PENDING,
    })
    status!: InspectionStatus;

    /**
     * Latitude for GPS verification of the inspection location.
     */
    @Column({
        type: 'numeric',
        precision: 10,
        scale: 7,
        nullable: true,
        transformer: {
            to: (value: number | null) => value,
            from: (value: string | null) => value ? parseFloat(value) : null,
        },
    })
    latitude?: number | null;

    /**
     * Longitude for GPS verification of the inspection location.
     */
    @Column({
        type: 'numeric',
        precision: 10,
        scale: 7,
        nullable: true,
        transformer: {
            to: (value: number | null) => value,
            from: (value: string | null) => value ? parseFloat(value) : null,
        },
    })
    longitude?: number | null;

    @Column({ type: 'jsonb', nullable: true })
    metadata?: Record<string, any> | null;

    @VersionColumn()
    version!: number;

    @Column('uuid', { nullable: true })
    createdBy?: string | null;

    @Column('uuid', { nullable: true })
    updatedBy?: string | null;

    @Index('idx_quality_inspections_created_at')
    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;

    @OneToMany(() => QualityInspectionPhoto, (photo) => photo.qualityInspection)
    photos!: QualityInspectionPhoto[];
}
