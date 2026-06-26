import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    VersionColumn,
    Index,
} from 'typeorm';
import { AgreementStatus } from '../enums/agreement-status.enum';

@Entity('agreements')
@Index('idx_agreements_agreement_number', ['agreementNumber'], { unique: true })
@Index('idx_agreements_customer_id', ['customerId'])
@Index('idx_agreements_booking_id', ['bookingId'])
@Index('idx_agreements_status', ['status'])
export class Agreement {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({
        unique: true,
        length: 50,
    })
    agreementNumber!: string;

    @Column('uuid')
    customerId!: string;

    @Column('uuid')
    bookingId!: string;

    @Column({
        type: 'enum',
        enum: AgreementStatus,
        default: AgreementStatus.DRAFT,
    })
    status!: AgreementStatus;

    @Column({
        type: 'timestamp',
    })
    agreementDate!: Date;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
    })
    agreementValue!: number;

    @Column({
        type: 'integer',
        default: 1,
    })
    agreementVersion!: number;

    @Column('uuid', {
        nullable: true,
    })
    parentAgreementId?: string | null;

    @Column({
        type: 'timestamp',
        nullable: true,
    })
    signedByCustomerAt?: Date | null;

    @Column({
        type: 'timestamp',
        nullable: true,
    })
    signedByCompanyAt?: Date | null;

    @Column('uuid', {
        nullable: true,
    })
    customerSignatureId?: string | null;

    @Column('uuid', {
        nullable: true,
    })
    companySignatureId?: string | null;

    @Column({
        type: 'boolean',
        default: false,
    })
    isESigned!: boolean;

    @Column({
        type: 'text',
        nullable: true,
    })
    remarks?: string | null;

    @Column('uuid', {
        nullable: true,
    })
    createdBy?: string;

    @Column('uuid', {
        nullable: true,
    })
    updatedBy?: string;

    @VersionColumn()
    version!: number;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
