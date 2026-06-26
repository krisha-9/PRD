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
import { MilestoneStatus } from '../enums/milestone-status.enum';
import { DependencyType } from '../enums/dependency-type.enum';
import { DelayReason } from '../enums/delay-reason.enum';

@Entity('construction_project_milestones')
@Index('idx_milestones_project_id', ['projectId'])
@Index('idx_milestones_parent_id', ['parentMilestoneId'])
@Index('idx_milestones_status', ['status'])
export class ConstructionProjectMilestone {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    projectId!: string;

    @Column('uuid', { nullable: true })
    parentMilestoneId?: string | null;

    @Column('uuid', { nullable: true })
    predecessorMilestoneId?: string | null;

    @Column({
        type: 'enum',
        enum: DependencyType,
        nullable: true,
    })
    dependencyType?: DependencyType | null;

    @Column({ length: 255 })
    milestoneName!: string;

    @Column({ type: 'text', nullable: true })
    description?: string | null;

    @Column({ type: 'integer', default: 0 })
    sortOrder!: number;

    @Column({ type: 'integer', default: 0 })
    level!: number;

    @Column({ type: 'timestamp' })
    startDate!: Date;

    @Column({ type: 'timestamp' })
    endDate!: Date;

    @Column({ type: 'timestamp', nullable: true })
    actualCompletionDate?: Date | null;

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
    plannedCompletionPercentage!: number;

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
    actualCompletionPercentage!: number;

    @Column({
        type: 'numeric',
        precision: 6,
        scale: 2,
        default: 1.0,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 1.0,
        },
    })
    progressWeight!: number;

    @Column({
        type: 'enum',
        enum: MilestoneStatus,
        default: MilestoneStatus.PENDING,
    })
    status!: MilestoneStatus;

    @Column({
        type: 'enum',
        enum: DelayReason,
        nullable: true,
    })
    delayReason?: DelayReason | null;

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
    costEstimation!: number;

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
