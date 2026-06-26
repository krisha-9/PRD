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
import { Organization } from './organization.entity';
import { Branch } from './branch.entity';
import { Project } from '../../crm/entities/project.entity';
import { MaintenanceRequest } from './maintenance-request.entity';
import { Vendor } from '../../finance/entities/vendor.entity';
import { MaintenanceWorkOrderStatus } from '../enums/maintenance-work-order-status.enum';

@Entity('maintenance_work_orders')
export class MaintenanceWorkOrder {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_maintenance_work_orders_code', { unique: true })
    @Column({ length: 100, unique: true })
    workOrderCode!: string;

    @Index('idx_maintenance_work_orders_request_id')
    @Column('uuid')
    maintenanceRequestId!: string;

    @ManyToOne(() => MaintenanceRequest, (req) => req.workOrders, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'maintenanceRequestId' })
    maintenanceRequest!: MaintenanceRequest;

    @Index('idx_maintenance_work_orders_assigned_to')
    @Column('uuid', { nullable: true })
    assignedToId?: string | null;

    @Index('idx_maintenance_work_orders_vendor_id')
    @Column('uuid', { nullable: true })
    vendorId?: string | null;

    @ManyToOne(() => Vendor, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'vendorId' })
    vendor?: Vendor | null;

    @Column({ type: 'timestamp', nullable: true })
    scheduledDate?: Date | null;

    @Column({ type: 'timestamp', nullable: true })
    startDate?: Date | null;

    @Column({ type: 'timestamp', nullable: true })
    endDate?: Date | null;

    @Column({ type: 'timestamp', nullable: true })
    completedDate?: Date | null;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        nullable: true,
        transformer: {
            to: (value: number | null) => value,
            from: (value: string | null) => value ? parseFloat(value) : null,
        },
    })
    estimatedLaborCost?: number | null;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        nullable: true,
        transformer: {
            to: (value: number | null) => value,
            from: (value: string | null) => value ? parseFloat(value) : null,
        },
    })
    estimatedMaterialCost?: number | null;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        nullable: true,
        transformer: {
            to: (value: number | null) => value,
            from: (value: string | null) => value ? parseFloat(value) : null,
        },
    })
    actualLaborCost?: number | null;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        nullable: true,
        transformer: {
            to: (value: number | null) => value,
            from: (value: string | null) => value ? parseFloat(value) : null,
        },
    })
    actualMaterialCost?: number | null;

    @Column({
        type: 'enum',
        enum: MaintenanceWorkOrderStatus,
        default: MaintenanceWorkOrderStatus.DRAFT,
    })
    status!: MaintenanceWorkOrderStatus;

    @Column({ length: 50, default: 'MEDIUM' }) // e.g. LOW, MEDIUM, HIGH, URGENT
    priority!: string;

    @Column({ type: 'text', nullable: true })
    instructions?: string | null;

    @Column({ type: 'text', nullable: true })
    remarks?: string | null;

    @OneToMany('MaintenanceLog', 'workOrder')
    logs!: any[];

    @OneToMany('MaintenanceMaterial', 'workOrder')
    materials!: any[];

    @Index('idx_maintenance_work_orders_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_maintenance_work_orders_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_maintenance_work_orders_project_id')
    @Column('uuid')
    projectId!: string;

    @ManyToOne(() => Project, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'projectId' })
    project!: Project;

    @VersionColumn()
    version!: number;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;

    @Column('uuid', { nullable: true })
    createdBy?: string | null;

    @Column('uuid', { nullable: true })
    updatedBy?: string | null;

    @Column('uuid', { nullable: true })
    deletedBy?: string | null;

    @Column({ type: 'text', nullable: true })
    deleteReason?: string | null;
}
