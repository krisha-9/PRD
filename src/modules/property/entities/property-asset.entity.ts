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
import { Building } from './building.entity';
import { Floor } from './floor.entity';
import { Room } from './room.entity';
import { Property } from './property.entity';
import { AssetStatus } from '../enums/asset-status.enum';
import { DepreciationMethod } from '../enums/depreciation-method.enum';

@Entity('property_assets')
export class PropertyAsset {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_property_assets_code', { unique: true })
    @Column({ length: 100, unique: true })
    assetCode!: string;

    @Column({ length: 255 })
    name!: string;

    @Column({ type: 'text', nullable: true })
    description?: string | null;

    @Column({ length: 100 })
    category!: string;

    @Column({ length: 100, nullable: true })
    serialNumber?: string | null;

    @Column({ length: 100, nullable: true })
    modelNumber?: string | null;

    @Column({ length: 255, nullable: true })
    manufacturer?: string | null;

    @Column({ type: 'timestamp', nullable: true })
    installationDate?: Date | null;

    @Column({ type: 'timestamp', nullable: true })
    purchaseDate?: Date | null;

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
    purchaseCost?: number | null;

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
    currentValue?: number | null;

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
    salvageValue?: number | null;

    @Column({ type: 'int', nullable: true })
    usefulLifeMonths?: number | null;

    @Column({
        type: 'enum',
        enum: DepreciationMethod,
        nullable: true,
    })
    depreciationMethod?: DepreciationMethod | null;

    @Column({ type: 'timestamp', nullable: true })
    lastDepreciationDate?: Date | null;

    @Column({
        type: 'enum',
        enum: AssetStatus,
        default: AssetStatus.ACTIVE,
    })
    status!: AssetStatus;

    @Index('idx_property_assets_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_property_assets_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_property_assets_project_id')
    @Column('uuid')
    projectId!: string;

    @ManyToOne(() => Project, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'projectId' })
    project!: Project;

    @Index('idx_property_assets_building_id')
    @Column('uuid')
    buildingId!: string;

    @ManyToOne(() => Building, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'buildingId' })
    building!: Building;

    @Index('idx_property_assets_floor_id')
    @Column('uuid', { nullable: true })
    floorId?: string | null;

    @ManyToOne(() => Floor, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'floorId' })
    floor?: Floor | null;

    @Index('idx_property_assets_room_id')
    @Column('uuid', { nullable: true })
    roomId?: string | null;

    @ManyToOne(() => Room, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'roomId' })
    room?: Room | null;

    @Index('idx_property_assets_property_id')
    @Column('uuid', { nullable: true })
    propertyId?: string | null;

    @ManyToOne(() => Property, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'propertyId' })
    property?: Property | null;

    @OneToMany('AssetWarranty', 'asset')
    warranties!: any[];

    @OneToMany('AssetAMC', 'asset')
    amcs!: any[];

    @OneToMany('AssetInsurance', 'asset')
    insurances!: any[];

    @OneToMany('AssetCalibration', 'asset')
    calibrations!: any[];

    @OneToMany('MaintenanceRequest', 'asset')
    maintenanceRequests!: any[];

    @OneToMany('MaintenanceWorkOrder', 'asset')
    maintenanceWorkOrders!: any[];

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
