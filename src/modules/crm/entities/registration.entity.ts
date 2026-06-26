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
import { RegistrationStatus } from '../enums/registration-status.enum';

@Entity('registrations')
@Index('idx_registrations_booking_id', ['bookingId'], { unique: true })
@Index('idx_registrations_customer_id', ['customerId'])
@Index('idx_registrations_status', ['status'])
@Index('idx_registration_number_not_null', ['registrationNumber'], {
    unique: true,
    where: `"registrationNumber" IS NOT NULL AND "deleted_at" IS NULL`,
})
export class Registration {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    bookingId!: string;

    @Column('uuid')
    customerId!: string;

    @Column({
        length: 100,
        nullable: true,
    })
    registrationNumber?: string | null;

    @Column({
        type: 'enum',
        enum: RegistrationStatus,
        default: RegistrationStatus.NOT_STARTED,
    })
    status!: RegistrationStatus;

    @Column({
        type: 'timestamp',
        nullable: true,
    })
    scheduledDate?: Date | null;

    @Column({
        type: 'timestamp',
        nullable: true,
    })
    completedDate?: Date | null;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        nullable: true,
    })
    stampDuty?: number | null;

    @Column({
        type: 'numeric',
        precision: 15,
        scale: 2,
        nullable: true,
    })
    registrationFees?: number | null;

    @Column({
        length: 255,
        nullable: true,
    })
    registrarOffice?: string | null;

    @Column({
        type: 'text',
        nullable: true,
    })
    remarks?: string | null;

    @VersionColumn()
    version!: number;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
