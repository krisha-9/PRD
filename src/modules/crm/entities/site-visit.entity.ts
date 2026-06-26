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
import { SiteVisitStatus } from '../enums/site-visit-status.enum';
import { SiteVisitFeedback } from '../enums/site-visit-feedback.enum';

@Entity('site_visits')
@Index('idx_site_visits_lead_id', ['leadId'])
@Index('idx_site_visits_assigned_user_id', ['assignedUserId'])
@Index('idx_site_visits_visit_date', ['visitDate'])
@Index('idx_site_visits_status', ['status'])
@Index('idx_site_visits_created_at', ['createdAt'])
export class SiteVisit {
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

    @Column('uuid', {
        nullable: true,
    })
    projectId?: string;

    @Column({
        type: 'timestamp',
    })
    visitDate!: Date;

    @Column({
        type: 'enum',
        enum: SiteVisitStatus,
        default: SiteVisitStatus.SCHEDULED,
    })
    status!: SiteVisitStatus;

    @Column({
        type: 'enum',
        enum: SiteVisitFeedback,
        nullable: true,
    })
    feedback?: SiteVisitFeedback;

    @Column({
        nullable: true,
        type: 'text',
    })
    customerRemarks?: string;

    @Column({
        nullable: true,
        type: 'text',
    })
    salesRemarks?: string;

    @Column({
        type: 'boolean',
        default: false,
    })
    attended!: boolean;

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
