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
import { Building } from './building.entity';
import { Zone } from './zone.entity';
import { Floor } from './floor.entity';

@Entity('rooms')
export class Room {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_rooms_code', { unique: true })
    @Column({ length: 100, unique: true })
    code!: string;

    @Column({ length: 255 })
    name!: string;

    @Column({ type: 'text', nullable: true })
    description?: string;

    @Column({ type: 'boolean', default: true })
    isActive!: boolean;

    @Index('idx_rooms_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_rooms_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_rooms_project_id')
    @Column('uuid')
    projectId!: string;

    @ManyToOne(() => Project, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'projectId' })
    project!: Project;

    @Index('idx_rooms_building_id')
    @Column('uuid')
    buildingId!: string;

    @ManyToOne(() => Building, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'buildingId' })
    building!: Building;

    @Index('idx_rooms_zone_id')
    @Column('uuid')
    zoneId!: string;

    @ManyToOne(() => Zone, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'zoneId' })
    zone!: Zone;

    @Index('idx_rooms_floor_id')
    @Column('uuid')
    floorId!: string;

    @ManyToOne(() => Floor, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'floorId' })
    floor!: Floor;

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
