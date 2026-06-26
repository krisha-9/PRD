import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';

@Entity('procurement_receipts')
@Index('idx_receipts_order_id', ['orderId'])
export class ProcurementReceipt {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    orderId!: string;

    @Column('uuid')
    receivedBy!: string;

    @Column({ type: 'timestamp' })
    receivedDate!: Date;

    @Column({ type: 'text', nullable: true })
    remarks?: string | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
