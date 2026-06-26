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

@Entity('floors')
export class Floor {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_floors_code', { unique: true })
    @Column({ length: 100, unique: true })
    code!: string;

    @Column({ type: 'integer' })
    levelNumber!: number;

    @Column({ type: 'boolean', default: true })
    isActive!: boolean;

    @Index('idx_floors_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_floors_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_floors_project_id')
    @Column('uuid')
    projectId!: string;

    @ManyToOne(() => Project, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'projectId' })
    project!: Project;

    @Index('idx_floors_building_id')
    @Column('uuid')
    buildingId!: string;

    @ManyToOne(() => Building, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'buildingId' })
    building!: Building;

    @Index('idx_floors_zone_id')
    @Column('uuid')
    zoneId!: string;

    @ManyToOne(() => Zone, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'zoneId' })
    zone!: Zone;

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
