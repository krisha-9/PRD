import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
    ManyToOne,
    JoinColumn,
} from 'typeorm';

import { Lead } from './lead.entity';
import { FollowUpType } from '../enums/follow-up-type.enum';
import { FollowUpStatus } from '../enums/follow-up-status.enum';

@Entity('follow_ups')
@Index('idx_follow_ups_lead_id', ['leadId'])
@Index('idx_follow_ups_assigned_user_id', ['assignedUserId'])
@Index('idx_follow_ups_status', ['status'])
@Index('idx_follow_ups_scheduled_at', ['scheduledAt'])
@Index('idx_follow_ups_created_at', ['createdAt'])
export class FollowUp {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    leadId!: string;

    @ManyToOne(() => Lead, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'leadId' })
    lead!: Lead;

    @Column('uuid')
    assignedUserId!: string;

    @Column({
        type: 'enum',
        enum: FollowUpType,
    })
    followUpType!: FollowUpType;

    @Column({
        type: 'enum',
        enum: FollowUpStatus,
        default: FollowUpStatus.PENDING,
    })
    status!: FollowUpStatus;

    @Column({
        type: 'timestamp',
    })
    scheduledAt!: Date;

    @Column({
        nullable: true,
        type: 'text',
    })
    remarks?: string;

    @Column({
        nullable: true,
        type: 'text',
    })
    outcome?: string;

    @Column({
        nullable: true,
        type: 'timestamp',
    })
    completedAt?: Date;

    @Column('uuid', {
        nullable: true,
    })
    createdBy?: string;

    @Column('uuid', {
        nullable: true,
    })
    updatedBy?: string;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
