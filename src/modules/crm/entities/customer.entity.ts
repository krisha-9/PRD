import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
    OneToOne,
    JoinColumn,
} from 'typeorm';

import { Lead } from './lead.entity';
import { Booking } from './booking.entity';
import { CustomerStatus } from '../enums/customer-status.enum';

@Entity('customers')
@Index('idx_customers_customer_code', ['customerCode'], { unique: true })
@Index('idx_customers_lead_id', ['leadId'])
@Index('idx_customers_booking_id', ['bookingId'])
@Index('idx_customers_email', ['email'])
@Index('idx_customers_phone', ['phone'])
export class Customer {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid', { unique: true })
    leadId!: string;

    @OneToOne(() => Lead, {
        onDelete: 'RESTRICT',
    })
    @JoinColumn({ name: 'leadId' })
    lead!: Lead;

    @Column('uuid', { unique: true })
    bookingId!: string;

    @OneToOne(() => Booking, {
        onDelete: 'RESTRICT',
    })
    @JoinColumn({ name: 'bookingId' })
    booking!: Booking;

    @Column({
        unique: true,
        length: 50,
    })
    customerCode!: string;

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
        type: 'timestamp',
    })
    customerSince!: Date;

    @Column({
        type: 'timestamp',
    })
    convertedAt!: Date;

    @Column({
        type: 'enum',
        enum: CustomerStatus,
        default: CustomerStatus.ACTIVE,
    })
    status!: CustomerStatus;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
