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
import { NegotiationStatus } from '../enums/negotiation-status.enum';

@Entity('negotiations')
@Index('idx_negotiations_lead_id', ['leadId'])
@Index('idx_negotiations_assigned_user_id', ['assignedUserId'])
@Index('idx_negotiations_status', ['status'])
@Index('idx_negotiations_created_at', ['createdAt'])
export class Negotiation {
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
        enum: NegotiationStatus,
        default: NegotiationStatus.OPEN,
    })
    status!: NegotiationStatus;

    @Column({
        nullable: true,
        type: 'numeric',
        precision: 15,
        scale: 2,
    })
    expectedValue?: number;

    @Column({
        nullable: true,
        type: 'numeric',
        precision: 15,
        scale: 2,
    })
    offeredValue?: number;

    @Column({
        nullable: true,
        type: 'numeric',
        precision: 15,
        scale: 2,
    })
    discountAmount?: number;

    @Column({
        nullable: true,
        type: 'numeric',
        precision: 5,
        scale: 2,
    })
    discountPercentage?: number;

    @Column({
        nullable: true,
        type: 'numeric',
        precision: 15,
        scale: 2,
    })
    customerBudget?: number;

    @Column({
        nullable: true,
        type: 'text',
    })
    notes?: string;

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
