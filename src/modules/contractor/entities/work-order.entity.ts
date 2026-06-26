import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    VersionColumn,
    ManyToOne,
    OneToMany,
    JoinColumn,
    Index,
} from 'typeorm';
import { Vendor } from '../../finance/entities/vendor.entity';
import { Project } from '../../crm/entities/project.entity';
import { ConstructionProjectMilestone } from '../../construction/entities/construction-project-milestone.entity';
import { ContractorContract } from './contractor-contract.entity';
import { WorkOrderStatus } from '../../finance/enums/work-order-status.enum';

@Entity('work_orders')
export class WorkOrder {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_work_orders_number_unique', { unique: true })
    @Column({ length: 50 })
    workOrderNumber!: string;

    @Index('idx_work_orders_parent_id')
    @Column('uuid', { nullable: true })
    parentWorkOrderId?: string | null;

    @ManyToOne(() => WorkOrder, (wo) => wo.childWorkOrders, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'parentWorkOrderId' })
    parentWorkOrder?: WorkOrder | null;

    @OneToMany(() => WorkOrder, (wo) => wo.parentWorkOrder)
    childWorkOrders!: WorkOrder[];

    @Column({ type: 'integer', default: 1 })
    workOrderVersion!: number;

    @Index('idx_work_orders_project_id')
    @Column('uuid')
    projectId!: string;

    @ManyToOne(() => Project, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'projectId' })
    project!: Project;

    @Index('idx_work_orders_milestone_id')
    @Column('uuid')
    milestoneId!: string;

    @ManyToOne(() => ConstructionProjectMilestone, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'milestoneId' })
    milestone!: ConstructionProjectMilestone;

    @Index('idx_work_orders_vendor_id')
    @Column('uuid')
    vendorId!: string;

    @ManyToOne(() => Vendor, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'vendorId' })
    vendor!: Vendor;

    @Index('idx_work_orders_contract_id')
    @Column('uuid')
    contractId!: string;

    @ManyToOne(() => ContractorContract, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'contractId' })
    contract!: ContractorContract;

    @Column({ type: 'text' })
    scope!: string;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    estimatedCost!: number;

    @Column('uuid', { nullable: true })
    approvedBy?: string | null;

    @Index('idx_work_orders_approved_at')
    @Column({ type: 'timestamp', nullable: true })
    approvedAt?: Date | null;

    @Column('uuid', { nullable: true })
    completedBy?: string | null;

    @Index('idx_work_orders_completed_at')
    @Column({ type: 'timestamp', nullable: true })
    completedAt?: Date | null;

    @Index('idx_work_orders_status')
    @Column({
        type: 'enum',
        enum: WorkOrderStatus,
        default: WorkOrderStatus.DRAFT,
    })
    status!: WorkOrderStatus;

    @VersionColumn()
    version!: number;

    @Column('uuid', { nullable: true })
    createdBy?: string | null;

    @Column('uuid', { nullable: true })
    updatedBy?: string | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;

    @Column({ type: 'jsonb', nullable: true })
    metadata?: Record<string, any> | null;
}
