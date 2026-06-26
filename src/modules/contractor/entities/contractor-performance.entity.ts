import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    VersionColumn,
    OneToOne,
    JoinColumn,
    Index,
} from 'typeorm';
import { Vendor } from '../../finance/entities/vendor.entity';

@Entity('contractor_performance')
export class ContractorPerformance {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_contractor_perf_vendor_id_unique', { unique: true })
    @Column('uuid')
    vendorId!: string;

    @OneToOne(() => Vendor, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'vendorId' })
    vendor!: Vendor;

    @Column({ type: 'integer', default: 0 })
    projectsCompleted!: number;

    @Column({ type: 'integer', default: 0 })
    projectsInProgress!: number;

    @Column({
        type: 'numeric',
        precision: 10,
        scale: 2,
        default: 0,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    averageDelay!: number;

    @Column({
        type: 'numeric',
        precision: 10,
        scale: 2,
        default: 0,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    costVariance!: number;

    @Column({ type: 'integer', default: 0 })
    safetyIncidents!: number;

    @Index('idx_contractor_perf_quality')
    @Column({
        type: 'numeric',
        precision: 5,
        scale: 2,
        default: 0,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    qualityScore!: number;

    @Column({
        type: 'numeric',
        precision: 5,
        scale: 2,
        default: 0,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    timelinessScore!: number;

    @Index('idx_contractor_perf_compliance')
    @Column({
        type: 'numeric',
        precision: 5,
        scale: 2,
        default: 0,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    complianceScore!: number;

    @Index('idx_contractor_perf_risk')
    @Column({
        type: 'numeric',
        precision: 5,
        scale: 2,
        default: 0,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    vendorRiskScore!: number;

    @Index('idx_contractor_perf_rating')
    @Column({
        type: 'numeric',
        precision: 5,
        scale: 2,
        default: 0,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    overallRating!: number;

    @Column({ type: 'timestamp', nullable: true })
    lastCalculatedAt?: Date | null;

    @Column({ type: 'jsonb', nullable: true })
    calculationMetadata?: Record<string, any> | null;

    @VersionColumn()
    version!: number;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;
}
