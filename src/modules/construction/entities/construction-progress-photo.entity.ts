import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';

@Entity('construction_progress_photos')
@Index('idx_progress_photos_log_id', ['progressLogId'])
export class ConstructionProgressPhoto {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    progressLogId!: string;

    @Column({ length: 50 })
    storageProvider!: string;

    @Column({ length: 100 })
    bucket!: string;

    @Column({ length: 255 })
    key!: string;

    @Column({ length: 64, nullable: true })
    checksum?: string | null;

    @Column({
        type: 'numeric',
        precision: 10,
        scale: 7,
        nullable: true,
        transformer: {
            to: (value: number | null) => value,
            from: (value: string | null) => value ? parseFloat(value) : null,
        },
    })
    latitude?: number | null;

    @Column({
        type: 'numeric',
        precision: 10,
        scale: 7,
        nullable: true,
        transformer: {
            to: (value: number | null) => value,
            from: (value: string | null) => value ? parseFloat(value) : null,
        },
    })
    longitude?: number | null;

    @Column({ type: 'timestamp' })
    capturedAt!: Date;

    @Column('uuid')
    uploadedBy!: string;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
