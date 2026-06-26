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
import { PropertyAsset } from './property-asset.entity';

@Entity('asset_amcs')
export class AssetAMC {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_asset_amcs_asset_id')
    @Column('uuid')
    assetId!: string;

    @ManyToOne(() => PropertyAsset, (asset) => asset.amcs, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'assetId' })
    asset!: PropertyAsset;

    @Column({ length: 100 })
    amcNumber!: string;

    @Column({ length: 255 })
    providerName!: string;

    @Column({ type: 'timestamp' })
    startDate!: Date;

    @Column({ type: 'timestamp' })
    endDate!: Date;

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
    cost?: number | null;

    @Column({ length: 50 }) // e.g. MONTHLY, QUARTERLY, BI-ANNUAL, ANNUAL
    frequency!: string;

    @Column({ type: 'text', nullable: true })
    termsAndConditions?: string | null;

    @Column({ length: 100, nullable: true })
    contactPerson?: string | null;

    @Column({ length: 50, nullable: true })
    contactPhone?: string | null;

    @Column({ length: 255, nullable: true })
    contactEmail?: string | null;

    @Column({ length: 50, default: 'ACTIVE' })
    status!: string;

    @Index('idx_asset_amcs_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_asset_amcs_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_asset_amcs_project_id')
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
