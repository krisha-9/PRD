import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Check,
    Index,
} from 'typeorm';

@Entity('procurement_receipt_items')
@Index('idx_receipt_items_receipt_id', ['receiptId'])
@Check('chk_receipt_item_received_qty', '"receivedQuantity" <= "orderedQuantity"')
@Check('chk_receipt_item_total_qty', '"receivedQuantity" + "rejectedQuantity" <= "orderedQuantity"')
export class ProcurementReceiptItem {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    receiptId!: string;

    @Column('uuid')
    orderItemId!: string;

    @Column('uuid')
    materialId!: string;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 4,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    orderedQuantity!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 4,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    receivedQuantity!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 4,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    rejectedQuantity!: number;

    @Column({ type: 'text', nullable: true })
    remarks?: string | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
