import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    Index,
} from 'typeorm';

@Entity('construction_kpi_snapshots')
@Index('idx_kpi_snapshots_project_date', ['projectId', 'snapshotDate'])
export class ConstructionKpiSnapshot {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    projectId!: string;

    @Column({ type: 'date' })
    snapshotDate!: string; // Format: 'YYYY-MM-DD'

    @Column({
        type: 'numeric',
        precision: 5,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    projectProgress!: number;

    @Column({
        type: 'numeric',
        precision: 4,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    spi!: number;

    @Column({
        type: 'numeric',
        precision: 4,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    cpi!: number;

    @Column({ type: 'integer', default: 0 })
    delayedMilestonesCount!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    procurementSpend!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    materialConsumption!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    costVariance!: number;

    @CreateDateColumn()
    createdAt!: Date;
}
