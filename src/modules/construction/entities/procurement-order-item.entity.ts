import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';

@Entity('procurement_order_items')
@Index('idx_po_items_order_id', ['orderId'])
export class ProcurementOrderItem {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    orderId!: string;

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
    quantity!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    unitPrice!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    totalPrice!: number;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
