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
import { Property } from './property.entity';
import { PropertyAsset } from './property-asset.entity';
import { MaintenanceType } from '../enums/maintenance-type.enum';
import { MaintenanceStatus } from '../enums/maintenance-status.enum';

@Entity('maintenance_requests')
export class MaintenanceRequest {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_maintenance_requests_code', { unique: true })
    @Column({ length: 100, unique: true })
    requestCode!: string;

    @Column({ length: 255 })
    title!: string;

    @Column({ type: 'text' })
    description!: string;

    @Column({
        type: 'enum',
        enum: MaintenanceType,
        default: MaintenanceType.ROUTINE,
    })
    type!: MaintenanceType;

    @Column({
        type: 'enum',
        enum: MaintenanceStatus,
        default: MaintenanceStatus.SUBMITTED,
    })
    status!: MaintenanceStatus;

    @Column({ length: 50, default: 'MEDIUM' }) // e.g. LOW, MEDIUM, HIGH, URGENT
    priority!: string;

    @Index('idx_maintenance_requests_property_id')
    @Column('uuid', { nullable: true })
    propertyId?: string | null;

    @ManyToOne(() => Property, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'propertyId' })
    property?: Property | null;

    @Index('idx_maintenance_requests_asset_id')
    @Column('uuid', { nullable: true })
    assetId?: string | null;

    @ManyToOne(() => PropertyAsset, (asset) => asset.maintenanceRequests, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'assetId' })
    asset?: PropertyAsset | null;

    @Index('idx_maintenance_requests_reported_by_id')
    @Column('uuid')
    reportedById!: string;

    @Column({ type: 'timestamp', nullable: true })
    preferredScheduleStart?: Date | null;

    @Column({ type: 'timestamp', nullable: true })
    preferredScheduleEnd?: Date | null;

    @Column({ type: 'timestamp', nullable: true })
    scheduledDate?: Date | null;

    @Column({ type: 'timestamp', nullable: true })
    resolutionDate?: Date | null;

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
    estimatedCost?: number | null;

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
    actualCost?: number | null;

    @Column({ type: 'text', nullable: true })
    remarks?: string | null;

    @OneToMany('MaintenanceWorkOrder', 'maintenanceRequest')
    workOrders!: any[];

    @Index('idx_maintenance_requests_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_maintenance_requests_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_maintenance_requests_project_id')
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
