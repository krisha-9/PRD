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
import { OwnershipStatus } from '../../crm/enums/ownership-status.enum';
import { OwnershipType } from '../../crm/enums/ownership-type.enum';

@Entity('property_ownership_history')
export class PropertyOwnershipHistory {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_prop_owner_hist_property_id')
    @Column('uuid')
    propertyId!: string;

    @ManyToOne(() => Property, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'propertyId' })
    property!: Property;

    @Index('idx_prop_owner_hist_customer_id')
    @Column('uuid')
    customerId!: string;

    @ManyToOne(() => Customer, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'customerId' })
    customer!: Customer;

    @Column({
        type: 'enum',
        enum: OwnershipType,
        default: OwnershipType.PRIMARY,
    })
    ownershipType!: OwnershipType;

    @Column({
        type: 'enum',
        enum: OwnershipStatus,
        default: OwnershipStatus.ACTIVE,
    })
    ownershipStatus!: OwnershipStatus;

    @Column({ type: 'timestamp' })
    ownershipStartDate!: Date;

    @Column({ type: 'timestamp', nullable: true })
    ownershipEndDate?: Date | null;

    @Column({ type: 'text', nullable: true })
    remarks?: string | null;

    @Index('idx_prop_owner_hist_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_prop_owner_hist_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_prop_owner_hist_project_id')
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
