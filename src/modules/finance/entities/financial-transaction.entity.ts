import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';
import { TransactionType } from '../enums/transaction-type.enum';
import { TransactionStatus } from '../enums/transaction-status.enum';

@Entity('financial_transactions')
@Index('idx_financial_transactions_booking_id', ['bookingId'])
@Index('idx_financial_transactions_customer_id', ['customerId'])
@Index('idx_financial_transactions_status', ['transactionStatus'])
@Index('idx_financial_transactions_created_at', ['createdAt'])
@Index('idx_financial_transactions_idempotency', ['idempotencyKey'], { unique: true, where: 'deleted_at IS NULL' })
export class FinancialTransaction {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    bookingId!: string;

    @Column('uuid')
    customerId!: string;

    @Column({
        unique: true,
        length: 50,
        name: 'transaction_number',
    })
    transactionNumber!: string;

    @Column({
        type: 'enum',
        enum: TransactionType,
        name: 'transaction_type',
    })
    transactionType!: TransactionType;

    @Column({
        type: 'enum',
        enum: TransactionStatus,
        default: TransactionStatus.PENDING,
        name: 'transaction_status',
    })
    transactionStatus!: TransactionStatus;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        name: 'property_value',
    })
    propertyValue!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        name: 'white_amount',
    })
    whiteAmount!: number;

    @Column({
        nullable: true,
        type: 'varchar',
        length: 255,
        name: 'encrypted_cash_amount',
    })
    encryptedCashAmount?: string | null;

    @Column({
        type: 'numeric',
        precision: 5,
        scale: 2,
        name: 'cash_conversion_percentage',
    })
    cashConversionPercentage!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        name: 'converted_cash_amount',
    })
    convertedCashAmount!: number;

    @Column({
        nullable: true,
        type: 'text',
    })
    remarks?: string | null;

    @Column({
        type: 'varchar',
        length: 50,
        default: 'v1',
        name: 'encryption_version',
    })
    encryptionVersion!: string;

    @Column({
        type: 'varchar',
        length: 50,
        default: 'AES-256-GCM',
        name: 'encryption_algorithm',
    })
    encryptionAlgorithm!: string;

    @Column({
        type: 'varchar',
        length: 50,
        default: 'finance-key-v1',
        name: 'key_version',
    })
    keyVersion!: string;

    @Column({
        nullable: true,
        type: 'varchar',
        length: 255,
        name: 'idempotency_key',
    })
    idempotencyKey?: string | null;

    @Column('uuid', {
        nullable: true,
        name: 'approved_by',
    })
    approvedBy?: string | null;

    @Column({
        nullable: true,
        type: 'timestamp',
        name: 'approved_at',
    })
    approvedAt?: Date | null;

    @Column('uuid', {
        nullable: true,
        name: 'created_by',
    })
    createdBy?: string | null;

    @Column('uuid', {
        nullable: true,
        name: 'updated_by',
    })
    updatedBy?: string | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;

    // Transient (decrypted) field, not saved to DB
    cashAmount?: number | null;
}
