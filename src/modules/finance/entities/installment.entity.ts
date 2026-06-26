import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';
import { InstallmentStatus } from '../enums/installment-status.enum';

@Entity('installments')
@Index('idx_installments_ledger_id', ['ledgerId'])
@Index('idx_installments_due_date', ['dueDate'])
@Index('idx_installments_status', ['status'])
export class Installment {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid', { name: 'ledger_id' })
    ledgerId!: string;

    @Column({
        length: 50,
        name: 'installment_number',
    })
    installmentNumber!: string;

    @Column({
        type: 'timestamp',
        name: 'due_date',
    })
    dueDate!: Date;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
    })
    amount!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        default: 0,
        name: 'paid_amount',
    })
    paidAmount!: number;

    @Column({
        type: 'enum',
        enum: InstallmentStatus,
        default: InstallmentStatus.PENDING,
    })
    status!: InstallmentStatus;

    @Column({
        nullable: true,
        type: 'text',
    })
    remarks?: string | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
