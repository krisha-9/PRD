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

@Entity('resident_identities')
export class ResidentIdentity {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_res_identities_resident_id')
    @Column('uuid')
    residentId!: string;

    @ManyToOne(() => Resident, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'residentId' })
    resident!: Resident;

    @Index('idx_res_identities_type')
    @Column({ length: 100 })
    identityType!: string;

    @Index('idx_res_identities_number')
    @Column({ length: 100 })
    identityNumber!: string;

    @Column({ type: 'timestamp', nullable: true })
    expiryDate?: Date | null;

    @Column({ length: 500, nullable: true })
    documentUrl?: string | null;

    @Index('idx_res_identities_status')
    @Column({ length: 50, default: 'PENDING' })
    status!: string;

    @Index('idx_res_identities_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_res_identities_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_res_identities_project_id')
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
