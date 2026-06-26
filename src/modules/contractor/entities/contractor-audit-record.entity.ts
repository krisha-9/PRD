import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    ManyToOne,
    JoinColumn,
    Index,
} from 'typeorm';
import { Vendor } from '../../finance/entities/vendor.entity';
import { ContractorContract } from './contractor-contract.entity';
import { WorkOrder } from './work-order.entity';
import { Project } from '../../crm/entities/project.entity';

@Entity('contractor_audit_records')
export class ContractorAuditRecord {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_contractor_audit_corr_id')
    @Column({ length: 100, nullable: true })
    correlationId?: string | null;

    @Index('idx_contractor_audit_entity_id')
    @Column('uuid')
    entityId!: string;

    @Index('idx_contractor_audit_entity_type')
    @Column({ length: 100 })
    entityType!: string;

    @Index('idx_contractor_audit_vendor_id')
    @Column('uuid', { nullable: true })
    vendorId?: string | null;

    @ManyToOne(() => Vendor, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'vendorId' })
    vendor?: Vendor | null;

    @Index('idx_contractor_audit_contract_id')
    @Column('uuid', { nullable: true })
    contractId?: string | null;

    @ManyToOne(() => ContractorContract, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'contractId' })
    contract?: ContractorContract | null;

    @Index('idx_contractor_audit_work_order_id')
    @Column('uuid', { nullable: true })
    workOrderId?: string | null;

    @ManyToOne(() => WorkOrder, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'workOrderId' })
    workOrder?: WorkOrder | null;

    @Index('idx_contractor_audit_project_id')
    @Column('uuid', { nullable: true })
    projectId?: string | null;

    @ManyToOne(() => Project, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'projectId' })
    project?: Project | null;

    @Index('idx_contractor_audit_user_id')
    @Column('uuid', { nullable: true })
    userId?: string | null;

    @Index('idx_contractor_audit_action')
    @Column({ length: 100 })
    action!: string;

    /**
     * Stores entity snapshot before mutation (JSONB structure).
     */
    @Column({ type: 'jsonb', nullable: true })
    beforeState?: Record<string, any> | null;

    /**
     * Stores entity snapshot after mutation (JSONB structure).
     */
    @Column({ type: 'jsonb', nullable: true })
    afterState?: Record<string, any> | null;

    @Column({ length: 100, nullable: true })
    ipAddress?: string | null;

    @Column({ type: 'text', nullable: true })
    userAgent?: string | null;

    @Column({ type: 'jsonb', nullable: true })
    metadata?: Record<string, any> | null;

    @Index('idx_contractor_audit_occurred_at')
    @CreateDateColumn({ type: 'timestamp' })
    occurredAt!: Date;

    @CreateDateColumn()
    createdAt!: Date;
}
