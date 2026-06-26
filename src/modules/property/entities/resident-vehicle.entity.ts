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
import { Resident } from './resident.entity';

@Entity('resident_vehicles')
export class ResidentVehicle {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_res_vehicles_resident_id')
    @Column('uuid')
    residentId!: string;

    @ManyToOne(() => Resident, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'residentId' })
    resident!: Resident;

    @Column({ length: 100 })
    make!: string;

    @Column({ length: 100 })
    model!: string;

    @Column({ type: 'int', nullable: true })
    year?: number | null;

    @Column({ length: 50, nullable: true })
    color?: string | null;

    @Index('idx_res_vehicles_license_plate')
    @Column({ length: 50 })
    licensePlate!: string;

    @Index('idx_res_vehicles_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_res_vehicles_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_res_vehicles_project_id')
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
