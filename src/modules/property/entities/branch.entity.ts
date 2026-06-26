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

@Entity('branches')
export class Branch {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_branches_code', { unique: true })
    @Column({ length: 100, unique: true })
    code!: string;

    @Column({ length: 255 })
    name!: string;

    @Column({ type: 'text', nullable: true })
    description?: string;

    @Column({ type: 'boolean', default: true })
    isActive!: boolean;

    @Index('idx_branches_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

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
