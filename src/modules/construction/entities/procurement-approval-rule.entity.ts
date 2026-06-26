import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';

@Entity('procurement_approval_rules')
@Index('idx_approval_rules_active', ['active'])
export class ProcurementApprovalRule {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    minimumAmount!: number;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        transformer: {
            to: (value: number) => value,
            from: (value: string) => value ? parseFloat(value) : 0,
        },
    })
    maximumAmount!: number;

    @Column({ length: 50 })
    requiredRole!: string; // Role name (e.g. Project Manager, Construction Head, Finance Director)

    @Column({ type: 'integer', default: 1 })
    approvalLevel!: number; // Hierarchy level (e.g. level 1, level 2)

    @Column({ type: 'boolean', default: true })
    active!: boolean;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
