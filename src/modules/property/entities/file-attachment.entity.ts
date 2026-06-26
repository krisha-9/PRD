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

@Entity('file_attachments')
@Index('idx_file_attachments_entity', ['entityType', 'entityId'])
export class FileAttachment {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ length: 100 })
    entityType!: string;

    @Column('uuid')
    entityId!: string;

    @Column({ length: 255 })
    fileName!: string;

    @Column({ type: 'integer' })
    fileSize!: number;

    @Column({ length: 100 })
    mimeType!: string;

    @Column({ length: 50 })
    storageProvider!: string;

    @Column({ length: 255 })
    storageBucket!: string;

    @Column({ length: 500 })
    storageKey!: string;

    @Index('idx_file_attachments_checksum')
    @Column({ length: 64 })
    checksumSHA256!: string;

    @Index('idx_file_attachments_uploaded_by')
    @Column('uuid')
    uploadedBy!: string;

    @Column({ type: 'jsonb', nullable: true })
    metadata?: Record<string, any> | null;

    @Index('idx_file_attachments_organization_id')
    @Column('uuid')
    organizationId!: string;

    @ManyToOne(() => Organization, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'organizationId' })
    organization!: Organization;

    @Index('idx_file_attachments_branch_id')
    @Column('uuid')
    branchId!: string;

    @ManyToOne(() => Branch, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'branchId' })
    branch!: Branch;

    @Index('idx_file_attachments_project_id')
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
