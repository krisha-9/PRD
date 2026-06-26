import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    ManyToOne,
    JoinColumn,
    Index,
    Check,
} from 'typeorm';
import { QualityInspection } from './quality-inspection.entity';

@Entity('quality_inspection_photos')
@Check('chk_quality_inspection_photos_lat', 'latitude >= -90 AND latitude <= 90')
@Check('chk_quality_inspection_photos_lng', 'longitude >= -180 AND longitude <= 180')
export class QualityInspectionPhoto {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index('idx_quality_inspection_photos_inspection_id')
    @Column('uuid')
    qualityInspectionId!: string;

    /**
     * The inspection report that this photo belongs to.
     */
    @ManyToOne(() => QualityInspection, (inspection) => inspection.photos, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'qualityInspectionId' })
    qualityInspection!: QualityInspection;

    @Column({ length: 50 })
    storageProvider!: string;

    @Column({ length: 255 })
    storageBucket!: string;

    @Column({ length: 500 })
    storageKey!: string;

    /**
     * SHA256 Checksum of the image file to ensure payload integrity and prevent tamper/duplicates.
     */
    @Index('idx_quality_inspection_photos_checksum')
    @Column({ length: 64 })
    checksumSHA256!: string;

    /**
     * GPS Latitude coordinate recorded where the inspection photo was captured.
     */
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

    /**
     * GPS Longitude coordinate recorded where the inspection photo was captured.
     */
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

    @Index('idx_quality_inspection_photos_captured_at')
    @Column({ type: 'timestamp' })
    capturedAt!: Date;

    @Index('idx_quality_inspection_photos_uploaded_by')
    @Column('uuid')
    uploadedBy!: string;

    @Column({ type: 'jsonb', nullable: true })
    metadata?: Record<string, any> | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
