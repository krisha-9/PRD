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
import { PossessionStatus } from '../enums/possession-status.enum';

@Entity('possessions')
@Index('idx_possessions_booking_id', ['bookingId'], { unique: true })
@Index('idx_possessions_customer_id', ['customerId'])
@Index('idx_possessions_status', ['status'])
@Index('idx_possessions_completed_date', ['completedDate'])
export class Possession {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    bookingId!: string;

    @Column('uuid')
    customerId!: string;

    @Column({
        type: 'enum',
        enum: PossessionStatus,
        default: PossessionStatus.NOT_READY,
    })
    status!: PossessionStatus;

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

    @Column('uuid', {
        nullable: true,
    })
    handoverBy?: string | null;

    @Column({
        type: 'boolean',
        default: false,
    })
    keysDelivered!: boolean;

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
