import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
    Check,
} from 'typeorm';

@Entity('approval_rules')
@Check('chk_approval_rules_amount', '"minAmount" >= 0 AND "maxAmount" >= "minAmount"')
@Check('chk_approval_rules_priority', 'priority >= 0')
export class ApprovalRule {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_approval_rules_min_amount')
    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    minAmount!: number;

    @Index('idx_approval_rules_max_amount')
    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    maxAmount!: number;

    @Index('idx_approval_rules_department')
    @Column({ length: 100, nullable: true })
    department?: string | null;

    @Index('idx_approval_rules_vendor_cat')
    @Column({ length: 100, nullable: true })
    vendorCategory?: string | null;

    @Index('idx_approval_rules_proj_type')
    @Column({ length: 100, nullable: true })
    projectType?: string | null;

    @Index('idx_approval_rules_emergency')
    @Column({ type: 'boolean', default: false })
    emergencyFlag!: boolean;

    @Index('idx_approval_rules_approver_role')
    @Column({ length: 100 })
    approverRole!: string;

    @Index('idx_approval_rules_priority')
    @Column({ type: 'integer', default: 0 })
    priority!: number;

    @Index('idx_approval_rules_is_active')
    @Column({ type: 'boolean', default: true })
    isActive!: boolean;

    @Column({ type: 'text', nullable: true })
    remarks?: string | null;

    @Column('uuid', { nullable: true })
    createdBy?: string | null;

    @Column('uuid', { nullable: true })
    updatedBy?: string | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
