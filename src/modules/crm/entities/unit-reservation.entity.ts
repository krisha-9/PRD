import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
    Index,
    ManyToOne,
    JoinColumn,
} from 'typeorm';
import { Unit } from './unit.entity';
import { Lead } from './lead.entity';
import { ReservationStatus } from '../enums/reservation-status.enum';

@Entity('unit_reservations')
@Index('idx_unit_reservations_unit_id', ['unitId'])
@Index('idx_unit_reservations_lead_id', ['leadId'])
@Index('idx_unit_reservations_status', ['status'])
@Index('idx_unit_reservations_reservation_number', ['reservationNumber'], { unique: true })
@Index('idx_active_reservation_unit', ['unitId'], {
    unique: true,
    where: `"status" = 'ACTIVE' AND "deleted_at" IS NULL`,
})
export class UnitReservation {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column('uuid')
    unitId!: string;

    @ManyToOne(() => Unit, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'unitId' })
    unit!: Unit;

    @Column('uuid')
    leadId!: string;

    @ManyToOne(() => Lead, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'leadId' })
    lead!: Lead;

    @Column({
        unique: true,
        length: 50,
    })
    reservationNumber!: string;

    @Column({
        type: 'enum',
        enum: ReservationStatus,
        default: ReservationStatus.ACTIVE,
    })
    status!: ReservationStatus;

    @Column('uuid', {
        nullable: true,
    })
    reservedBy?: string;

    @Column({
        type: 'timestamp',
    })
    reservationDate!: Date;

    @Column({
        type: 'timestamp',
    })
    reservationExpiryAt!: Date;

    @Column({
        type: 'timestamp',
        nullable: true,
    })
    confirmedAt?: Date;

    @Column({
        type: 'timestamp',
        nullable: true,
    })
    cancelledAt?: Date;

    @Column('uuid', {
        nullable: true,
    })
    convertedBookingId?: string;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn({ name: 'deleted_at' })
    deletedAt?: Date;
}
