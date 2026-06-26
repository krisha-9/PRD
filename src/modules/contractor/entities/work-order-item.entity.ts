import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    ManyToOne,
    JoinColumn,
    Index,
    Check,
} from 'typeorm';
import { WorkOrder } from './work-order.entity';

@Entity('work_order_items')
@Check('chk_work_order_item_quantities', '"quantity" >= 0 AND "completedQuantity" >= 0 AND "completedQuantity" <= "quantity"')
@Check('chk_work_order_item_financials', '"unitRate" >= 0 AND "totalAmount" >= 0')
export class WorkOrderItem {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_work_order_items_order_id')
    @Column('uuid')
    workOrderId!: string;

    @ManyToOne(() => WorkOrder, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'workOrderId' })
    workOrder!: WorkOrder;

    /**
     * Bill of Quantities (BOQ) identifier or item code from estimation.
     */
    @Index('idx_work_order_items_boq')
    @Column({ length: 255 })
    boqItem!: string;

    @Column({ type: 'text', nullable: true })
    description?: string | null;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    quantity!: number;

    @Column({ length: 50, nullable: true })
    unit?: string | null;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    unitRate!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    totalAmount!: number;

    /**
     * Track quantity completed out of estimated quantity.
     * Must be verified by Quality Inspection processes.
     */
    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        default: 0,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    completedQuantity!: number;

    @Column({ type: 'text', nullable: true })
    remarks?: string | null;

    @Column('uuid', { nullable: true })
    createdBy?: string | null;

    @Column('uuid', { nullable: true })
    updatedBy?: string | null;

    @Index('idx_work_order_items_created_at')
    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
