import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';

@Entity('milestone_documents')
@Index('idx_milestone_docs_milestone_id', ['milestoneId'])
export class MilestoneDocument {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    milestoneId!: string;

    @Column({ length: 255 })
    documentName!: string;

    @Column({ length: 100 })
    documentType!: string;

    @Column({ type: 'text' })
    documentUrl!: string;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
