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

@Entity('facility_material_consumptions')
export class MaterialConsumption {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_fac_material_consumptions_work_order_id')
    @Column('uuid')
    workOrderId!: string;

    @ManyToOne(() => MaintenanceWorkOrder, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'workOrderId' })
    workOrder!: MaintenanceWorkOrder;

    @Index('idx_fac_material_consumptions_material_id')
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
    quantityConsumed!: number;

    @Index('idx_fac_material_consumptions_consumed_by')
    @Column('uuid')
    consumedById!: string;

    @Column({ type: 'timestamp' })
    consumedAt!: Date;

    @Index('idx_fac_material_consumptions_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_fac_material_consumptions_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_fac_material_consumptions_project_id')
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
