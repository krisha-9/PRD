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
import { MaintenanceType } from '../enums/maintenance-type.enum';

@Entity('facility_sla_rules')
export class SlaRule {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ length: 50 }) // e.g. LOW, MEDIUM, HIGH, URGENT
    priority!: string;

    @Column({
        type: 'enum',
        enum: MaintenanceType,
        nullable: true,
    })
    maintenanceType?: MaintenanceType | null;

    @Column({ type: 'integer' })
    responseTimeLimitMinutes!: number;

    @Column({ type: 'integer' })
    resolutionTimeLimitMinutes!: number;

    @Column({ length: 255, nullable: true })
    escalationEmail?: string | null;

    @Column({ length: 50, default: 'ACTIVE' }) // e.g. ACTIVE, INACTIVE
    status!: string;

    @Index('idx_fac_sla_rules_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_fac_sla_rules_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_fac_sla_rules_project_id')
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
