import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';
import { ProgressApprovalStatus } from '../enums/progress-approval-status.enum';

@Entity('construction_progress_logs')
@Index('idx_progress_logs_milestone_id', ['milestoneId'])
@Index('idx_progress_logs_status', ['approvalStatus'])
export class ConstructionProgressLog {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    milestoneId!: string;

    @Column('uuid')
    recordedBy!: string;

    @Column({ type: 'timestamp' })
    recordedAt!: Date;

    @Column({
        type: 'numeric',
        precision: 5,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    completionPercentage!: number;

    @Column({
        type: 'enum',
        enum: ProgressApprovalStatus,
        default: ProgressApprovalStatus.PENDING,
    })
    approvalStatus!: ProgressApprovalStatus;

    @Column('uuid', { nullable: true })
    approvedBy?: string | null;

    @Column({ type: 'timestamp', nullable: true })
    approvedAt?: Date | null;

    @Column('uuid', { nullable: true })
    rejectedBy?: string | null;

    @Column({ type: 'timestamp', nullable: true })
    rejectedAt?: Date | null;

    @Column({ type: 'text', nullable: true })
    approvalRemarks?: string | null;

    @Column({ type: 'text', nullable: true })
    engineerNotes?: string | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
