import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';

import { LeadSource } from '../enums/lead-source.enum';
import { LeadStatus } from '../enums/lead-status.enum';
import { ConversionStatus } from '../enums/conversion-status.enum';

@Entity('leads')
@Index('idx_leads_lead_number', ['leadNumber'], { unique: true })
@Index('idx_leads_phone', ['phone'])
@Index('idx_leads_email', ['email'])
@Index('idx_leads_status', ['status'])
@Index('idx_leads_conversion_status', ['conversionStatus'])
@Index('idx_leads_source', ['source'])
@Index('idx_leads_assigned_to', ['assignedToUserId'])
@Index('idx_leads_owner', ['leadOwnerId'])
@Index('idx_leads_created_at', ['createdAt'])
export class Lead {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({
        length: 50,
    })
    leadNumber!: string;

    @Column({
        length: 100,
    })
    firstName!: string;

    @Column({
        nullable: true,
        length: 100,
    })
    lastName?: string;

    @Column({
        length: 255,
    })
    email!: string;

    @Column({
        length: 20,
    })
    phone!: string;

    @Column({
        type: 'enum',
        enum: LeadSource,
    })
    source!: LeadSource;

    @Column({
        type: 'enum',
        enum: LeadStatus,
        default: LeadStatus.NEW,
    })
    status!: LeadStatus;

    @Column('uuid', {
        nullable: true,
    })
    assignedToUserId?: string;

    @Column({
        nullable: true,
        type: 'timestamp',
    })
    assignedAt?: Date;

    @Column('uuid', {
        nullable: true,
    })
    assignedBy?: string;

    @Column('uuid', {
        nullable: true,
    })
    leadOwnerId?: string;

    @Column({
        nullable: true,
        length: 255,
    })
    projectInterested?: string;

    @Column({
        nullable: true,
        type: 'numeric',
        precision: 15,
        scale: 2,
    })
    budget?: number;

    @Column({
        nullable: true,
        type: 'text',
    })
    remarks?: string;

    @Column({
        nullable: true,
        type: 'jsonb',
    })
    metadata?: Record<string, any>;

    @Column({
        type: 'enum',
        enum: ConversionStatus,
        default: ConversionStatus.QUALIFIED,
    })
    conversionStatus!: ConversionStatus;

    @Column({
        nullable: true,
        type: 'timestamp',
    })
    convertedAt?: Date;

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
