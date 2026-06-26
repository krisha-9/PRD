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
import { ConstructionMaterial } from '../../construction/entities/construction-material.entity';

@Entity('facility_warehouse_issues')
export class WarehouseIssue {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_fac_warehouse_issues_code', { unique: true })
    @Column({ length: 100, unique: true })
    issueCode!: string;

    @Index('idx_fac_warehouse_issues_work_order_id')
    @Column('uuid')
    workOrderId!: string;

    @ManyToOne(() => MaintenanceWorkOrder, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'workOrderId' })
    workOrder!: MaintenanceWorkOrder;

    @Index('idx_fac_warehouse_issues_material_id')
    @Column('uuid')
    materialId!: string;

    @ManyToOne(() => ConstructionMaterial, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'materialId' })
    material!: ConstructionMaterial;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    quantityIssued!: number;

    @Index('idx_fac_warehouse_issues_warehouse_id')
    @Column('uuid')
    warehouseId!: string;

    @Index('idx_fac_warehouse_issues_issued_by')
    @Column('uuid')
    issuedById!: string;

    @Column({ type: 'timestamp' })
    issuedAt!: Date;

    @Column({ type: 'text', nullable: true })
    remarks?: string | null;

    @Index('idx_fac_warehouse_issues_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_fac_warehouse_issues_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_fac_warehouse_issues_project_id')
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
