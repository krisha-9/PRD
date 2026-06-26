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
import { Vendor } from '../../finance/entities/vendor.entity';
import { Project } from '../../crm/entities/project.entity';
import { ContractStatus } from '../../finance/enums/contract-status.enum';

@Entity('contractor_contracts')
export class ContractorContract {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_contractor_contracts_number_unique', { unique: true })
    @Column({ length: 50 })
    contractNumber!: string;

    @Index('idx_contractor_contracts_parent_id')
    @Column('uuid', { nullable: true })
    parentContractId?: string | null;

    @ManyToOne(() => ContractorContract, (contract) => contract.childContracts, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'parentContractId' })
    parentContract?: ContractorContract | null;

    @OneToMany(() => ContractorContract, (contract) => contract.parentContract)
    childContracts!: ContractorContract[];

    @Column({ type: 'integer', default: 1 })
    contractVersion!: number;

    @Index('idx_contractor_contracts_vendor_id')
    @Column('uuid')
    vendorId!: string;

    @ManyToOne(() => Vendor, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'vendorId' })
    vendor!: Vendor;

    @Index('idx_contractor_contracts_project_id')
    @Column('uuid')
    projectId!: string;

    @ManyToOne(() => Project, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'projectId' })
    project!: Project;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    contractValue!: number;

    @Column({
        type: 'numeric',
        precision: 5,
        scale: 2,
        default: 0,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    retentionPercentage!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        default: 0,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    retentionAmount!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        default: 0,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    releasedRetention!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        default: 0,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    pendingRetention!: number;

    @Column({ type: 'text', nullable: true })
    paymentTerms?: string | null;

    @Index('idx_contractor_contracts_start_date')
    @Column({ type: 'timestamp' })
    startDate!: Date;

    @Index('idx_contractor_contracts_end_date')
    @Column({ type: 'timestamp' })
    endDate!: Date;

    @Column({ length: 255, nullable: true })
    digitalSignatureId?: string | null;

    @Column({ type: 'timestamp', nullable: true })
    signedAt?: Date | null;

    @Index('idx_contractor_contracts_status')
    @Column({
        type: 'enum',
        enum: ContractStatus,
        default: ContractStatus.DRAFT,
    })
    status!: ContractStatus;

    @VersionColumn()
    version!: number;

    @Column('uuid', { nullable: true })
    createdBy?: string | null;

    @Column('uuid', { nullable: true })
    updatedBy?: string | null;

    @Column('uuid', { nullable: true })
    approvedBy?: string | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
