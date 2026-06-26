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
import { ConstructionMaterial } from '../../construction/entities/construction-material.entity';

@Entity('facility_stock_adjustments')
export class StockAdjustment {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_fac_stock_adjustments_code', { unique: true })
    @Column({ length: 100, unique: true })
    adjustmentCode!: string;

    @Index('idx_fac_stock_adjustments_warehouse_id')
    @Column('uuid')
    warehouseId!: string;

    @Index('idx_fac_stock_adjustments_material_id')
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
    quantityAdjusted!: number; // Positive = add, Negative = subtract

    @Column({ length: 255 }) // e.g. SHRINKAGE, DAMAGE, CORRECTION, INITIAL_STOCK
    reason!: string;

    @Index('idx_fac_stock_adjustments_adjusted_by')
    @Column('uuid')
    adjustedById!: string;

    @Column({ type: 'timestamp' })
    adjustedAt!: Date;

    @Column({ type: 'text', nullable: true })
    remarks?: string | null;

    @Index('idx_fac_stock_adjustments_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_fac_stock_adjustments_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_fac_stock_adjustments_project_id')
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
