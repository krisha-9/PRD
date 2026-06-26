import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    VersionColumn,
    ManyToOne,
    JoinColumn,
    Index,
} from 'typeorm';
import { Organization } from './organization.entity';
import { Branch } from './branch.entity';
import { Project } from '../../crm/entities/project.entity';
import { MaintenanceWorkOrder } from './maintenance-work-order.entity';
import { MaintenanceWorkOrderStatus } from '../enums/maintenance-work-order-status.enum';

@Entity('maintenance_logs')
export class MaintenanceLog {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_maintenance_logs_work_order_id')
    @Column('uuid')
    workOrderId!: string;

    @ManyToOne(() => MaintenanceWorkOrder, (wo) => wo.logs, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'workOrderId' })
    workOrder!: MaintenanceWorkOrder;

    @Index('idx_maintenance_logs_logged_by')
    @Column('uuid')
    loggedById!: string;

    @Column({ type: 'timestamp' })
    logDate!: Date;

    @Column({ type: 'text' })
    activityDescription!: string;

    @Column({
        type: 'enum',
        enum: MaintenanceWorkOrderStatus,
    })
    statusBefore!: MaintenanceWorkOrderStatus;

    @Column({
        type: 'enum',
        enum: MaintenanceWorkOrderStatus,
    })
    statusAfter!: MaintenanceWorkOrderStatus;

    @Column({ type: 'integer', nullable: true })
    durationMinutes?: number | null;

    @Column({ type: 'text', nullable: true })
    remarks?: string | null;

    @Index('idx_maintenance_logs_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_maintenance_logs_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_maintenance_logs_project_id')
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
