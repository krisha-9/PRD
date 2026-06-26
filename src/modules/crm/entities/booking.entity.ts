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
import { Negotiation } from './negotiation.entity';
import { BookingStatus } from '../enums/booking-status.enum';

@Entity('bookings')
@Index('idx_bookings_booking_number', ['bookingNumber'], { unique: true })
@Index('idx_bookings_lead_id', ['leadId'])
@Index('idx_bookings_project_id', ['projectId'])
@Index('idx_bookings_unit_id', ['unitId'])
@Index('idx_bookings_status', ['bookingStatus'])
export class Booking {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    leadId!: string;

    @ManyToOne(() => Lead, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'leadId' })
    lead!: Lead;

    @Column('uuid', {
        nullable: true,
    })
    negotiationId?: string;

    @ManyToOne(() => Negotiation, {
        onDelete: 'SET NULL',
        nullable: true,
    })
    @JoinColumn({ name: 'negotiationId' })
    negotiation?: Negotiation;

    @Column({
        unique: true,
        length: 50,
    })
    bookingNumber!: string;

    @Column({
        type: 'enum',
        enum: BookingStatus,
        default: BookingStatus.PENDING,
    })
    bookingStatus!: BookingStatus;

    @Column('uuid', {
        nullable: true,
    })
    projectId?: string;

    @Column('uuid', {
        nullable: true,
    })
    unitId?: string;

    @Column({
        nullable: true,
        type: 'numeric',
        precision: 15,
        scale: 2,
    })
    tokenAmount?: number;

    @Column({
        type: 'timestamp',
    })
    bookingDate!: Date;

    @Column({
        nullable: true,
        type: 'text',
    })
    remarks?: string;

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
