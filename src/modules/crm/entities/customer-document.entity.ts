import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
} from 'typeorm';
import { DocumentType } from '../enums/document-type.enum';
import { DocumentStatus } from '../enums/document-status.enum';
import { StorageProvider } from '../enums/storage-provider.enum';

@Entity('customer_documents')
@Index('idx_customer_documents_customer_id', ['customerId'])
@Index('idx_customer_documents_booking_id', ['bookingId'])
@Index('idx_customer_documents_document_type', ['documentType'])
@Index('idx_customer_documents_status', ['status'])
@Index('idx_customer_documents_verified_at', ['verifiedAt'])
export class CustomerDocument {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    customerId!: string;

    @Column('uuid')
    bookingId!: string;

    @Column({
        type: 'enum',
        enum: DocumentType,
    })
    documentType!: DocumentType;

    @Column({
        length: 255,
    })
    documentName!: string;

    @Column({
        type: 'enum',
        enum: StorageProvider,
        default: StorageProvider.LOCAL,
    })
    storageProvider!: StorageProvider;

    @Column({
        length: 255,
    })
    storageBucket!: string;

    @Column({
        length: 500,
    })
    storageKey!: string;

    @Column({
        length: 64,
    })
    checksumSHA256!: string;

    @Column({
        length: 64,
        nullable: true,
    })
    verifiedChecksum?: string | null;

    @Column({
        type: 'text',
        nullable: true,
    })
    verificationRemarks?: string | null;

    @Column({
        length: 50,
        nullable: true,
    })
    verificationMethod?: string | null; // e.g. 'MANUAL' | 'SYSTEM' | 'OCR'

    @Column({
        length: 100,
    })
    mimeType!: string;

    @Column({
        type: 'integer',
    })
    fileSize!: number;

    @Column({
        type: 'integer',
        default: 1,
    })
    version!: number;

    @Column({
        type: 'enum',
        enum: DocumentStatus,
        default: DocumentStatus.UPLOADED,
    })
    status!: DocumentStatus;

    @Column('uuid', {
        nullable: true,
    })
    verifiedBy?: string | null;

    @Column({
        type: 'timestamp',
        nullable: true,
    })
    verifiedAt?: Date | null;

    @Column({
        type: 'timestamp',
        nullable: true,
    })
    expiryDate?: Date | null;

    @Column({
        type: 'jsonb',
        nullable: true,
    })
    metadata?: Record<string, any> | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
