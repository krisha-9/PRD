import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';

@Entity('handover_checklists')
@Index('idx_handover_checklists_possession_id', ['possessionId'])
export class HandoverChecklist {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    possessionId!: string;

    @Column({
        length: 255,
    })
    checklistItem!: string;

    @Column({
        type: 'boolean',
        default: false,
    })
    completed!: boolean;

    @Column('uuid', {
        nullable: true,
    })
    completedBy?: string | null;

    @Column({
        type: 'timestamp',
        nullable: true,
    })
    completedAt?: Date | null;

    @Column({
        type: 'text',
        nullable: true,
    })
    remarks?: string | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
