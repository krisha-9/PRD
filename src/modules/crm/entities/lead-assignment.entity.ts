import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    Index,
    ManyToOne,
    JoinColumn,
} from 'typeorm';

import { Lead } from './lead.entity';
import { AssignmentType } from '../enums/assignment-type.enum';

@Entity('lead_assignments')
@Index('idx_lead_assignments_lead_id', ['leadId'])
@Index('idx_lead_assignments_assigned_to', ['assignedToUserId'])
@Index('idx_lead_assignments_assigned_at', ['assignedAt'])
@Index('idx_lead_assignments_type', ['assignmentType'])
export class LeadAssignment {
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
    assignedToUserId!: string;

    @Column('uuid')
    assignedByUserId!: string;

    @Column('uuid', {
        nullable: true,
    })
    teamId?: string;

    @Column({
        type: 'enum',
        enum: AssignmentType,
    })
    assignmentType!: AssignmentType;

    @Column({
        nullable: true,
        type: 'text',
    })
    assignmentReason?: string;

    @Column('uuid', {
        nullable: true,
    })
    previousAssignedUserId?: string;

    @Column({
        type: 'timestamp',
    })
    assignedAt!: Date;

    @CreateDateColumn()
    createdAt!: Date;
}
