import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
    Check,
} from 'typeorm';

@Entity('customer_ledgers')
@Index('idx_customer_ledgers_customer_id', ['customerId'])
@Index('idx_customer_ledgers_booking_id', ['bookingId'])
@Check(`"total_amount" >= 0`)
@Check(`"amount_received" >= 0`)
@Check(`"pending_amount" >= 0`)
@Check(`"pending_amount" = "total_amount" - "amount_received"`)
export class CustomerLedger {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid', {
        unique: true,
        name: 'customer_id',
    })
    customerId!: string;

    @Column('uuid', {
        unique: true,
        name: 'booking_id',
    })
    bookingId!: string;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        name: 'total_amount',
    })
    totalAmount!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        name: 'amount_received',
    })
    amountReceived!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        name: 'pending_amount',
    })
    pendingAmount!: number;

    @Column({
        nullable: true,
        type: 'timestamp',
        name: 'last_payment_date',
    })
    lastPaymentDate?: Date | null;

    @Column({
        length: 50,
    })
    status!: string;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
