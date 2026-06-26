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

@Entity('asset_calibrations')
export class AssetCalibration {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_asset_calibrations_asset_id')
    @Column('uuid')
    assetId!: string;

    @ManyToOne(() => PropertyAsset, (asset) => asset.calibrations, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'assetId' })
    asset!: PropertyAsset;

    @Column({ type: 'timestamp' })
    calibrationDate!: Date;

    @Column({ type: 'timestamp' })
    dueDate!: Date;

    @Column({ length: 255 })
    calibratedBy!: string;

    @Column({ length: 100, nullable: true })
    certificateNumber?: string | null;

    @Column({ length: 50, nullable: true }) // e.g. PASS, FAIL
    result?: string | null;

    @Column({ type: 'text', nullable: true })
    remarks?: string | null;

    @Column({ length: 50, default: 'ACTIVE' })
    status!: string;

    @Index('idx_asset_calibrations_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_asset_calibrations_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_asset_calibrations_project_id')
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
