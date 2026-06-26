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
    Check,
} from 'typeorm';
import { Organization } from './organization.entity';
import { Branch } from './branch.entity';
import { Project } from '../../crm/entities/project.entity';
import { Property } from './property.entity';
import { Resident } from './resident.entity';
import { LeaseStatus } from '../enums/lease-status.enum';

@Entity('lease_agreements')
@Check('chk_lease_agreement_dates', '"startDate" <= "endDate"')
@Check('chk_lease_agreement_rent', '"rentAmount" >= 0')
@Check('chk_lease_agreement_deposit', '"securityDeposit" >= 0')
export class LeaseAgreement {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_lease_agreements_number', { unique: true })
    @Column({ length: 100, unique: true })
    leaseNumber!: string;

    @Index('idx_lease_agreements_property_id')
    @Column('uuid')
    propertyId!: string;

    @ManyToOne(() => Property, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'propertyId' })
    property!: Property;

    @Index('idx_lease_agreements_resident_id')
    @Column('uuid')
    residentId!: string;

    @ManyToOne(() => Resident, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'residentId' })
    resident!: Resident;

    @Column({ type: 'timestamp' })
    startDate!: Date;

    @Column({ type: 'timestamp' })
    endDate!: Date;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    rentAmount!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        default: 0.00,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    securityDeposit!: number;

    @Column({ type: 'int', default: 1 })
    paymentDueDay!: number;

    @Index('idx_lease_agreements_status')
    @Column({
        type: 'enum',
        enum: LeaseStatus,
        default: LeaseStatus.DRAFT,
    })
    status!: LeaseStatus;

    @Column({ type: 'text', nullable: true })
    termsConditions?: string | null;

    @Column({ length: 500, nullable: true })
    documentUrl?: string | null;

    @Index('idx_lease_agreements_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_lease_agreements_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_lease_agreements_project_id')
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
