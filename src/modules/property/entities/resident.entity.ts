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
import { Property } from './property.entity';
import { Customer } from '../../crm/entities/customer.entity';
import { ResidentStatus } from '../enums/resident-status.enum';
import { ResidentType } from '../enums/resident-type.enum';

@Entity('residents')
export class Resident {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_residents_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_residents_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_residents_project_id')
    @Column('uuid')
    projectId!: string;

    @ManyToOne(() => Project, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'projectId' })
    project!: Project;

    @Index('idx_residents_property_id')
    @Column('uuid')
    propertyId!: string;

    @ManyToOne(() => Property, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'propertyId' })
    property!: Property;

    @Index('idx_residents_customer_id')
    @Column('uuid', { nullable: true })
    customerId?: string | null;

    @ManyToOne(() => Customer, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'customerId' })
    customer?: Customer | null;

    @Index('idx_residents_type')
    @Column({
        type: 'enum',
        enum: ResidentType,
        default: ResidentType.TENANT_RESIDENT,
    })
    residentType!: ResidentType;

    @Index('idx_residents_status')
    @Column({
        type: 'enum',
        enum: ResidentStatus,
        default: ResidentStatus.ACTIVE,
    })
    status!: ResidentStatus;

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
    digitalWalletBalance!: number;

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
