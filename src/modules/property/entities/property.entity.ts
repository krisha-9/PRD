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
import { Unit } from '../../crm/entities/unit.entity';
import { Customer } from '../../crm/entities/customer.entity';
import { Room } from './room.entity';
import { PropertyStatus } from '../enums/property-status.enum';

@Entity('properties')
export class Property {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_properties_code', { unique: true })
    @Column({ length: 100, unique: true })
    propertyCode!: string;

    @Column({ type: 'timestamp', nullable: true })
    possessionDate?: Date | null;

    @Column({
        type: 'enum',
        enum: PropertyStatus,
        default: PropertyStatus.VACANT,
    })
    status!: PropertyStatus;

    @Index('idx_properties_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_properties_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_properties_project_id')
    @Column('uuid')
    projectId!: string;

    @ManyToOne(() => Project, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'projectId' })
    project!: Project;

    @Index('idx_properties_unit_id')
    @Column('uuid')
    unitId!: string;

    @ManyToOne(() => Unit, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'unitId' })
    unit!: Unit;

    @Index('idx_properties_owner_id')
    @Column('uuid', { nullable: true })
    ownerId?: string | null;

    @ManyToOne(() => Customer, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'ownerId' })
    owner?: Customer | null;

    @Index('idx_properties_room_id')
    @Column('uuid', { nullable: true })
    roomId?: string | null;

    @ManyToOne(() => Room, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'roomId' })
    room?: Room | null;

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
